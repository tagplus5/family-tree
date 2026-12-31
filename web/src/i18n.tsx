// The site and its display helpers change together without remounting pages or replacing form state.
import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { browserLocale, isLocale, type Locale } from "../../strings/locale.ts";
import { siteStrings, type SiteStrings } from "../../strings/index.ts";
import { labels } from "./tree";
import type { Account } from "./types";

export type { SiteStrings };
const previewKey = "preview:language";

export const detectedLanguage = () => browserLocale(navigator.languages || [], navigator.language);

export function initialLanguage(account: Account | null): Locale {
  let saved: unknown = account?.uiLocale;
  if (!account) {
    try { saved = localStorage.getItem(previewKey); } catch { /* storage disabled */ }
  }
  return isLocale(saved) ? saved : detectedLanguage();
}

// Dynamic imports cannot be aborted, but a stalled catalog must not keep the controls locked.
async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: number | undefined;
  try {
    return await Promise.race([run(controller.signal), new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => { controller.abort(); reject(new Error()); }, 30_000);
    })]);
  } finally { clearTimeout(timer); }
}

export const loadLanguage = (locale: Locale) => withTimeout(() => siteStrings(locale));

async function saveLanguage(locale: Locale, account: Account | null, signal: AbortSignal) {
  if (!account) {
    localStorage.setItem(previewKey, locale);
    return;
  }
  // This is an account preference. Never include a tree, view or principal in this request.
  const response = await fetch("api/me/locale", {
    method: "PUT", signal, credentials: "same-origin", keepalive: true, body: JSON.stringify({ locale }),
    headers: { "Content-Type": "application/json", "X-UI-Locale": locale },
  });
  if (!response.ok || (await response.json()).uiLocale !== locale) throw new Error();
}

// The whole document shares one language. An edit may finish while its catalog or preference is in flight.
let pendingChoice: Promise<string | undefined> | undefined;
let refreshing: Promise<void> | undefined;

export function reloadPage() {
  return refreshing ??= reloadAfterChoice();
}

async function reloadAfterChoice() {
  if (pendingChoice) {
    // The edit is already committed. Keep stale forms from being submitted again while we wait.
    document.getElementById("app")?.setAttribute("inert", "");
    const warning = await pendingChoice;
    if (warning) alert(warning);
  }
  location.reload();
}

type Failure = { locale: Locale; message: "loadFailed" | "saveFailed" };
interface Language {
  strings: SiteStrings;
  helpers: ReturnType<typeof labels>;
  busy: boolean;
  failure: Failure | null;
  dismiss: () => void;
  choose: (locale: Locale) => void;
}
const Context = createContext<Language | null>(null);
export function useLanguage() {
  const language = useContext(Context);
  if (!language) throw new Error("Missing LanguageProvider"); // strings-ok (programming error)
  return language;
}
export const useStrings = () => useLanguage().strings;
export const useLabels = () => useLanguage().helpers;

export function LanguageProvider({ initial, account, unavailable, children }: {
  initial: SiteStrings; account: Account | null; unavailable?: Locale; children: ReactNode;
}) {
  const [strings, setStrings] = useState(initial);
  const helpers = useMemo(() => labels(strings), [strings]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(unavailable ? { locale: unavailable, message: "loadFailed" } : null);
  useLayoutEffect(() => { document.documentElement.lang = strings.locale; }, [strings]);

  function choose(locale: Locale) {
    pendingChoice ??= applyChoice(locale).finally(() => { pendingChoice = undefined; setBusy(false); });
  }

  async function applyChoice(locale: Locale) {
    setBusy(true);
    setFailure(null);
    let selected = strings;
    if (locale !== strings.locale) {
      try { selected = await loadLanguage(locale); setStrings(selected); }
      catch {
        setFailure({ locale, message: "loadFailed" });
        return strings.common.shell.language.loadFailed;
      }
    }
    // Selecting the detected language also pins it for other browsers and devices.
    try { await withTimeout((signal) => saveLanguage(locale, account, signal)); }
    catch {
      setFailure({ locale, message: "saveFailed" });
      return selected.common.shell.language.saveFailed;
    }
  }
  return <Context.Provider value={{ strings, helpers, busy, failure, choose, dismiss: () => setFailure(null) }}>{children}</Context.Provider>;
}
