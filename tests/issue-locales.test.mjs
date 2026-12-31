// Deliberately inconsistent records exercise the data checks, including both duplicate rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkIssues, derive } from "../worker/derive.js";
import { scopeBundle } from "../worker/scope.js";

function fixture() {
  const person = (id, given, sex, events, famc = [], fams = []) =>
    ({ id, names: [{ given, surname: "Example" }], sex, events, famc, fams });
  const people = {
    C: person("C", "Pat", "", [
      { type: "Birth", date: "11 Apr 1911", place: "Exampleton" },
      { type: "Birth", date: "1915", place: "Sampleton" },
      { type: "Death", date: "1 Jan 2022" },
      { type: "Birth", note: "Birth of [[P|Walter Example]]" },
      { type: "Occupation", date: "undated" },
      { type: "Residence", date: "1901" },
      { type: "Residence", date: "2025", citations: [{ source: "S", page: "Unused reference" }] },
    ], ["F1", "F2"]),
    P: person("P", "Walter", "M", [{ type: "Birth", date: "1900" }, { type: "Death", date: "bef Mar 1909" }], [], ["F1", "F2", "F3"]),
    M: person("M", "Mabel", "F", [{ type: "Birth", date: "1910" }, { type: "Death", date: "1909" }], [], ["F1", "F3"]),
    D: person("D", "Pat", "M", [{ type: "Birth", date: "1911" }, { type: "Death", date: "1 Jan 2022" }]),
  };
  const families = {
    F1: { husband: "P", wife: "M", children: ["C"], events: [{ type: "Marriage", date: "1901" }] },
    F2: { husband: "P", wife: null, children: ["C"], events: [] },
    F3: { husband: "M", wife: "P", children: [], events: [{ type: "Marriage", date: "unclear" }] },
  };
  const sources = { S: { title: "Example Census 1900", author: "Unused author" } };
  const research = { place_rules: [{ pattern: "Exampleton", message: "Owner’s custom rule." }] };
  return derive({ raw: { people, families, sources, media: {} }, research }, { today: "2026-01-01" });
}

test("issue parameters repeat only visible message values, without citations, records or private names", () => {
  const full = fixture();
  const citation = full.issues.find((i) => i.kind === "cited-after-record");
  assert.deepEqual(citation.params, { event: "Residence", date: "2025", year: 1900, title: "Example Census 1900" });
  const tree = { id: "tree", definition: { branches: ["*"] } };
  const scoped = (view) => scopeBundle(full, { tree, view, helpers: { checkIssues } }).issues;
  const restricted = scoped({ exclude_people: ["P"] });
  assert.equal(restricted.find((i) => i.kind === "misfiled-event").params.note, "Birth of [private]");
  assert.doesNotMatch(JSON.stringify(restricted), /Walter|\bP\b|Unused/);
  assert.ok(!scoped({ notes: false, sources: false }).some((i) => ["misfiled-event", "cited-after-record"].includes(i.kind)));
  assert.deepEqual(scoped({ research: false }), []);
});

test("multiple parent diagnostics respect projected names and omit empty parent sets", async () => {
  const full = fixture();
  full.people.P.living = true;
  const scoped = (view) => scopeBundle(full, { tree: { id: "all" }, view, helpers: { checkIssues } });
  const issue = scoped({ living: "anonymous" }).issues.find((i) => i.kind === "multiple-parents");
  assert.deepEqual(issue.params.parents[0][0], { kind: "anonymous", surname: "Example" });
  assert.match(issue.message, /Living Example/);
  const { issues } = await import("../strings/es/issues.ts");
  assert.match(issues.message(issue, {}), /Persona viva \(Example\)/);
  assert.doesNotMatch(JSON.stringify(issue), /Walter/);
  assert.ok(!scoped({ exclude_people: ["P"] }).issues.some((i) => i.kind === "multiple-parents"));
});

test("a hidden spouse is no reason to suggest merging families", () => {
  const full = fixture();
  full.people.X = { ...full.people.M, id: "X", name: "Another Example", names: [{ given: "Another", surname: "Example" }], fams: ["F2"] };
  full.families.F2.wife = "X";
  const cut = scopeBundle(full, { tree: { id: "all" }, view: { exclude_people: ["X"] }, helpers: { checkIssues } });
  assert.ok(!cut.issues.some((i) => i.kind === "one-parent-family"));
});

