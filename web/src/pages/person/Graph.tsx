// The parent/child/spouse graph around a person, drawn from the scoped bundle already in the page (so it shows exactly
// what this viewer may see). Solid lines: parent → child. Dashed: couples. A relationship path found by "How are we
// related?" is highlighted.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useData } from "../../data";
import { useLabels, useStrings } from "../../i18n";
import { isUnknown } from "../../lib";
import { edgePath, familyLayout, FH, FW, rels } from "../../familyLayout";
import { usePerson } from "./context";

const W = FW, H = FH;
const edgeKey = (a: string, b: string) => [a, b].sort().join("~");
const clip = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

function loadView() {
  const st = { up: 2, down: 2, sibs: true };
  try { Object.assign(st, JSON.parse(sessionStorage.getItem("graphView") || "{}")); } catch { /* defaults */ }
  return st;
}

/** Pedigree completeness and connectedness: graph facts worth seeing at a glance. */
function Insights({ id }: { id: string }) {
  const T = useStrings().person.graph;
  const { D } = useData();
  const { parents } = rels(D);
  const P = D.people;
  const gens: { g: number; found: number; possible: number }[] = [];
  let row = [id];
  for (let g = 1; g <= 5; g++) {
    row = row.flatMap(parents);
    gens.push({ g, found: new Set(row).size, possible: 2 ** g });
    if (!row.length) break;
  }
  // Visit each visible family once, including siblings whose parents are not in the view.
  const seen = new Set([id]), families = new Set<string>();
  for (const x of seen) {
    for (const fid of [...P[x].famc, ...P[x].fams]) {
      const f = D.families[fid];
      if (!f || families.has(fid)) continue;
      families.add(fid);
      for (const y of [f.husband, f.wife, ...f.children]) if (y && P[y]) seen.add(y);
    }
  }
  const others = Object.values(P).filter((p) => p.id !== id && !isUnknown(p));
  const total = others.length, linked = others.filter((p) => seen.has(p.id)).length;
  const names = T.ancestors;
  return (
    <p className="small graph-stats">
      {gens.filter((x) => x.possible).map((x, i) => <Fragment key={x.g}>{i > 0 && " · "}<span title={T.recorded(names[x.g - 1])}>{T.found(x.found, x.possible, names[x.g - 1])}</span></Fragment>)/* the " · " stays outside the no-wrap spans, so the line can break there */}<br />
      {T.connected(linked, total)}{linked < total && <> <span className="muted">{T.notLinked(total - linked, P[id].given || P[id].name)}</span></>}.
    </p>
  );
}

