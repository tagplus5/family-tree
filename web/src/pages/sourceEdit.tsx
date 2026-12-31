// Changing catalogued sources, shared by the sources list and a source page: the edit form, and saving a change
// (editors directly, with a reason; members as a suggestion, the same way the person editor does).
import { useCallback } from "react";
import { useLabels, useStrings } from "../i18n";
import { useData } from "../data";
import { Options } from "../ops";

/** Save source ops: editors change the tree directly (with a reason), members file a suggestion. Null when nothing was sent. */
export function useSourceChange() {
  const T = useStrings().admin.sources.edit;
  const { editor, api } = useData();
  return useCallback(async (ops: any[], reason: string): Promise<any> => {
    if (!reason.trim()) { alert(T.reasonRequired); return null; }
    try {
      if (editor) return await api("POST", "edit", { reason, ops });
      await api("POST", "proposals", { kind: "edit", payload: { reason, ops }, rationale: reason });
      alert(T.suggested);
      return { suggested: true };
    } catch (e: any) {
      alert(e.status === 409 ? T.conflict : e.message);
      return null;
    }
  }, [editor, api, T]);
}

const FIELDS = ["author", "publication", "repository", "url", "apid"] as const;

/** The fields of a source record and a reason; calls onSave(data, reason). Empty fields remove what was there. */
export function SourceForm({ s = {}, onSave, onCancel, submit }: { s?: any; onSave: (data: any, reason: string) => void; onCancel?: () => void; submit: string }) {
  const T = useStrings().admin.sources.edit;
  const { SOURCE_KINDS } = useLabels();
  const showNotes = useData().D.scope?.view.notes !== false;
  return (
    <form className="card sub source-form" onSubmit={(ev) => {
      ev.preventDefault();
      const f = ev.currentTarget, v = (k: string) => String(((f.elements.namedItem(k) as HTMLInputElement | null)?.value) || "").trim();
      const data: any = {};
      for (const k of ["title", "type", ...FIELDS, "text"]) data[k] = v(k);
      if (showNotes) data.note = v("note");
      if (!data.title) return alert(T.needsTitle);
      if (data.url && !/^https?:\/\//i.test(data.url)) return alert(T.badLink);
      onSave(data, v("reason"));
    }}>
      <div className="filters">
        <input name="title" required defaultValue={s.title || ""} placeholder={T.title} style={{ flex: 2, minWidth: 260 }} />
        <select name="type" aria-label={T.kind} defaultValue={s.type || ""}><Options map={SOURCE_KINDS} blank={T.kind} /></select>
      </div>
      <div className="filters">{FIELDS.map((k) => <input key={k} name={k} defaultValue={s[k] || ""} placeholder={T.fields[k]} style={{ flex: 1, minWidth: 200 }} />)}</div>
      {showNotes && <textarea name="note" rows={2} defaultValue={s.note || ""} placeholder={T.note} style={{ width: "100%" }} />}
      <textarea name="text" rows={4} defaultValue={s.text || ""} placeholder={T.text} style={{ width: "100%" }} />
      <div className="filters">
        <input name="reason" required placeholder={T.reason} style={{ flex: 2, minWidth: 220 }} />
        <button className="btn primary">{submit}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>{T.cancel}</button>}
      </div>
    </form>
  );
}
