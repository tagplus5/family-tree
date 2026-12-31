// The frame around every page: header (brand, navigation, search, language, theme), the owner's preview bar, and the footer.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { store, useData } from "./data";
import { Chat } from "./Chat";
import { isUnknown, useSite } from "./lib";
import { indexFor, search } from "./search";
import { useLabels, useLanguage, useStrings } from "./i18n";
import { languages, type Locale } from "../../strings/locale.ts";
import { formatDate } from "../../strings/format.ts";

/** Per-branch colours from the tree's config, as CSS variables (light and dark). */
function BranchColors() {
  const { D } = useData();
  const css = useMemo(() => {
    const bs = D.research.branches || [];
    const light = bs.map((b) => `--b-${b.key}:${b.color || "#888"};`).join("");
    const dark = bs.map((b) => `--b-${b.key}:${b.colorDark || `color-mix(in srgb, ${b.color || "#888"} 62%, white)`};`).join(""); // strings-ok (CSS)
    return `:root{${light}}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${dark}}}:root[data-theme="dark"]{${dark}}`;
  }, [D]);
  return <style>{css}</style>;
}

function Search() {
  const S = useStrings(), T = S.common.shell;
  const { years } = useLabels();
  const { D, branches } = useData();
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), [sel, setSel] = useState(-1);
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  // Names first, including alternate names, spelling variants and sound-alikes; the last row searches every record.
  const hits = useMemo(() => (q.trim() ? search(indexFor(D, S), q, { kinds: ["person"], namesOnly: true }) : [])
    .filter((h) => !isUnknown(D.people[h.id])).slice(0, 10), [q, D, S]);
  const allPath = `/search?q=${encodeURIComponent(q.trim())}`;
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const go = (path: string) => { setQ(""); setOpen(false); setSel(-1); navigate(path); };
  return (
    <div className="search" ref={box}>
      <input id="search" type="search" placeholder={T.search.placeholder} autoComplete="off" aria-label={T.search.label} value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setSel(-1); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, Math.min(hits.length, s + (e.key === "ArrowDown" ? 1 : -1)))); }
          else if (e.key === "Enter" && q.trim()) { go(sel === hits.length || !hits.length ? allPath : `/person/${hits[Math.max(0, sel)].id}`); (e.target as HTMLInputElement).blur(); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      <ul id="search-results" className="search-results" role="listbox" hidden={!open || !q.trim()}>
        {hits.length ? hits.map((h, i) => {
          const p = D.people[h.id], m = h.matches.find((x) => x.how !== "exact");
          return (
            <li key={h.id}><Link to={`/person/${h.id}`} className={i === sel ? "sel" : ""} onClick={() => { setQ(""); setOpen(false); }}>
              {p.name}{m && m.word && <span className="sr-how"> · {T.search[m.how as "sounds" | "close"]} {m.word}</span>}
              <span className="sr-meta">{years(p)} · {p.relation || (branches[p.branch || ""] || {}).label || ""}</span></Link></li>
          );
        }) : <li className="muted small" style={{ padding: 8 }}>{T.search.noMatches}</li>}
        <li className="sr-all"><Link to={allPath} className={sel === hits.length ? "sel" : ""} onClick={() => { setQ(""); setOpen(false); }}>{T.search.all(q.trim())}</Link></li>
      </ul>
    </div>
  );
}

function LanguageSwitch({ onOpen }: { onOpen: () => void }) {
  const { strings: S, choose, busy, failure, dismiss } = useLanguage();
  const T = S.common.shell.language;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const options = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    options.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  function close() {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }
  return <div className="language-switch" ref={root} onKeyDown={(e) => {
    if (!open && failure && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); dismiss(); close(); }
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    const items = Array.from(options.current!.querySelectorAll("button"));
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 :
      e.key === "ArrowUp" ? (index + items.length - 1) % items.length : e.key === "ArrowDown" ? (index + 1) % items.length : -1;
    if (next >= 0) { e.preventDefault(); e.stopPropagation(); items[next].focus(); }
  }}>
    <button id="language" type="button" className="icon-btn" ref={button} aria-controls="language-options" aria-expanded={open}
      aria-label={`${T.label} (${languages[S.locale]})`} title={T.label} aria-disabled={busy} aria-busy={busy}
      onClick={() => { if (!busy) { if (!open) onOpen(); setOpen(!open); } }}>
      {S.locale.toUpperCase()}
    </button>
    <div id="language-options" role="group" aria-label={T.label} ref={options} hidden={!open}>
      {(Object.keys(languages) as Locale[]).map((locale) =>
        <button type="button" lang={locale} key={locale} aria-pressed={S.locale === locale}
          onClick={() => { close(); void choose(locale); }}>{languages[locale]}</button>)}
    </div>
    {!open && failure && <div className="language-notice small" role="alert">
      <button type="button" className="notice-close" aria-label={T.close} onClick={() => { dismiss(); close(); }}>×</button>
      {T[failure.message]}{" "}
      {failure.message === "saveFailed" && <button type="button" className="linklike" onClick={() => { close(); void choose(failure.locale); }}>{T.retry}</button>}
    </div>}
  </div>;
}