export function Graph() {
  const T = useStrings().person.graph;
  const { STATUS_LABEL, years } = useLabels();
  const { D } = useData();
  const { id, path, setPath } = usePerson();
  const P = D.people;
  const R = useMemo(() => rels(D), [D]);
  const [st, setSt] = useState(loadView);
  const save = (s: typeof st) => { try { sessionStorage.setItem("graphView", JSON.stringify({ up: s.up, down: s.down, sibs: s.sibs })); } catch { /* fine */ } };
  const update = (k: "up" | "down" | "sibs", v: number | boolean) => setSt((cur) => { const next = { ...cur, [k]: v }; save(next); return next; });

  const pathSet = useMemo(() => new Set<string>(path && path.found ? [path.steps.length ? path.steps[0].from : id, ...path.steps.map((s: any) => s.to)] : []), [path, id]);
  const pathEdges = useMemo(() => new Set<string>(path && path.found ? path.steps.map((s: any) => edgeKey(s.from, s.to)) : []), [path]);

  // widen the view so a newly highlighted path fits, within limits
  const pathDepth = useMemo(() => {
    const depthUp = (x: string) => { // how many generations above `id` this person sits, if they're a direct ancestor
      let row = [id];
      for (let g = 1; g <= 4; g++) { row = row.flatMap(R.parents); if (row.includes(x)) return g; }
      return 0;
    };
    return Math.max(0, ...[...pathSet].map(depthUp));
  }, [pathSet, id, R]);
  useEffect(() => {
    if (pathDepth) setSt((cur) => cur.up < pathDepth ? { ...cur, up: pathDepth } : cur);
  }, [path, pathDepth]);

  const { placed, pos, edges, width, height } = useMemo(() => familyLayout(D, R, id, st, pathSet), [D, R, id, st, pathSet]);

  // Recenter only when the layout moves the person, keeping the scroll position through language changes.
  const wrap = useRef<HTMLDivElement>(null), center = pos.get(id)!.x + W / 2;
  useLayoutEffect(() => {
    if (wrap.current) wrap.current.scrollLeft = Math.max(0, center - wrap.current.clientWidth / 2);
  }, [width, center]);

  const opt = (n: number) => Array.from({ length: n + 1 }, (_, i) => <option key={i} value={i}>{i}</option>);
  return (
    <section className="card" id="w-graph" style={{ marginBottom: 20 }}>
      <h2>{T.title}</h2>
      <Insights id={id} />
      <div className="filters graph-ctl">
        <label className="small">{T.generationsUp} <select data-k="up" value={st.up} onChange={(e) => update("up", +e.target.value)}>{opt(4)}</select></label>
        <label className="small">{T.down} <select data-k="down" value={st.down} onChange={(e) => update("down", +e.target.value)}>{opt(4)}</select></label>
        <label className="small"><input type="checkbox" data-k="sibs" checked={st.sibs} onChange={(e) => update("sibs", e.target.checked)} /> {T.siblings}</label>
        {pathSet.size > 0 && <button className="linklike" data-k="clear" onClick={() => setPath(null)}>{T.clearPath}</button>}
        <span className="small muted g-legend"><svg width="26" height="8"><line x1="0" y1="4" x2="26" y2="4" className="g-edge g-pc" /></svg> {T.legend.parentChild} <svg width="26" height="8"><line x1="0" y1="4" x2="26" y2="4" className="g-edge g-sp" /></svg> {T.legend.couple} <span className="g-dot"></span> {T.legend.verified}</span>
      </div>
      <div className="graph-wrap" ref={wrap}>
        <svg className="family-graph" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={T.ariaLabel(P[id].name)}>
          {edges.map((e) => {
            const A = pos.get(e.a)!, B = pos.get(e.b)!, on = pathEdges.has(edgeKey(e.a, e.b));
            const k = `${e.kind}-${e.a}-${e.b}`;
            return <path key={k} className={`g-edge g-${e.kind}${on ? " on" : ""}`} d={edgePath(A, B, e.kind)} />;
          })}
          {path?.steps?.map(({ from, to, rel }: { from: string; to: string; rel: string }) => {
            if (!["brother", "sister", "sibling"].includes(rel)) return null;
            const a = pos.get(from), b = pos.get(to);
            if (!a || !b || a.y !== b.y) return null;
            return <path key={edgeKey(from, to)} className="g-edge g-sibling on" d={`M${a.x + W / 2},${a.y}v-6H${b.x + W / 2}v6`} />;
          })}
          {[...placed].map((x) => {
            const p: any = P[x], { x: nx, y: ny } = pos.get(x)!;
            const yrs = p.living ? T.living : years(p);
            const cls = ["g-node", x === id ? "focus" : "", pathSet.has(x) ? "on" : "", p.status === "verified" ? "verified" : ""].filter(Boolean).join(" ");
            return (
              <Link key={x} to={`/person/${x}`} className={cls} style={{ ["--bc" as any]: `var(--b-${p.branch || "other"}, var(--muted))` }}>
                <title>{`${p.name}${p.relation ? ` · ${p.relation}` : ""}${yrs ? ` · ${yrs}` : ""}${p.status ? ` · ${STATUS_LABEL[p.status] || p.status}` : ""}`}</title>
                <rect x={nx} y={ny} width={W} height={H} rx={9} /><rect className="g-band" x={nx} y={ny} width={5} height={H} rx={2} />
                <text x={nx + 13} y={ny + 21} className="g-name">{clip(p.name, 21)}</text>
                <text x={nx + 13} y={ny + 39} className="g-sub">{clip([yrs, x !== id && p.relation].filter(Boolean).join(" · "), 25)}</text>
                {p.status === "verified" && <circle className="g-ok" cx={nx + W - 11} cy={ny + 11} r={4} />}
              </Link>
            );
          })}
        </svg>
      </div>
      {pathSet.size > 0 && [...pathSet].some((x) => !placed.has(x)) && <p className="small muted">{T.pathOutside}</p>}
    </section>
  );
}

/** A relationship path as a chain: A —father→ B —son→ C. */
export function PathChain({ path, from }: { path: any; from: string }) {
  const { D } = useData();
  if (!path || !path.found || !path.steps.length) return null;
  const chip = (x: string) => <Link className="chip" to={`/person/${x}`}>{D.people[x] ? D.people[x].name : x}</Link>;
  return <div className="path-chain">{chip(path.steps[0].from || from)}{path.steps.map((s: any, i: number) => <Fragment key={i}><span className="path-rel">{s.rel || ""} →</span>{chip(s.to)}</Fragment>)}</div>;
}
