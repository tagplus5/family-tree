// The app's user-facing text lives in strings/: the site's components and the Worker's API messages read it from
// there. This fails when new text is written straight into a component or handler; move it into strings/en/*.ts
// (or, for text that isn't the app's own words, end the line with `// strings-ok`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { checkStrings } from "../tools/check_strings.mjs";
import { plural, list } from "../strings/format.ts";
import { fallback, siteStrings } from "../strings/index.ts";
import { api } from "../strings/api.ts";
import * as english from "../strings/en/site.ts";
import { languages } from "../strings/locale.ts";

test("no user-facing text outside the strings catalog", () => {
  const found = checkStrings();
  assert.deepEqual(found.map((f) => `${f.file}:${f.line} ${f.text}`), [], "move these into strings/en/*.ts (npm run check:strings)");
});

test("the catalog loads in Node and its helpers format as expected", () => {
  for (const [area, catalog] of Object.entries({ ...english, api: api.en })) assert.ok(Object.keys(catalog).length > 0, `${area} has entries`);
  assert.equal(plural(1, "person", "people"), "1 person");
  assert.equal(plural(3, "person", "people"), "3 people");
  assert.equal(list(["A", "B", "C"]), "A, B and C");
});

function shape(value) {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  return typeof value === "function" ? `function/${value.length}` : typeof value;
}

test("each event type has a distinct label in the editor and change preview", async () => {
  for (const locale of Object.keys(languages)) {
    const labels = Object.values((await siteStrings(locale)).common.eventTypes);
    assert.equal(new Set(labels).size, labels.length, locale);
  }
});

for (const locale of Object.keys(languages).filter((code) => code !== "en")) {
  test(`${locale} loads a complete site catalog without Worker messages`, async () => {
    const site = await siteStrings(locale);
    assert.equal(site.locale, locale);
    assert.equal("api" in site, false);
    assert.deepEqual(shape(site), shape(fallback));
    assert.notEqual(site.common.shell.language.label, fallback.common.shell.language.label);
  });
  for (const [area, original] of Object.entries({ ...english, api: api.en })) {
    test(`${locale}/${area} supplies every message, rich part and formatter`, async () => {
      const url = new URL(`../strings/${locale}/${area}.ts`, import.meta.url);
      assert.ok(existsSync(url), `missing catalog ${locale}/${area}`);
      const translated = (await import(url))[area];
      assert.deepEqual(shape(translated), shape(original));
      assert.notDeepEqual(translated, original);
    });
  }
}
