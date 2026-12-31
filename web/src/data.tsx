// Loading the tree, and what every page needs to know about the viewer: who they are, which tree, what they may do.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Account, Branch, Person, Tree } from "./types";
import { detectedLanguage, initialLanguage, LanguageProvider, loadLanguage, useStrings } from "./i18n";
import { fallback, type SiteStrings } from "../../strings/index.ts";
import { localizeTree } from "../../strings/genealogy.ts";
import type { Locale } from "../../strings/locale.ts";

export class ApiError extends Error { status = 0; data: unknown = null; }

interface Data {
  D: Tree;
  account: Account | null;
  tree: string | null;          // the tree id being viewed (null when previewing locally with tools/serve.py)
  editor: boolean;              // may change the tree directly
  live: boolean;                // live editing and account-wide reads are disabled in both previews
  ai: boolean;                  // the agents are set up and this viewer may use them
  branches: Record<string, Branch>;
  people: Person[];
  api: <T = any>(method: string, path: string, body?: object) => Promise<T>;
}
const Ctx = createContext<Data | null>(null);
export const useData = (): Data => {
  const d = useContext(Ctx);
  if (!d) throw new Error("useData outside <DataProvider>");
  return d;
};

type StorageName = "localStorage" | "sessionStorage";
export const store = {
  get(k: string, area: StorageName = "localStorage") {
    try { return window[area].getItem(k); } catch { return null; }
  },
  set(k: string, v: string | null, area: StorageName = "localStorage") {
    try {
      if (v == null) window[area].removeItem(k);
      else window[area].setItem(k, v);
      return window[area].getItem(k) === v;
    } catch { return false; }
  },
};

/** A server error or a dropped connection: worth trying again in a moment (the database sometimes refuses for a few
 *  seconds; the Worker already retries, this covers the rest). */
const RETRY_DELAYS = [700, 2000, 5000];
async function getJson(path: string, locale: Locale, onRetry: () => void, signal: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    let r: Response | null = null;
    try { r = await fetch(path, { signal, credentials: "same-origin", headers: { Accept: "application/json", "X-UI-Locale": locale } }); }
    catch { r = null; } // offline, or the connection dropped
    if ((r && r.status < 500) || attempt >= RETRY_DELAYS.length) {
      if (!r) return { ok: false, status: 503, body: {} };
      return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) };
    }
    signal.throwIfAborted();
    onRetry();
    await new Promise((res) => setTimeout(res, RETRY_DELAYS[attempt]));
  }
}

interface LoadState { D?: Tree; strings?: SiteStrings; unavailable?: Locale; error?: string; retrying?: boolean }

/** Resolve the account before displaying a page. Only the standalone preview lacks /api/me. */
async function loadTree(update: (state: LoadState) => void, signal: AbortSignal) {
  const detected = detectedLanguage();
  let strings: SiteStrings | undefined;
  const retrying = () => update({ strings, retrying: true });
  const me = await getJson("api/me", detected, retrying, signal);
  const account: Account | null = me.ok ? me.body : null;
  const locale = (account || me.status === 404) ? initialLanguage(account) : detected;
  // A missing translation chunk must not strand the viewer or overwrite their account preference.
  strings = await loadLanguage(locale).catch(() => fallback);
  const L = strings.common.load;
  if (!account && me.status !== 404) {
    const message = me.status === 403 ? L.notSignedIn : me.status >= 500 ? L.unavailable : L.serverAnswered(me.status);
    update({ strings, error: me.body.error || message });
    return;
  }
  if (account && !account.trees.length) { update({ strings, error: L.noTrees }); return; }
  update({ strings });
  const params = new URLSearchParams();
  if (account) {
    const saved = store.get("tree");
    const tree = new URLSearchParams(location.search).get("tree") || (account.trees.find((t) => t.id === saved) || account.trees[0]).id;
    params.set("tree", tree);
    const preview = account.isOwner && store.get("previewView", "sessionStorage");
    if (preview) params.set("preview_view", preview);
  }
  const r = await getJson("api/tree" + (params.size ? "?" + params : ""), strings.locale, retrying, signal);
  if (!r.ok) { update({ strings, error: r.body.error || (r.status >= 500 ? L.unavailable : L.serverAnswered(r.status)) }); return; }
  update({ strings, unavailable: strings.locale !== locale ? locale : undefined, D: { ...r.body, account, previewView: params.get("preview_view") } });
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LoadState>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(), { signal } = controller;
    loadTree((next) => { if (!signal.aborted) setState(next); }, signal).catch(() => {
      if (!signal.aborted) setState((s) => ({ ...s, error: (s.strings || fallback).common.load.unavailable }));
    });
    return () => controller.abort();
  }, [attempt]);
  const S = state.strings || fallback, L = S.common.load;
  useLayoutEffect(() => {
    document.documentElement.lang = S.locale;
    document.title = S.common.site.title;
  }, [S]);
  if (state.error) return (
    <div className="wrap page"><h1>{L.failed.title}</h1><p>{state.error}</p>
      <p><button type="button" className="btn primary" onClick={() => { setState({}); setAttempt((n) => n + 1); }}>{L.tryAgain}</button></p>
      <p className="muted small">{L.failed.locally}<code>{L.failed.cmds.devExample}</code>{L.failed.and}<code>{L.failed.cmds.devWeb}</code>{L.failed.or}<code>{L.failed.cmds.build}</code>{L.failed.then}<code>{L.failed.cmds.serve}</code>{L.failed.cloudflare}</p></div>
  );
  if (!state.D) return <div className="wrap page"><p className="muted" aria-live="polite">
    {!state.strings ? "…" : state.retrying ? L.retrying : L.loading}
  </p></div>;
  return <LanguageProvider initial={S} account={state.D.account || null} unavailable={state.unavailable}>
    <TreeProvider raw={state.D}>{children}</TreeProvider>
  </LanguageProvider>;
}

function TreeProvider({ raw, children }: { raw: Tree; children: ReactNode }) {
  const S = useStrings(), tree = raw.me?.tree || null;
  // A stable API function keeps language changes from rerunning data-loading effects in open forms.
  const current = useRef(S);
  useLayoutEffect(() => { current.current = S; }, [S]);
  const api = useCallback(async (method: string, path: string, body?: object) => {
    const sep = path.includes("?") ? "&" : "?";
    const r = await fetch(`api/${path}${tree ? `${sep}tree=${encodeURIComponent(tree)}` : ""}`, {
      method, credentials: "same-origin",
      headers: { Accept: "application/json", "X-UI-Locale": current.current.locale, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify({ tree, ...body }) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new ApiError(data.error || current.current.common.load.serverAnswered(r.status)); e.status = r.status; e.data = data; throw e; }
    return data;
  }, [tree]);
  const value = useMemo<Data>(() => {
    const D = localizeTree(raw, S.locale, S.genealogy);
    // The preview has its own tree, graph and media reads. Other API calls use the owner's full grant.
    const account = D.account && D.previewView ? { ...D.account, isOwner: false } : D.account || null;
    const role = D.me ? D.me.role : "owner";
    const editor = role === "owner" || role === "editor";
    const branches: Record<string, Branch> = {};
    for (const b of D.research.branches || []) branches[b.key] = b;
    branches.home = { key: "home", label: S.common.branches.home, color: "var(--b-home)" };
    branches.other = { key: "other", label: S.common.branches.other, color: "var(--b-other)" };
    return { D, account, tree, editor, live: !!D.me && !D.previewView, ai: !!account?.ai && editor, branches, people: Object.values(D.people), api };
  }, [raw, S, tree, api]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
