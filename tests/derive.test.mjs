// Parity tests: worker/derive.js must produce exactly what tools/build.py writes to family.json.
//   node --test tests/
// Needs python3. The private-data check runs only when family-data/ exists, and never prints
// anything from it beyond person/family IDs and field names.
import { test } from "node:test";
import { scopeBundle } from "../worker/scope.js";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { derive, parseDate, fmtDate, displayName, relationLabels, checkIssues, pyRegex } from "../worker/derive.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRIVATE = path.join(ROOT, "family-data");

function build(dataDir, outDir, { quiet }) {
  const r = spawnSync("python3", [path.join(ROOT, "tools/build.py"), "--data", dataDir, "--out", outDir,
    "--raw-out", path.join(outDir, "raw.json")], { encoding: "utf8" });
  // build.py's output can name places from the data, so it is only shown for the example family
  assert.equal(r.status, 0, quiet ? `build.py exited with ${r.status}` : `build.py failed:\n${r.stdout}\n${r.stderr}`);
}

/** Paths where a and b differ (JSON values). */
function diffs(a, b, p = [], out = [], limit = 50) {
  if (out.length >= limit) return out;
  if (a === b) return out;
  const ta = Array.isArray(a) ? "array" : a === null ? "null" : typeof a;
  const tb = Array.isArray(b) ? "array" : b === null ? "null" : typeof b;
  if (ta !== tb || (ta !== "object" && ta !== "array")) { out.push(p); return out; }
  if (ta === "array" && a.length !== b.length) out.push([...p, "length"]);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (!(k in a) || !(k in b)) out.push([...p, k]);
    else diffs(a[k], b[k], [...p, k], out, limit);
    if (out.length >= limit) break;
  }
  return out;
}

/** For private data: keep only collection, record ID (people/families) or index, and field name. */
function redact(p) {
  const [top, id, field] = p;
  if (top === "people" || top === "families") return [top, id, field].filter((x) => x !== undefined).join(".");
  if (top === "issues") return `issues[${id}]${field ? "." + field : ""}`;
  return top;
}

function parity(dataDir, outDir, { privateData }) {
  build(dataDir, outDir, { quiet: privateData });
  const expected = JSON.parse(fs.readFileSync(path.join(outDir, "family.json"), "utf8"));
  const input = JSON.parse(fs.readFileSync(path.join(outDir, "raw.json"), "utf8"));
  const before = JSON.stringify(input);
  const actual = derive(input, { today: expected.generated });
  assert.equal(JSON.stringify(input), before, "derive() mutated its input");
  const found = diffs(JSON.parse(JSON.stringify(actual)), expected);
  if (found.length) {
    const out = path.join(outDir, "derived.json");
    fs.writeFileSync(out, JSON.stringify(actual));
    const where = found.map((p) => "  " + (privateData ? redact(p) : p.join("."))).filter((x, i, xs) => xs.indexOf(x) === i);
    assert.fail(`derive() differs from build.py at:\n${where.join("\n")}\n` +
      `compare ${path.join(outDir, "family.json")} with ${out}`);
  }
  // JSON round trip must not hide anything (undefined values, NaN, class instances)
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), actual);
  return { actual, expected };
}

// Feed the same fictional raw records to both builders without creating or changing a GEDCOM.
function buildBoth(people, families = {}) {
  const raw = { people, families, sources: {}, media: {} };
  const date = "2026-01-01";
  const r = spawnSync("python3", ["-c", `
import contextlib, datetime, io, json, sys, tempfile
from pathlib import Path
from unittest.mock import patch
import build
with tempfile.TemporaryDirectory() as root, patch.object(build.g2j, "parse", return_value=json.load(sys.stdin)), patch.object(build, "date") as date:
    date.today.return_value = datetime.date.fromisoformat(sys.argv[1])
    with contextlib.redirect_stdout(io.StringIO()):
        build.main(None, Path(root), Path(root))
    print((Path(root) / "family.json").read_text())
`, date], { cwd: path.join(ROOT, "tools"), input: JSON.stringify(raw), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return [derive({ raw }, { today: date }), JSON.parse(r.stdout)];
}

test("parity with build.py on the example family", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "derive-example-"));
  const { actual } = parity(path.join(ROOT, "example"), out, { privateData: false });
  assert.ok(Object.keys(actual.people).length > 10);
  assert.ok(actual.issues.length > 0, "example should exercise the data checks");
  fs.rmSync(out, { recursive: true, force: true });
});