function ThemeToggle() {
  const T = useStrings().common.shell;
  return <button id="theme" className="icon-btn" aria-label={T.theme} title={T.theme} onClick={() => {
    const root = document.documentElement;
    const cur = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); // strings-ok (a media query)
    const next = cur === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    store.set("theme", next);
    window.dispatchEvent(new Event("themechange")); // the map redraws its tiles
  }}>◐</button>;
}

function TreeSwitch() {
  const { busy, strings: { common: { shell: T } } } = useLanguage();
  const { account, tree } = useData();
  if (!account || account.trees.length < 2) return null;
  return <select className="tree-switch" disabled={busy} aria-label={T.treeSwitch} value={tree || ""} onChange={(e) => {
    const url = new URL(location.href);
    if (store.set("tree", e.target.value)) url.searchParams.delete("tree");
    else url.searchParams.set("tree", e.target.value);
    history.replaceState(history.state, "", url);
    location.reload();
  }}>
    {account.trees.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
  </select>;
}

function PreviewBar() {
  const { busy, strings: { common: { shell: T } } } = useLanguage();
  const { D } = useData();
  if (!D.previewView) return null;
  return <div className="preview-bar">{T.preview.before}<b>{D.previewView}</b>{T.preview.after}{" "}
    <button className="btn" disabled={busy} onClick={() => {
      if (!store.set("previewView", null, "sessionStorage")) return alert(T.preview.storage);
      location.reload();
    }}>{T.preview.exit}</button></div>;
}

export function Shell({ children }: { children: ReactNode }) {
  const { D, account, people } = useData();
  const { locale, common: { shell: T, nav: N } } = useStrings();
  const NAV = [["/tree", N.tree], ["/people", N.people], ["/stories", N.stories], ["/places", N.places], ["/timeline", N.timeline], ["/research", N.research]];
  const site = useSite();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => { setMenu(false); }, [loc.pathname]);
  // A new page starts at the top, back and forward included (main.tsx turns off the browser's own restoring), unless
  // the link names a section to scroll to (next effect). Changes that stay on the page (a filter, the tree view) only
  // change the query, so they keep the scroll position.
  useLayoutEffect(() => {
    if (!new URLSearchParams(loc.search).get("section")) window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    const section = new URLSearchParams(loc.search).get("section");
    const content = main.current;
    if (!section || !content) return;
    const scroll = () => {
      const target = document.getElementById(section);
      if (!target || !content.contains(target)) return false;
      const header = document.querySelector(".site-header")?.getBoundingClientRect().height || 0;
      window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - header - 12 });
      return true;
    };
    if (scroll()) return;
    const observer = new MutationObserver(() => { if (scroll()) observer.disconnect(); });
    observer.observe(content, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [loc.pathname, loc.search]);
  const family = site.familyName.replace(/^The /, "").replace(/ Family$/, "");
  return (
    <>
      <BranchColors />
      <PreviewBar />
      <a className="skip" href="#app" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{T.skip}</a>
      <header className="site-header">
        <div className="wrap header-inner">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">{site.mark || site.familyName.replace(/^The /, "")[0] || "F"}</span>
            <span className="brand-text">{family} <em>{T.brand}</em></span>
          </Link>
          <button className="nav-toggle" aria-label={T.menu} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>☰</button>
          <nav className={`site-nav${menu ? " open" : ""}`} aria-label={T.mainNav}>
            {NAV.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "active" : "")}>{label}</NavLink>)}
            {account && account.isOwner && <NavLink to="/admin" className={({ isActive }) => (isActive ? "active" : "")}>{N.admin}</NavLink>}
            <TreeSwitch />
          </nav>
          <Search />
          <LanguageSwitch onOpen={() => setMenu(false)} />
          <ThemeToggle />
        </div>
      </header>
      <main id="app" tabIndex={-1} ref={main}>{children}</main>
      <Chat />
      <footer className="site-footer">
        <div className="wrap">
          <span id="footer-meta">{T.footer.meta(people.length, formatDate(locale, D.generated))}</span>
          <Link to="/about">{T.footer.about}</Link>
        </div>
      </footer>
    </>
  );
}
