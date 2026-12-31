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

async function saveLanguage(locale: Locale, account: Account | null) {
  if (!account) {
    localStorage.setItem(previewKey, locale);
    return;
  }
  // This is an account preference. Never include a tree, view or principal in this request.
  const response = await fetch("api/me/locale", {
    method: "PUT", credentials: "same-origin", keepalive: true, body: JSON.stringify({ locale }),
    headers: { "Content-Type": "application/json", "X-UI-Locale": locale },
  });
  if (!response.ok || (await response.json()).uiLocale !== locale) throw new Error();
}

// The whole document shares one language. An edit may finish while its catalog or preference is in flight.
let pendingChoice: Promise<void> | undefined;

export async function reloadPage() {
  await pendingChoice;
  location.reload();
}

type Failure = { locale: Locale; message: "loadFailed" | "saveFailed" };
interface Language {
  strings: SiteStrings;
  helpers: ReturnType<typeof labels>;
  busy: boolean;
  failure: Failure | null;
  dismiss: () => void;
  choose: (locale: Locale) => Promise<void>;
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
    return pendingChoice ??= applyChoice(locale).finally(() => { pendingChoice = undefined; setBusy(false); });
  }

  async function applyChoice(locale: Locale) {
    setBusy(true);
    setFailure(null);
    try {
      if (locale !== strings.locale) {
        try { setStrings(await siteStrings(locale)); }
        catch { setFailure({ locale, message: "loadFailed" }); return; }
      }
      // Selecting the detected language also pins it for other browsers and devices.
      await saveLanguage(locale, account);
    } catch {
      setFailure({ locale, message: "saveFailed" });
    }
  }
  return <Context.Provider value={{ strings, helpers, busy, failure, choose, dismiss: () => setFailure(null) }}>{children}</Context.Provider>;
}