test("parity with build.py on local family-data/", { skip: !fs.existsSync(PRIVATE) && "no family-data/ here" }, () => {
  // build/ is git-ignored and already holds private build output; keep failure artifacts there
  const out = path.join(ROOT, "build", "derive-parity");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  parity(PRIVATE, out, { privateData: true });
  fs.rmSync(out, { recursive: true, force: true });
});

test("relationLabels and checkIssues match what derive() uses", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "derive-example-"));
  build(path.join(ROOT, "example"), out, { quiet: false });
  const input = JSON.parse(fs.readFileSync(path.join(out, "raw.json"), "utf8"));
  fs.rmSync(out, { recursive: true, force: true });
  const b = derive(input, { today: "2026-01-01" });
  const labels = relationLabels(b.people, b.families, b.home);
  for (const [id, p] of Object.entries(b.people)) {
    assert.equal(labels[id].relation, p.relation, id);
    assert.equal(labels[id].relationVia, p.relationVia ?? null, id);
  }
  assert.equal(labels[b.home].relation, "Self");
  // re-running on the derived bundle gives the same issues
  assert.deepEqual(checkIssues(b.people, b.families, input.research, b.sources), b.issues);
  // labels relative to someone else
  const other = Object.keys(b.people).find((id) => id !== b.home && b.people[id].direct);
  assert.equal(relationLabels(b.people, b.families, other)[other].relation, "Self");
  // a scoped subset never names people outside it
  const keep = Object.fromEntries(Object.entries(b.people).filter(([, p]) => p.branch === "home"));
  const hidden = Object.values(b.people).filter((p) => !(p.id in keep)).map((p) => p.name);
  for (const i of checkIssues(keep, b.families, input.research, b.sources)) {
    assert.ok(i.person === null || i.person in keep);
    for (const n of hidden) if (!Object.values(keep).some((p) => p.name === n)) assert.ok(!i.message.includes(n), i.message);
  }
});

// Expected values produced by tools/build.py parse_date / fmt_date.
const DATES = {
  "17 Mar 1923": [{ approx: false, malformed: false, qualifier: "", year: 1923, month: 3, day: 17, sort: 19230317 }, "17 Mar 1923"],
  "Mar 1923": [{ year: 1923, month: 3, day: null, sort: 19230315 }, "Mar 1923"],
  "1923": [{ year: 1923, month: null, day: null, sort: 19230615 }, "1923"],
  "abt 1900": [{ approx: true, qualifier: "abt", year: 1900, sort: 19000615 }, "c. 1900"],
  "Abt. 1900": [{ approx: true, qualifier: "abt", sort: 19000615 }, "c. 1900"],
  "c. 1900": [{ approx: false, qualifier: "", year: 1900 }, "c. 1900"], // legacy ranking, localized display
  "c.1900": [{ approx: true, qualifier: "c", year: 1900 }, "c. 1900"],
  "ca 1900": [{ approx: true, qualifier: "ca" }, "c. 1900"],
  "est. 1850": [{ approx: true, qualifier: "est", year: 1850 }, "c. 1850"],
  "bef 1 Jan 1900": [{ approx: true, qualifier: "bef", month: 1, day: 1, sort: 19000100 }, "before 1 Jan 1900"],
  "before 1900": [{ qualifier: "before", sort: 19000614 }, "before 1900"],
  "aft 1880": [{ qualifier: "aft", sort: 18800615 }, "after 1880"],
  // Keep the existing sort key while displaying each recorded endpoint at its own precision.
  "bet 1900 and 1910": [{ approx: true, qualifier: "bet", year: 1910, sort: 19100615 }, "between 1900 and 1910"],
  "1900-1910": [{ approx: true, range: [1900, 1910], year: 1905, sort: 19050615 }, "1900–1910"],
  "1900 - 1911": [{ range: [1900, 1911], year: 1905 }, "1900–1911"],
  "5/13/1963": [{ nonstandard: true, year: 1963, month: 5, day: 13, sort: 19630513 }, "13 May 1963"],
  "May 13 1963": [{ nonstandard: true, month: 5, day: 13 }, "13 May 1963"],
  "13 máj 1920": [{ nonstandard: true, month: 5, day: 13, sort: 19200513 }, "13 May 1920"],
  "3 okt 1901": [{ nonstandard: true, month: 10, day: 3 }, "3 Oct 1901"],
  "1920. szept. 3.": [{ nonstandard: true, malformed: true, year: null, sort: null }, "1920. szept. 3."],
  "<i>17 Mar 1923</i>": [{ text: "17 Mar 1923", malformed: true, year: 1923, sort: 19230317 }, "17 Mar 1923"],
  "  17 Mar 1923  ": [{ text: "17 Mar 1923", malformed: false, sort: 19230317 }, "17 Mar 1923"],
  "unknown": [{ malformed: true, year: null, sort: null }, "unknown"],
  "999": [{ malformed: true, year: null }, "999"],
  "0999": [{ malformed: true, year: null }, "0999"],
  "12 Sep": [{ malformed: true, year: null }, "12 Sep"],
  "Sept 1950": [{ month: 9, sort: 19500915 }, "Sep 1950"],
  "éca 1900": [{ approx: false, qualifier: "" }, "éca 1900"],
  "1 2 1900 1901": [{ year: 1901, day: 2, month: null, sort: 19010602 }, "1 2 1900 1901"],
  "Dec, 1899": [{ year: 1899, month: 12, sort: 18991215 }, "Dec 1899"],
  "١٩٠٠": [{ year: 1900, sort: 19000615 }, "1900"],
  " ": [{ text: "", malformed: true, year: null }, ""],
};

