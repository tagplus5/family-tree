import { test } from "node:test";
import assert from "node:assert/strict";
import { derive, relationLabels } from "../worker/derive.js";
import { scopeBundle } from "../worker/scope.js";
import { buildIndex, components, explain, relationshipPath } from "../worker/graph.js";

// Two generations below a pair of brothers. The unconnected people exercise name placeholders.
function fixture() {
  const people = {}, families = {};
  function person(id, given, sex = "", surname = "") {
    people[id] = { id, names: [{ given, surname }], sex, famc: [], fams: [], events: [] };
  }
  function family(id, husband, wife, ...children) {
    families[id] = { id, husband, wife, children, events: [] };
    for (const p of [husband, wife]) if (p) people[p].fams.push(id);
    for (const c of children) people[c].famc.push(id);
  }
  person("I1", "Sam", "M", "Hartley");
  person("I2", "Daniel", "M");
  person("I3", "Ana", "F");
  person("I4", "George", "M");
  person("I5", "Thomas", "M");
  person("I6", "Mabel", "F");
  person("I7", "Peter", "M");
  person("I8", "?");
  person("I9", "", "", "Quill");
  person("I10", "Unknown"); // literal authored name
  person("I11", "Alex");
  family("F1", "I2", "I3", "I1");
  family("F2", "I4", null, "I2", "I5");
  family("F3", "I5", null, "I6");
  family("F4", null, "I6", "I7");
  family("F5", "I11", null, "I3");
  people.I1.events = [{ type: "Birth", date: "ABT 7 Mar 1990", note: "Keep Mar unchanged." }];
  people.I2.events = [
    { type: "Birth", date: "May 1951" }, { type: "Death", date: "BEF Sep 2019" },
    ...["AFT 1968", "1970-1971", "1972", "BET 2 JAN 1973 AND FEB 1975", "undated"].map((date) => ({ type: "Residence", date })),
  ];
  families.F1.events = [{ type: "Marriage", date: "1 Jul 1980" }];
  return derive({ raw: { people, families, sources: {}, media: {} } }, { today: "2026-01-01" });
}

const scoped = (full, view = {}, viewerPersonId = "I1") =>
  scopeBundle(full, { tree: { id: "all" }, view, viewerPersonId, helpers: { relationLabels } });

async function localizers(locale) {
  const { localizeTree, localizePath } = await import("../strings/genealogy.ts");
  const { genealogy } = await import(`../strings/${locale}/genealogy.ts`);
  return {
    tree: (data) => localizeTree(data, locale, genealogy),
    path: (path, data) => localizePath(path, locale, genealogy, localizeTree(data, locale, genealogy).people),
  };
}

test("qualified, partial and range dates use actual precision and leave the English tree and raw evidence intact", async () => {
  const raw = fixture(), before = structuredClone(raw);
  assert.equal(raw.people.I2.birth.dateParts?.month, 5);
  const en = await localizers("en"), ru = await localizers("ru"), uk = await localizers("uk"), es = await localizers("es");
  assert.equal(en.tree(raw).people.I1.birth.date, "c. 7 Mar 1990");
  assert.equal(en.tree(raw).people.I2.events[5].dateDisplay, "between 2 Jan 1973 and Feb 1975");
  const russian = ru.tree(raw);
  assert.equal(russian.people.I1.birth.date, "около 7 марта 1990");
  assert.equal(russian.people.I1.events[0].dateDisplay, russian.people.I1.birth.date);
  assert.equal(russian.people.I1.events[0].date, "ABT 7 Mar 1990");
  assert.equal(russian.people.I1.events[0].note, "Keep Mar unchanged.");
  assert.equal(russian.people.I2.birth.date, "май 1951");
  assert.equal(russian.people.I2.death.date, "до сентября 2019");
  assert.equal(uk.tree(raw).families.F1.events[0].dateDisplay, "1 липня 1980");
  assert.deepEqual(es.tree(raw).people.I2.events.map((e) => e.dateDisplay), [
    "mayo de 1951", "antes de septiembre de 2019", "después de 1968", "1970–1971", "1972",
    "entre el 2 de enero de 1973 y febrero de 1975", "undated",
  ]);
  assert.deepEqual(raw, before);
});

