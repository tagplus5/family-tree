// The suggestions queue (/api/proposals): research and edits from relatives and agents, waiting for an editor.
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiError, useData } from "../../data";
import { documentType } from "../../documents";
import { reloadPage, useLabels, useStrings } from "../../i18n";
import { DocumentLinks } from "../person/Attachments";
import { PersonLink } from "../../lib";
import { Diff, OpText } from "../../ops";
import { Inline } from "../../StoryText";
import { Finding, useWho } from "../../ui";
import { StoryDiff } from "./storyDiff";
import { formatDate } from "../../../../strings/format.ts";

const FILTERS = ["open", "approved", "rejected", "all"] as const;

/** "What changes": the edit's effect, previewed against the tree when first opened. */
function EditPreview({ ops }: { ops: any[] }) {
  const Q = useStrings().research.queue;
  const { api } = useData();
  const [res, setRes] = useState<{ touched?: any[]; error?: string } | null>(null);
  const started = useRef(false);
  async function toggle(open: boolean) {
    if (!open || started.current) return;
    started.current = true;
    try { setRes({ touched: (await api("POST", "edit/preview", { ops })).touched }); }
    catch (e) { setRes({ error: (e as Error).message }); }
  }
  return (
    <details onToggle={(e) => toggle((e.currentTarget as HTMLDetailsElement).open)}><summary className="small">{Q.preview.summary}</summary>
      <div className="small muted">{!res ? Q.preview.loading : res.error ? <span className="sev-error">{Q.preview.noLongerApplies(res.error)}</span> : <Diff changes={res.touched} />}</div>
    </details>
  );
}

function Card({ pr, onDecide }: { pr: any; onDecide: (id: number, action: string) => void }) {
  const S = useStrings(), Q = S.research.queue, C = Q.card;
  const { STATUS_LABEL } = useLabels();
  const status: Record<string, string> = Q.status, result: Record<string, string> = C.searchResult;
  const { D, editor } = useData();
  const who = useWho();
  const me = D.me || null;
  const b = pr.payload || {};
  const pl = (id: string) => (D.people[id] ? <PersonLink id={id} /> : <>{id}</>);
  return (
    <section id={`proposal-${pr.id}`} className="card" style={{ marginBottom: 14 }}>
      <div className="eyebrow">{C.suggestion(pr.id)} · {who(pr.author)} · {formatDate(S.locale, pr.created_at)}{pr.todo_id ? C.forTodo(pr.todo_id) : ""}</div>
      {pr.rationale && <p>{pr.rationale}</p>}
      {pr.kind === "edit" && <>
        <h4>{C.proposedChanges}{b.origin && <> <span className="small muted">({b.origin})</span></>}</h4>
        <ol>{(b.ops || []).map((o: any, i: number) => <li key={i}><OpText o={o} />
          {pr.status === "open" && o.op === "media.attach" && documentType(o.file) && <DocumentLinks item={o} proposal={pr.id} />}
        </li>)}</ol>
        {b.reason && <p className="small"><b>{C.why}</b> {b.reason}</p>}
        {(b.sources || []).map((s: any, i: number) => <p key={i} className="small">{C.source} {s.url ? <a href={s.url} target="_blank" rel="noopener">{s.title}</a> : s.title}</p>)}
        {(b.resolves || []).length > 0 && <p className="small">{C.resolves(b.resolves)}</p>}
        {pr.status === "open" && <EditPreview ops={b.ops || []} />}
      </>}
      {(b.findings || []).length > 0 && <><h4>{C.findings}</h4>{b.findings.map((f: any, i: number) => <Finding key={i} f={{ ...f, branch: f.branch || b.branch }} />)}</>}
      {Object.keys(b.people_status || {}).length > 0 && <><h4>{C.statusChanges}</h4><ul>{Object.entries(b.people_status).map(([id, s]: [string, any]) => <li key={id}>{pl(id)}: <b>{STATUS_LABEL[s.status] || s.status}</b> {s.note || ""}</li>)}</ul></>}
      {(b.story_updates || []).length > 0 && <><h4>{C.storyRevisions}</h4>{b.story_updates.map((u: any, i: number) => {
        const cur = (D.research.stories || []).find((x) => x.slug === u.slug);
        return (
          <Fragment key={i}>
            <p><b>{u.title}</b>{u.reason ? ` · ${u.reason}` : ""} <Link className="small" to={`/story/${u.slug}`}>{C.currentVersion}</Link></p>
            {(u.changes || []).length > 0 && <ul className="small">{u.changes.map((c: any, j: number) => <li key={j}>{c.change} <span className="muted">— {c.reason}{(c.facts || []).length ? ` (${c.facts.join(", ")})` : ""}</span></li>)}</ul>}
            <details open={pr.status === "open" || undefined}><summary>{C.textChanges}</summary>
              {cur ? <StoryDiff a={cur.body} b={u.body} /> : <div className="prose small">{String(u.body || "").split(/\n\n+/).map((t, j) => <Fragment key={j}>{j > 0 && <><br /><br /></>}{t}</Fragment>)}</div>}
            </details>
          </Fragment>
        );
      })}</>}
      {(b.stories || []).length > 0 && <>
        <h4>{C.newStories(b.stories.length)}</h4>
        {b.stories.map((x: any, i: number) => (
          <Fragment key={i}>
            <p><b>{x.title}</b>{x.era ? ` · ${x.era}` : ""}{(x.people || []).length > 0 && <> · {x.people.filter((id: string) => D.people[id]).map((id: string, j: number) => <span key={id}>{j > 0 && ", "}<PersonLink id={id} /></span>)}</>}</p>
            <details><summary>{C.readIt}</summary>
              <div className="prose small">{(x.body || "").split(/\n\n+/).map((t: string, j: number) => t.startsWith("## ") ? <h4 key={j}>{t.slice(3)}</h4> : <p key={j}><Inline text={t} /></p>)}</div>
              {(x.sources || []).length > 0 && <p className="small"><b>{C.sources}</b> {x.sources.map((y: any, j: number) => <span key={j}>{j > 0 && "; "}{y.title}{y.note && <> <span className="muted">({y.note})</span></>}</span>)}</p>}
            </details>
          </Fragment>
        ))}
        {(b.story_notes || []).length > 0 && <details><summary className="small">{C.storyNotes}</summary><ul className="small">{b.story_notes.map((n: any, i: number) => <li key={i}>{n.paragraph} <span className="muted">{(n.facts || []).join(", ")}</span></li>)}</ul></details>}
      </>}
      {(b.todo || []).length > 0 && <><h4>{C.newTodos}</h4><ul>{b.todo.map((t: any, i: number) => <li key={i}>[{S.common.priority[t.priority] || t.priority}] {t.person && D.people[t.person] && <><PersonLink id={t.person} />: </>}{t.task}</li>)}</ul></>}
      {(b.todo_done || []).length > 0 && <><h4>{C.closes}</h4><ul>{b.todo_done.map((t: any, i: number) => <li key={i}>{t.task || C.todoRef(t.id)}: {t.outcome || ""}</li>)}</ul></>}
      {(b.log || []).length > 0 && <details><summary>{C.searchesLogged(b.log.length)}</summary><ul>{b.log.map((l: any, i: number) => <li key={i}>{result[l.result] || l.result}: {l.searched}{l.note && <> <span className="muted">({l.note})</span></>}</li>)}</ul></details>}
      <div className="btn-row" style={{ marginTop: 10 }}>
        {pr.status === "open" ? <>
          {editor && <><button className="btn primary" data-pa="approve" onClick={() => onDecide(pr.id, "approve")}>{C.approve}</button><button className="btn" data-pa="reject" onClick={() => onDecide(pr.id, "reject")}>{C.reject}</button></>}
          {me && pr.author === me.principal && <button className="btn" data-pa="withdraw" onClick={() => onDecide(pr.id, "withdraw")}>{C.withdraw}</button>}
        </> : <span className="small muted">{C.reviewedBy(status[pr.status] || pr.status, who(pr.reviewed_by))}{pr.review_note ? `: ${pr.review_note}` : ""}</span>}
      </div>
    </section>
  );
}

