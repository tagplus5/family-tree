// The sources list (#/sources): every catalogued source with its kind, repository and how many facts cite it,
// searchable and sortable, plus adding a new one.
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { reloadPage, useLabels, useStrings } from "../i18n";
import { useData } from "../data";
import { norm, useTitle } from "../lib";
import { citeCount } from "../tree";
import { SourceForm, useSourceChange } from "./sourceEdit";

type Sort = "title" | "cites" | "type" | "repository";

export function Sources() {
  const S = useStrings(), T = S.admin.sources.list;
  const { sourceUses, SOURCE_KINDS } = useLabels();
  const { D, live, editor } = useData();
  useTitle(T.title);
  const change = useSourceChange();
  const [q, setQ] = useState(""), [sort, setSort] = useState<Sort>("title"), [adding, setAdding] = useState(false);
  const uses = useMemo(() => sourceUses(D), [D, sourceUses]);
  const all = useMemo(() => Object.values(D.sources as Record<string, any>), [D.sources]);
  const list = useMemo(() => {
    const n = norm(q.trim());
    const { compare } = new Intl.Collator(S.locale);
    const by: Record<Sort, (a: any, b: any) => number> = {
      title: (a, b) => compare(a.title || "", b.title || ""),
      cites: (a, b) => citeCount(uses[b.id]) - citeCount(uses[a.id]),
      type: (a, b) => compare(SOURCE_KINDS[a.type] || "~", SOURCE_KINDS[b.type] || "~"),
      repository: (a, b) => compare(a.repository || "~", b.repository || "~"),
    };
    return all.filter((s) => !n || norm([s.title, s.author, s.publication, s.repository, s.note, s.id].filter(Boolean).join(" ")).includes(n))
      .sort((a, b) => by[sort](a, b) || by.title(a, b));
  }, [all, q, sort, uses, SOURCE_KINDS, S.locale]);
  const th = (k: Sort, label: ReactNode) => (
    <th aria-sort={sort === k ? (k === "cites" ? "descending" : "ascending") : undefined}>
      <button className="linklike" data-sort={k} onClick={() => setSort(k)}>{label}{sort === k ? (k === "cites" ? " ↓" : " ↑") : ""}</button>
    </th>
  );
  return (
    <div className="wrap page">
      <h1>{T.heading}</h1>
      <p className="muted">{T.intro.before}<Link to="/research">{T.intro.link}</Link></p>
      <div className="filters">
        <input id="src-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search} style={{ flex: 1, minWidth: 220 }} />
        <select id="src-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={T.sortBy}>
          <option value="title">{T.sort.title}</option><option value="cites">{T.sort.cites}</option><option value="type">{T.sort.type}</option><option value="repository">{T.sort.repository}</option>
        </select>
        {live && <button className="btn" id="src-add" onClick={() => setAdding((x) => !x)}>{editor ? T.add : T.suggest}</button>}
      </div>
      {adding && <SourceForm submit={editor ? T.submitAdd : T.submitSuggest} onCancel={() => setAdding(false)} onSave={async (data, reason) => {
        if (await change([{ op: "source.upsert", data }], reason)) void reloadPage();
      }} />}
      <p className="small muted" id="src-count">{T.count(list.length, all.length)}</p>
      {list.length ? (
        <div className="table-wrap"><table className="data" id="src-table"><thead><tr>{th("title", T.columns.title)}{th("type", T.columns.type)}{th("repository", T.columns.repository)}{th("cites", T.columns.cites)}</tr></thead><tbody>
          {list.map((s) => {
            const n = citeCount(uses[s.id]);
            return (
              <tr key={s.id} data-source={s.id}>
                <td><Link to={`/source/${encodeURIComponent(s.id)}`}>{s.title || s.id}</Link>{s.author && <><br /><span className="small muted">{s.author}</span></>}</td>
                <td className="small">{SOURCE_KINDS[s.type] || <span className="muted">—</span>}</td>
                <td className="small">{s.repository || <span className="muted">—</span>}</td>
                <td className="small nowrap">{n ? n.toLocaleString(S.locale) : <span className="muted">{T.notCited}</span>}</td>
              </tr>
            );
          })}
        </tbody></table></div>
      ) : <div className="empty">{all.length ? T.noMatch : T.none}</div>}
    </div>
  );
}