test("only generated names change, and an anonymous path never recovers someone's identity", async () => {
  const raw = fixture(), anon = scoped(raw, { living: "anonymous" }, "I2");
  assert.equal(anon.people.I1.nameKind, "anonymous");
  assert.equal(anon.people.I8.nameKind, "unknown");
  assert.equal(anon.people.I10.nameKind, undefined);
  const es = await localizers("es");
  const data = es.tree(anon);
  assert.equal(data.people.I1.name, "Persona viva (Hartley)");
  assert.equal(data.people.I1.birth, null);
  assert.deepEqual(data.people.I1.events, []);
  assert.deepEqual(data.families.F1.events, []);
  assert.equal(data.people.I8.name, "Nombre desconocido");
  assert.equal(data.people.I9.name, "(nombre desconocido) Quill");
  assert.equal(data.people.I10.name, "Unknown");
  const path = es.path(relationshipPath(buildIndex(anon.people, anon.families), "I2", "I1"), anon);
  assert.equal(path.sentence, "Persona viva (Hartley) es hijo de Daniel");
  assert.doesNotMatch(JSON.stringify({ data, path }), /Sam|1990/);
  assert.equal(es.tree(scoped(raw, { living: "names-only" })).people.I1.name, "Sam Hartley");
});

test("kinship follows only the visible family, and recomputes from each viewer", async () => {
  const raw = fixture(), cut = scoped(raw, { exclude_people: ["I2"] });
  assert.ok(raw.people.I4.kinship);
  assert.equal(cut.people.I4.kinship, null);
  const position = (p) => [p.direct, p.generation];
  assert.deepEqual(position(cut.people.I4), [false, null]);
  assert.deepEqual(position(cut.people.I3), [true, 1]);
  const other = scoped(raw, {}, "I4");
  assert.deepEqual(position(other.people.I4), [true, 0]);
  assert.deepEqual(position(other.people.I1), [false, null]);
  assert.deepEqual(position(raw.people.I4), [true, 2]);
  const ru = await localizers("ru"), uk = await localizers("uk"), es = await localizers("es");
  assert.equal(ru.tree(cut).people.I4.relation, null);
  assert.equal(ru.tree(raw).people.I4.relation, "дедушка");
  assert.equal(uk.tree(scoped(raw, {}, "I4")).people.I1.relation, "онук");
  assert.equal(uk.tree(scoped(raw, {}, "I4")).people.I3.relation, "дружина сина");
  assert.equal(ru.tree(scoped(raw, {}, "I4")).people.I3.relation, "жена сына");
  assert.equal(es.tree(scoped(raw, {}, "I4")).people.I3.relation, "esposa del hijo");
  assert.equal(ru.tree(raw).people.I6.relation, "двоюродная сестра");
  assert.equal(uk.tree(raw).people.I7.relation, "двоюрідний брат (на 1 покоління нижче)");
  assert.equal(es.tree(scoped(raw, {}, "I7")).people.I1.relation, "primo (una generación por encima)");
  assert.equal(es.tree(raw).people.I11.relation, "abuelo o abuela");
  assert.equal(raw.people.I7.relation, "1st cousin once removed");
});

test("siblings remain connected when no parent is visible, without disclosing a hidden ancestor", async () => {
  const view = scoped(fixture(), { exclude_people: ["I4"] }, "I2");
  const index = buildIndex(view.people, view.families);
  const path = relationshipPath(index, "I2", "I5");
  assert.equal(view.people.I5.relation, "brother");
  assert.deepEqual(path.steps, [{ from: "I2", to: "I5", rel: "brother" }]);
  assert.deepEqual(path.commonAncestors, []);
  assert.ok(components(index).find((ids) => ids.includes("I2")).includes("I5"));
  const es = await localizers("es");
  const localized = es.path(path, view);
  assert.equal(localized.label, "hermano");
  assert.equal(localized.sentence, "Thomas es hermano de Daniel");
  assert.doesNotMatch(JSON.stringify({ path, localized }), /I4|~F2|George/);
});