test("parseDate / fmtDate edge cases match build.py", async (t) => {
  for (const [raw, [want, shown]] of Object.entries(DATES)) {
    await t.test(JSON.stringify(raw), () => {
      const pd = parseDate(raw);
      for (const [k, v] of Object.entries(want)) assert.deepEqual(pd[k], v, `${k} of ${raw}`);
      if (!("nonstandard" in want)) assert.equal(pd.nonstandard, undefined);
      if (pd.year === null) assert.ok(!("month" in pd) && !("day" in pd));
      assert.equal(fmtDate(pd), shown);
    });
  }
  assert.equal(parseDate(""), null);
  assert.equal(parseDate(null), null);
  assert.equal(fmtDate(null), "");
  assert.equal(parseDate("13/05/1990").sort, 19901305);
});

test("the English site and Python preview keep interval endpoints separate", () => {
  const intervals = {
    "BET 2 JAN 1973 AND FEB 1975": "between 2 Jan 1973 and Feb 1975",
    "FROM MAR 1973 TO 4 APR 1975": "from Mar 1973 to 4 Apr 1975",
    "BET 1973 AND unknown": "BET 1973 AND unknown",
    "13/05/1990": "13/05/1990",
    "c. 1900": "c. 1900",
    "c.١٩٠٠": "c. 1900",
    "c.１９００": "c. 1900",
    "FROM MAR 1900": "FROM MAR 1900",
    "TO MAR 1900": "TO MAR 1900",
    "BET ABT 1900 AND 1910": "BET ABT 1900 AND 1910",
    "FROM 1900 TO BEF 1910": "FROM 1900 TO BEF 1910",
    "ABT 1900-1910": "ABT 1900-1910",
    "BET 1900 AND 1910-1912": "BET 1900 AND 1910-1912",
    "31 APR 1900": "31 APR 1900",
    "29 FEB 1900": "29 FEB 1900",
    "29 FEB 2000": "29 Feb 2000",
    "14 1900": "14 1900",
    "14 MAR 1900 (uncertain)": "14 MAR 1900 (uncertain)",
  };
  const dates = Object.keys(intervals);
  const r = spawnSync("python3", ["-c", `
import json, sys
from build import fmt_date, parse_date
print(json.dumps([fmt_date(parse_date(x)) for x in sys.argv[1:]]))
`, ...dates], { cwd: path.join(ROOT, "tools"), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), Object.values(intervals));
  assert.deepEqual(dates.map((date) => fmtDate(parseDate(date))), Object.values(intervals));
});

