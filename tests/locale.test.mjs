import { test } from "node:test";
import assert from "node:assert/strict";
import { makeEnv, client, migrate } from "./helpers/fake-env.mjs";
import worker from "../worker/index.js";
import { withMessages } from "../worker/messages.js";
import { applyOps } from "../worker/ops.js";
import { api } from "../strings/api.ts";

const owner = "owner@example.test", reader = "reader@example.test", agent = "service:example";

function setup() {
  const env = makeEnv();
  migrate(env.DB, process.cwd());
  env.DB.exec(`
    INSERT INTO trees (id,name,definition) VALUES ('one','First','{}'), ('two','Second','{}');
    INSERT INTO members (principal,display_name,person_id,is_owner,created_at)
      VALUES ('owner@example.test','Example','I5',1,'2024-01-01');
    INSERT INTO grants (principal,tree_id,role) VALUES
      ('reader@example.test','one','member'), ('reader@example.test','two','editor'),
      ('service:example','one','agent');`);
  const call = client(worker, env);
  const me = async (as) => (await call("GET", "/api/me", { as })).data;
  const save = (as, body) => call("PUT", "/api/me/locale", { as, body });
  return { env, call, me, save };
}

test("a viewer with grants but no member row can pin a language across trees", async () => {
  const { env, me, save, call } = setup();
  const before = await me(reader);
  assert.equal(before.uiLocale, null);
  assert.equal(before.trees.length, 2);
  assert.deepEqual(await save(reader, { locale: "uk" }), { status: 200, data: { uiLocale: "uk" } });
  assert.deepEqual(await me(reader), { ...before, uiLocale: "uk" });
  assert.equal((await me(owner)).uiLocale, null);
  const secondSession = client(worker, env);
  assert.equal((await secondSession("GET", "/api/me", { as: reader })).data.uiLocale, "uk");
  assert.equal((await save(reader, { locale: "uk" })).status, 200);
  const rows = (await env.DB.prepare("SELECT * FROM changes WHERE op = 'set-locale'").all()).results;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].actor, reader);
  assert.equal(rows[0].after, null);
  const admin = await call("GET", "/api/admin");
  assert.ok(admin.data.members.every((m) => !("ui_locale" in m)));
});

test("two simultaneous requests to pin the same language record one change", async () => {
  const { env, me, save } = setup();
  await me(reader);
  const results = await Promise.all([save(reader, { locale: "es" }), save(reader, { locale: "es" })]);
  assert.deepEqual(results.map((r) => r.status), [200, 200]);
  assert.equal((await me(reader)).uiLocale, "es");
  assert.equal(await env.DB.prepare("SELECT count(*) FROM changes WHERE op = 'set-locale'").first("count(*)"), 1);
});

test("pinning a language keeps an environment owner's effective access visible without persisting it", async () => {
  const { env, call, me, save } = setup();
  const principal = "configured@example.test";
  env.OWNER_EMAIL += ", " + principal.toUpperCase();
  assert.equal((await save(principal, { locale: "ru" })).status, 200);
  assert.equal((await me(principal)).isOwner, true);
  const admin = await call("GET", "/api/admin");
  assert.equal(admin.data.members.find((m) => m.principal === principal).is_owner, 1);
  env.OWNER_EMAIL = owner;
  assert.equal((await me(principal)).isOwner, false);
  assert.equal((await me(principal)).trees.length, 0);
});

test("saving a language does not invalidate tree bundles or search indexes", async () => {
  const { env, me, save } = setup();
  const version = () => env.DB.prepare("SELECT value FROM meta WHERE key = 'data_version'").first("value");
  // The first client call completes the test database's optional GEDCOM X upgrade.
  assert.equal((await me(reader)).uiLocale, null);
  const before = await version();
  assert.ok(before);
  assert.equal((await save(reader, { locale: "es" })).status, 200);
  assert.equal((await me(reader)).uiLocale, "es");
  assert.equal(await version(), before);
});

test("choosing any supported language preserves the owner and linked person", async () => {
  const { me, save } = setup();
  const before = await me(owner);
  assert.equal(before.isOwner, true);
  assert.equal(before.personId, "I5");
  for (const locale of ["en", "ru", "uk", "es"]) {
    assert.equal((await save(owner, { locale })).status, 200);
    assert.deepEqual(await me(owner), { ...before, uiLocale: locale });
  }
});