export function Queue() {
  const Q = useStrings().research.queue;
  const { api } = useData();
  const linkedStatus = useSearchParams()[0].get("status");
  const [status, setStatus] = useState(() => linkedStatus === "all" ? "all" : "open");
  useEffect(() => { if (linkedStatus === "all" || linkedStatus === "open") setStatus(linkedStatus); }, [linkedStatus]);
  const [state, setState] = useState<{ loading?: boolean; proposals?: any[]; error?: string }>({ loading: true });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(async () => {
    setState({ loading: true });
    try { const { proposals } = await api("GET", `proposals?status=${status}`); if (alive.current) setState({ proposals }); }
    catch (e) { if (alive.current) setState({ error: (e as Error).message }); }
  }, [api, status]);
  useEffect(() => { load(); }, [load]);

  async function decide(id: number, action: string) {
    let note: string | null | undefined;
    if (action === "reject") { note = prompt(Q.rejectPrompt); if (note === null) return; }
    try { await api("POST", `proposals/${id}/${action}`, { note }); if (action === "approve") void reloadPage(); else load(); }
    catch (e) {
      const err = e as ApiError, data = (err.data || {}) as { can_skip?: boolean };
      // items about people removed since the suggestion was written: offer to approve the rest
      if (action === "approve" && data.can_skip && confirm(Q.approveRest(err.message))) {
        try { await api("POST", `proposals/${id}/approve`, { skip_missing: true }); void reloadPage(); }
        catch (e2) { alert((e2 as Error).message); }
        return;
      }
      alert(err.message);
    }
  }

  return (
    <>
      <p className="muted">{Q.intro}</p>
      <div className="filters">{FILTERS.map((k) => <button key={k} className={`btn${k === status ? " primary" : ""}`} data-q={k} onClick={() => (k === status ? load() : setStatus(k))}>{Q.filters[k]}</button>)}</div>
      <div id="q-out">
        {state.loading ? <p className="muted">{Q.loading}</p>
          : state.error ? <div className="empty">{state.error}</div>
          : state.proposals!.length ? state.proposals!.map((pr) => <Card key={pr.id} pr={pr} onDecide={decide} />)
          : <div className="empty">{status === "open" ? Q.emptyWaiting : Q.emptyOther}</div>}
      </div>
    </>
  );
}