test("displaying a dotted circa prefix cannot change which birth determines living privacy", () => {
  const person = (id, dates) => ({ id, names: [{ given: id, surname: "Example" }], sex: "F", fams: [], famc: [],
    events: dates.map((date) => ({ type: "Birth", date })) });
  const people = { P1: person("P1", ["c. 1928", "1925"]), P2: person("P2", ["1925"]), P3: person("P3", ["c. 1929"]) };
  for (const full of buildBoth(people)) {
    assert.equal(full.people.P1.birth.year, 1928);
    assert.deepEqual(full.people.P1.birth.dateParts, { year: 1928, qualifier: "about" });
    assert.equal(full.people.P1.living, true);
    assert.equal(full.people.P2.living, false);
    assert.equal(full.people.P3.living, true);
    const hidden = scopeBundle(full, { tree: { id: "all" }, view: { living: "hidden" } });
    assert.deepEqual(Object.keys(hidden.people), ["P2"]);
  }
});

test("diagnostics compare recorded years and disjoint calendar bounds, never sorting midpoints", () => {
  const birth = (date) => ({ type: "Birth", date });
  const death = (date) => ({ type: "Death", date });
  const person = (id, events, surname = id) => ({ id, names: [{ given: "Pat", surname }], sex: "M", events, fams: [], famc: [] });
  const people = {
    A: person("A", [birth("1900-1910"), { type: "Residence", date: "1904" }, death("2012")], "Example"),
    B: person("B", [birth("1905")], "Example"),
    C: person("C", [birth("ABT 1905")], "Example"),
    D: person("D", [birth("1900"), death("JAN 1900")]),
    E: person("E", [birth("JUL 1900"), death("JUN 1900")]),
    F: person("F", [birth("BET 1902 AND 1908"), death("1901")]),
    G: person("G", [birth("BEF 1905"), death("1900")]),
    H: person("H", [birth("1900-1910"), birth("1902")]),
    I: person("I", [birth("1905"), { type: "Residence", date: "1900-1907", citations: [{ title: "Census 1901" }] }]),
    J: person("J", [birth("AFT 1900"), death("1900")]),
    K: person("K", [birth("12 APR 1900"), death("APR 1900")]),
    L: person("L", [birth("1901"), death("BEF 1901")]),
  };
  for (const { issues } of buildBoth(people)) {
    const ids = (kind) => issues.filter((i) => i.kind === kind).map((i) => i.person).sort();
    assert.deepEqual(ids("death-before-birth"), ["E", "F", "J", "L"]);
    for (const kind of ["event-outside-life", "possible-duplicate", "conflicting-dates", "age", "cited-after-record"]) {
      assert.deepEqual(ids(kind), [], kind);
    }
    assert.deepEqual(ids("duplicate-event"), ["H"]);
  }
});

test("age diagnostics use completed years when the recorded months or days distinguish a birthday", () => {
  const life = (id, birth, death) => ({ id, names: [], sex: "F", famc: [], fams: [],
    events: [{ type: "Birth", date: birth }, { type: "Death", date: death }] });
  for (const { issues } of buildBoth({
    A: life("A", "21 APR 1900", "20 APR 2006"),
    B: life("B", "21 APR 1900", "21 APR 2006"),
    C: life("C", "MAY 1900", "APR 2006"),
  })) {
    assert.deepEqual(issues.filter((i) => i.kind === "age").map((i) => [i.person, i.params.age]), [["B", 106]]);
  }
});

test("parent and marriage checks use the same bounds as the individual record", () => {
  const people = {
    P: { id: "P", names: [], sex: "F", famc: [], fams: ["F"], events: [
      { type: "Birth", date: "1885-1890" }, { type: "Death", date: "1900" },
    ] },
    C: { id: "C", names: [], sex: "F", fams: [], famc: ["F"], events: [{ type: "Birth", date: "NOV 1900" }] },
    D: { id: "D", names: [], sex: "F", fams: [], famc: ["F"], events: [{ type: "Birth", date: "JAN 1901" }] },
  };
  const families = { F: { id: "F", wife: "P", husband: null, children: ["C", "D"], events: [{ type: "Marriage", date: "1899" }] } };
  for (const { issues } of buildBoth(people, families)) {
    assert.deepEqual(issues.map((i) => [i.kind, i.person]), [["born-after-parent-death", "D"]]);
  }
});