test("redaction keeps date and role tags but still scrubs matching authored text", async () => {
  const full = fixture();
  for (const [id, name] of [["X1", "Before"], ["X2", "Father"]]) {
    full.people[id] = { id, name, names: [{ given: name }], events: [], fams: [], famc: [] };
  }
  full.people.C.notes = ["Before Father"];
  const cut = scopeBundle(full, { tree: { id: "all" }, view: { exclude_people: ["X1", "X2"] }, helpers: { checkIssues } });
  assert.equal(cut.people.P.death.dateParts.qualifier, "before");
  const death = cut.issues.find((i) => i.kind === "born-after-parent-death" && i.params.name === "Walter Example");
  assert.equal(death.params.role, "father");
  assert.equal(death.params.death.dateParts.qualifier, "before");
  assert.deepEqual(cut.people.C.notes, ["[private] [private]"]);
  const { issues } = await import("../strings/es/issues.ts");
  assert.match(issues.message(death, {}), /antes de marzo de 1909/);
});

test("a missing name is distinguishable from a literal name without disclosing any extra date or person data", async () => {
  const birth = (date) => ({ type: "Birth", date });
  const parent = (id, names) => ({
    id, names, sex: "M", events: [birth("1900"), { type: "Death", date: "bet 1901 and 1905" }], fams: ["F"], famc: [],
  });
  const people = {
    A: parent("A", []),
    B: parent("B", [{ given: "Unknown", surname: "" }]),
    C: { id: "C", names: [], sex: "F", events: [birth("1911")], famc: ["F"], fams: [] },
  };
  const families = { F: { husband: "A", wife: "B", children: ["C"], events: [] } };
  const full = derive({ raw: { people, families, sources: {}, media: {} } });
  const records = full.issues;
  const [missing, literal] = records.filter((i) => i.kind === "born-after-parent-death");
  assert.notDeepEqual(missing.params.name, literal.params.name);
  assert.doesNotMatch(JSON.stringify([missing, literal]), /"A"|"B"/);
  assert.match(missing.message, /between 1901 and 1905/);
  const { issues } = await import("../strings/es/issues.ts");
  assert.match(issues.message(missing, {}), /entre 1901 y 1905/);
  assert.doesNotMatch(issues.message(missing, {}), /Unknown/);
  assert.match(issues.message(literal, {}), /Unknown/);

  const cut = scopeBundle(full, { tree: { id: "all" }, view: { exclude_people: ["B"] }, helpers: { checkIssues } });
  const visible = cut.issues.find((i) => i.kind === "born-after-parent-death");
  assert.equal(cut.people.A.nameKind, "unknown");
  assert.deepEqual(visible.params.name, { kind: "unknown" });
  assert.equal(issues.message(visible, {}), issues.message(missing, {}));
  assert.equal(issues.message({ ...missing, params: { ...missing.params, name: { kind: "[private]" } } }, {}), issues.message(missing, {}));
});

for (const locale of ["en", "ru", "uk", "es"]) {
  test(`${locale} renders automatic issues from structured fields and preserves owner text`, async () => {
    const records = fixture().issues;
    const age = records.find((i) => i.kind === "age");
    assert.equal(age.params?.age, 110);
    const { issues } = await import(`../strings/${locale}/issues.ts`);
    const labels = { Residence: "RES", Occupation: "OCC", Marriage: "MAR" };
    const render = (i) => issues.message(i, labels);
    for (const i of records) {
      assert.ok(issues.severity[i.severity]);
      if (locale === "en" || i.kind === "anachronistic-place") {
        assert.equal(render(i), i.message);
        continue;
      }
      const output = render(i);
      assert.ok(output && output !== i.message, i.kind);
      assert.doesNotMatch(output, /undefined|null|\[object Object\]|NaN|\bNone\b/);
      assert.equal(render({ ...i, message: "Different server wording" }), output, i.kind);
    }
    if (locale !== "en") {
      assert.match(render(age), { ru: /110 лет/, uk: /110 років/, es: /110 años/ }[locale]);
      const messages = (kind) => records.filter((i) => i.kind === kind).map(render).join(" ");
      assert.match(messages("date-format"), /OCC.*undated|undated.*OCC/);
      assert.match(messages("date-format"), /MAR.*unclear|unclear.*MAR/);
      assert.match(messages("cited-after-record"), /RES.*2025.*Example Census 1900/);
      assert.match(messages("misfiled-event"), /Birth of \[\[P\|Walter Example\]\]/);
      assert.match(messages("parent-age"), /Walter Example.*10–11/);
      assert.match(messages("born-after-parent-death"), { ru: /до .*1909/, uk: /до .*1909/, es: /antes de .*1909/ }[locale]);
    }
  });
}