test("restricted views cannot inherit unscoped diagnostic parameters or relationship metadata if helpers fail", () => {
  const full = fixture();
  full.issues = [{ person: "I4", message: "Unfiltered note", params: { detail: "Unfiltered source" } }];
  full.people.I4.issues = full.issues;
  for (const helpers of [{}, { checkIssues() { throw new Error("unavailable"); } }]) {
    for (const view of [{ exclude_people: ["I2"] }, { living: "anonymous" }, { notes: false }, { sources: false }]) {
      const data = scopeBundle(full, { tree: { id: "all" }, view, helpers, isOwner: true });
      assert.deepEqual(data.issues, []);
      assert.deepEqual(data.people.I4.issues, []);
      assert.equal(data.people.I4.kinship, undefined);
      assert.doesNotMatch(JSON.stringify(data), /Unfiltered/);
    }
  }
  assert.deepEqual(scopeBundle(full, { tree: {}, view: {}, isOwner: true }).issues, full.issues);
});

test("anonymous people without a recorded surname still have a localized display", async () => {
  const person = { id: "I1", names: [{ given: "Sam" }], sex: "", famc: [], fams: [], events: [{ type: "Birth", date: "1990" }] };
  const full = derive({ raw: { people: { I1: person }, families: {}, sources: {}, media: {} } }, { today: "2026-01-01" });
  const anon = scoped(full, { living: "anonymous" });
  const uk = await localizers("uk");
  assert.equal(uk.tree(anon).people.I1.name, "Жива особа");
});

test("a distant descendant of unspecified sex has one neutral term", async () => {
  const people = {}, families = {};
  for (let i = 1; i <= 6; i++) {
    const id = "I" + i;
    people[id] = { id, names: [], sex: "", events: [], famc: i > 1 ? ["F" + (i - 1)] : [], fams: i < 6 ? ["F" + i] : [] };
    if (i < 6) families["F" + i] = { husband: id, wife: null, children: ["I" + (i + 1)], events: [] };
  }
  const raw = derive({ raw: { people, families, sources: {}, media: {} } });
  const es = await localizers("es");
  assert.equal(es.tree(raw).people.I6.relation, "descendiente de 5.ª generación");
  assert.equal(es.tree(raw).people.I5.relation, "tataranieto o tataranieta");
  assert.equal(raw.people.I6.relation, "3rd great-grandchild");
});

test("paths translate the step vocabulary and collapsed explanation without modifying the graph result", async () => {
  const data = fixture(), idx = buildIndex(data.people, data.families);
  const path = relationshipPath(idx, "I1", "I5");
  assert.ok(path.kinship);
  path.sentence = explain(path, data.people);
  const before = structuredClone(path);
  const es = await localizers("es"), uk = await localizers("uk");
  const translated = es.path(path, data);
  assert.equal(translated.label, "tío");
  assert.deepEqual(translated.steps.map((s) => s.rel), ["padre", "padre", "hijo"]);
  assert.equal(translated.sentence, "Daniel es padre de Sam Hartley. Thomas es hermano de Daniel");
  assert.deepEqual(translated.commonAncestors, ["I4"]);
  assert.equal(uk.path(relationshipPath(idx, "I4", "I3"), data).label, "дружина сина");
  assert.equal(uk.path(relationshipPath(idx, "I4", "I11"), data).label, "син → дружина → хтось із батьків");
  assert.equal(uk.path(relationshipPath(idx, "I4", "I4"), data).label, "Та сама особа");
  assert.deepEqual(es.path(relationshipPath(idx, "I4", "I8"), data), { found: false });
  assert.deepEqual(path, before);
});