test("a missing day cannot decide an age limit and a certain warning retains both possible ages", () => {
  const people = {
    M: { id: "M", names: [], sex: "F", famc: [], fams: ["F"], events: [
      { type: "Birth", date: "DEC 1900" }, { type: "Death", date: "1 DEC 2006" },
    ] },
    C: { id: "C", names: [], sex: "F", fams: [], famc: ["F"], events: [{ type: "Birth", date: "1 DEC 1951" }] },
    D: { id: "D", names: [], sex: "F", fams: [], famc: ["F"], events: [{ type: "Birth", date: "1 DEC 1952" }] },
    P: { id: "P", names: [], sex: "F", fams: [], famc: [], events: [
      { type: "Birth", date: "1900" }, { type: "Death", date: "2007" },
    ] },
  };
  const families = { F: { id: "F", wife: "M", husband: null, children: ["C", "D"], events: [{ type: "Marriage", date: "1913" }] } };
  for (const { issues } of buildBoth(people, families)) {
    assert.deepEqual(issues.map((i) => [i.kind, i.person, i.params.age]), [
      ["parent-age", "D", [51, 52]], ["marriage-age", "M", [12, 13]], ["age", "P", [106, 107]],
    ]);
    for (const i of issues) assert.match(i.message, new RegExp(i.params.age.join("–")));
  }
});

test("census warnings retain a recorded estimate but never use a range midpoint", () => {
  const events = ["abt 1960", "1940-1970", "BEF 1960", "AFT 1950", "1951-1959"].map((date) =>
    ({ type: "Occupation", date, citations: [{ title: "1950 Example Census" }] }));
  for (const { issues } of buildBoth({ A: { id: "A", names: [], sex: "M", famc: [], fams: [], events } })) {
    const dates = issues.filter((i) => i.kind === "cited-after-record").map((i) => i.params.date);
    assert.deepEqual(dates, ["abt 1960", "AFT 1950", "1951-1959"]);
  }
});

test("duplicate death checks never promote a partial, qualified or invalid date to an exact day", () => {
  const dates = ["BEF MAR 1900", "14 MAR 1900", "MAR 1900", "15 MAR 1900", "31 APR 1900", "31 APR 1900",
    "3 JUN 1910", "3 Jun 1910", "ABT 3 JUN 1910", "FROM 3 JUN 1910"];
  const people = Object.fromEntries(dates.map((date, n) => {
    const id = "P" + n;
    return [id, { id, names: [{ given: id, surname: "Example" }], events: [{ type: "Death", date }], fams: [], famc: [] }];
  }));
  const result = derive({ raw: { people, families: {}, sources: {}, media: {} } });
  assert.deepEqual(result.issues.filter((i) => i.kind === "possible-duplicate").map((i) => i.person).sort(), ["P6", "P7"]);
});

test("displayName", () => {
  assert.equal(displayName({ names: [] }), "Unknown");
  assert.equal(displayName({ names: [{ given: "?", surname: "" }] }), "Unknown");
  assert.equal(displayName({ names: [{ given: "", surname: "Hartley" }] }), "(unknown) Hartley");
  assert.equal(displayName({ names: [{ given: " Eva ", surname: "" }] }), "Eva");
});

test("Python regex translation", () => {
  const rx = (p) => new RegExp(pyRegex(p), "iu");
  assert.ok(rx("^france$").test("France\n"));
  assert.ok(!rx("^france$").test("France, Paris"));
  assert.ok(rx("\\bplze").test("Plzeň"));
  assert.ok(!rx("n\\b").test("Plzeňa"), "\\b is Unicode-aware");
  assert.ok(rx("\\bň").test("x ň"));
  assert.ok(rx("a{").test("a{"));
  assert.ok(rx("[]x]").test("]"));
  assert.ok(rx("(?P<c>x)(?P=c)").test("xx"));
  assert.ok(!rx("a.b").test("a\nb"));
  assert.ok(rx("a.b").test("a\rb"));
});