test("the language endpoint accepts only a human viewer's own explicit choice", async () => {
  const { me, save } = setup();
  for (const locale of ["ua", "ru-RU", "auto", "", null, ["es"], 1, "constructor"]) {
    assert.equal((await save(reader, { locale })).status, 400);
  }
  assert.equal((await save(reader, {})).status, 400);
  assert.equal((await save(reader, { locale: "es", principal: owner })).status, 400);
  assert.equal((await save(agent, { locale: "ru" })).status, 403);
  assert.equal((await save("nobody@example.test", { locale: "es" })).status, 403);
  assert.equal((await me(reader)).uiLocale, null);
  assert.equal((await me(owner)).uiLocale, null);
});

test("concurrent site requests isolate their API messages and leave other clients in English", async () => {
  const { env, me } = setup();
  const request = async (path, locale, method = "GET") => {
    const headers = { "X-Dev-Principal": owner, ...(locale && { "X-UI-Locale": locale }) };
    const response = await worker.fetch(new Request("https://tree.example.test/api/" + path,
      { headers, method, body: method === "PUT" ? '{"locale":"auto"}' : undefined }), env, { waitUntil() {} });
    assert.match(response.headers.get("Cache-Control"), /no-store/);
    return response.json();
  };
  const cases = [["ru", api.ru], ["uk", api.uk], ["es", api.es], ["en", api.en],
    ["es-MX", api.en], ["constructor", api.en], [null, api.en]];
  await Promise.all(cases.map(async ([locale, expected]) => {
    const [save, sites, denied] = await Promise.all([
      request("me/locale", locale, "PUT"), request("research-sites", locale), request("tree?tree=unknown", locale),
    ]);
    assert.equal(save.error, expected.auth.invalidLocale);
    assert.equal(sites.key_help, expected.secrets.keyHelp);
    assert.equal(denied.error, expected.auth.noTreeAccess);
  }));
  assert.equal((await me(owner)).uiLocale, null);
});

test("edit validation follows the request but persisted facts and citation titles stay language-independent", () => {
  const ops = [{ op: "person.create", id: "I1", names: [{ given: "Sam" }],
    events: [{ type: "Occupation", value: "Baker", citations: [{ personal: true }] }] }];
  const opts = { actor: owner, now: "2020-04-04T00:00:00Z" };
  const expected = applyOps({}, ops, opts);
  for (const [locale, messages] of Object.entries(api)) {
    const req = new Request("https://tree.example.test/api/edit", { headers: { "X-UI-Locale": locale } });
    withMessages(req, () => {
      assert.throws(() => applyOps({}, [{ op: "person.update", id: "I2" }]), {
        message: messages.ops.atOp(1, messages.ops.noPerson("I2")),
      });
      assert.deepEqual(applyOps({}, ops, opts), expected);
    });
  }
});

test("browser choices respect preference order, script and region, invalid tags and English fallback", async () => {
  const { browserLocale } = await import("../strings/locale.ts");
  for (const [tags, fallback, expected] of [
    [["fr-FR", "uk-UA", "ru-RU"], "fr", "uk"], [["fr-FR", "en-GB", "es"], "fr", "en"],
    [["uk-Cyrl-UA"], "en", "uk"], [["es-419"], "en", "es"], [["es-MX"], "en", "es"],
    [["bad_tag", "RU-ru"], "en", "ru"], [["zh", "ja"], "zh", "en"], [[], "uk-UA", "uk"],
    [[], "", "en"], [["ua-UA"], "ua", "en"],
  ]) assert.equal(browserLocale(tags, fallback), expected);
});

test("counts follow the language and date-only values keep their calendar day", async () => {
  const { form, count, formatDate } = await import("../strings/format.ts");
  for (const lang of ["ru", "uk"]) {
    assert.deepEqual([0, 1, 2, 5, 11, 12, 14, 21, 22, 25, 111].map((n) => form(lang, n, "a", "b", "c")),
      ["c", "a", "b", "c", "c", "c", "c", "a", "b", "c", "c"]);
  }
  assert.equal(count("es", 2, "dato", "datos"), "2 datos");
  assert.match(formatDate("es", "2024-05-01"), /1.*may.*2024/);
  assert.match(formatDate("ru", "2024-05-01T00:01:00Z", true), /00:01/);
  assert.equal(formatDate("es", "before 1900"), "before 1900");
});
