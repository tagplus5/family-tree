// Language switching in the shared header, using isolated browser contexts and the example Worker.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { startDevServer } from "../tools/dev_server.mjs";

let srv, browser;
before(async () => {
  srv = await startDevServer({ port: 0, quiet: true, site: resolve(process.env.E2E_SITE || "dist/site") });
  browser = await chromium.launch();
  for (const principal of ["reader", "other", "retry", "chart", "denied", "offline", "slow", "footer", "suggest", "search"]) {
    await srv.env.DB.prepare("INSERT INTO grants (principal,tree_id,role) SELECT ?,id,'member' FROM trees")
      .bind(principal + "@example.test").run();
  }
  for (const principal of ["editor", "chat"]) {
    await srv.env.DB.prepare("INSERT INTO grants (principal,tree_id,role) SELECT ?,id,'editor' FROM trees")
      .bind(principal + "@example.test").run();
  }
});
after(async () => { await browser?.close(); await srv?.close(); });

async function open(t, principal, locale, path = "/people", prepare = () => {}) {
  const page = await browser.newPage({ locale, extraHTTPHeaders: { "X-Dev-Principal": principal + "@example.test" } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(8000);
  await page.route("**/*", (r) => r.request().url().startsWith(srv.url + "/") ? r.continue() : r.abort());
  await prepare(page);
  await page.goto(srv.url + "/#" + path);
  await page.locator("main#app").waitFor();
  return page;
}

const lang = (page) => page.locator("html").getAttribute("lang");
const waitForSave = (page) => page.waitForResponse((r) => r.url() === srv.url + "/api/me/locale" && r.request().method() === "PUT");
async function choose(page, locale, live = true) {
  await page.locator("#language").click();
  const saved = live && waitForSave(page);
  await page.locator(`#language-options button[lang="${locale}"]`).click();
  if (saved) assert.deepEqual((await saved).request().postDataJSON(), { locale });
  await page.locator(`html[lang="${locale}"] #language[aria-expanded="false"]`).waitFor();
}

test("four languages beside the theme, keyboard access and explicit pinning of a detected language", async (t) => {
  const page = await open(t, "reader", "uk-UA");
  assert.equal(await lang(page), "uk");
  assert.equal(await page.locator("main h1").innerText(), "Люди");
  const button = page.locator(".site-header .language-switch #language");
  assert.equal(await button.count(), 1);
  assert.ok(await page.locator(".site-header .language-switch + #theme, .site-header #theme + .language-switch").count());
  await button.press("Enter");
  const options = page.locator("#language-options button");
  assert.deepEqual(await options.allInnerTexts(), ["English", "Русский", "Українська", "Español"]);
  assert.equal(await page.locator('#language-options [aria-pressed="true"]').getAttribute("lang"), "uk");
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator("#language-options :focus").getAttribute("lang"), "es");
  await page.keyboard.press("Escape");
  assert.ok(await button.evaluate((el) => el === document.activeElement));
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  await choose(page, "uk");
  const device = await open(t, "reader", "es-MX");
  assert.equal(await lang(device), "uk");
  const other = await open(t, "other", "fr-FR");
  assert.equal(await lang(other), "en");
  assert.equal(await other.locator("main h1").innerText(), "People");
});

test("event search follows the selected language on the same loaded tree", async (t) => {
  const page = await open(t, "search", "en-US", "/search?q=Nacimiento&variants=0");
  const results = page.locator("ol.search-hits").first();
  assert.equal(await results.innerText(), "");
  await choose(page, "es");
  assert.match(await results.innerText(), /Nacimiento/);
  await choose(page, "en");
  assert.equal(await results.innerText(), "");
});

test("the shared footer displays the same calendar day in the current language", async (t) => {
  const page = await open(t, "footer", "fr-FR", "/people", (p) =>
    p.route(/\/api\/tree\?/, async (r) => {
      const tree = await (await r.fetch()).json();
      await r.fulfill({ json: { ...tree, generated: "2024-05-01" } });
    }));
  const footer = page.locator("#footer-meta");
  assert.match(await footer.innerText(), /May 1, 2024/);
  await choose(page, "es");
  assert.match(await footer.innerText(), /1.*may.*2024/);
});

test("language changes keep filters, the current tree and unsaved edits", async (t) => {
  let loads = 0;
  const page = await open(t, "owner", "en-US", "/people?q=Eva", (p) => {
    p.on("request", (r) => { if (new URL(r.url()).pathname === "/api/tree") loads++; });
  });
  const before = loads;
  const url = page.url();
  await choose(page, "es");
  assert.equal(page.url(), url);
  assert.equal(await page.locator("#pf-q").inputValue(), "Eva");
  assert.equal(await page.locator("main h1").innerText(), "Personas");
  assert.match(await page.title(), /Personas/);
  await page.locator('#pf-out a[href="#/person/I5"]').first().click();
  await page.locator('[data-w="event"]').click();
  const draft = page.locator('#w-form input[name="place"]'), type = page.locator('#w-form select[name="type"]');
  await draft.fill("Example City");
  await type.selectOption("Occupation");
  const label = await type.locator("option:checked").innerText();
  await choose(page, "ru");
  assert.equal(await draft.inputValue(), "Example City");
  assert.equal(await type.inputValue(), "Occupation");
  assert.notEqual(await type.locator("option:checked").innerText(), label);
  assert.match(await page.title(), /Eva Novák/);
  assert.equal(loads, before);
  await page.reload();
  await page.locator("#language").waitFor();
  assert.equal(await lang(page), "ru");
});

test("owner preview never restores a hidden relationship when switching languages", async (t) => {
  srv.env.DB.exec(`
    INSERT INTO members (principal, person_id, is_owner, created_at) VALUES ('preview@example.test','I2',1,'2024-01-01');
    INSERT INTO views (id,name,filter) VALUES ('limited','Limited','{"exclude_people":["I2"]}');`);
  const page = await open(t, "preview", "es-MX", "/person/I4", (p) =>
    p.addInitScript(() => sessionStorage.setItem("previewView", "limited")));
  const result = page.locator("#w-rel-out p").first();
  assert.match(await result.innerText(), /ningún vínculo/);
  await choose(page, "en");
  assert.match(await result.innerText(), /No connection found/);
  assert.equal(await page.locator("#w-rel-show").count(), 0);
});

test("shared edits and suggestions keep generated reasons stable and preserve authored notes", async (t) => {
  const note = "Example — café № 1";
  for (const [principal, endpoint] of [["editor", "edit"], ["suggest", "proposals"]]) {
    const page = await open(t, principal, "es-MX", "/place/leeds");
    const path = "/api/" + endpoint;
    await page.route((url) => url.pathname === path, (r) => r.fulfill({ status: 409, json: { error: "Example conflict" } }));
    await page.locator(".place-layout aside .btn-row .btn").first().click();
    const form = page.locator(".place-form");
    await form.locator("textarea").fill(note);
    for (const locale of ["es", "uk"]) {
      if (locale !== "es") await choose(page, locale);
      const request = page.waitForRequest((r) => new URL(r.url()).pathname === path);
      await form.locator("button.primary").click();
      const data = (await request).postDataJSON();
      const payload = data.payload || data;
      assert.equal(payload.reason, "Change the place Leeds, England");
      assert.equal(payload.ops[0].note, note);
      if (data.payload) assert.equal(data.rationale, payload.reason);
    }
  }
});

test("an open desktop chat leaves the language choices accessible and keeps its draft without refetching", async (t) => {
  let loads = 0;
  const page = await open(t, "chat", "en-US", "/people", async (p) => {
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.addInitScript(() => localStorage.setItem("chat:all", "example"));
    await p.route("**/api/me", async (r) => r.fulfill({ json: { ...await (await r.fetch()).json(), ai: true } }));
    await p.route("**/api/chat/example?*", (r) => {
      loads++;
      return r.fulfill({ json: { messages: [{ role: "user", text: "Earlier message" }], changes: [], busy: false } });
    });
  });
  await page.locator(".chat-fab").click();
  await page.locator(".chat-msg.me").waitFor();
  const draft = page.locator(".chat-form textarea");
  await draft.fill("Keep my draft");
  await page.locator("#language").press("Space");
  await page.keyboard.press("End");
  const visible = await page.locator('#language-options [lang="es"]').evaluate((button) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });
  const saved = waitForSave(page);
  await page.keyboard.press("Enter");
  await saved;
  await page.locator('html[lang="es"] #language[aria-busy="false"]').waitFor();
  assert.equal(await draft.inputValue(), "Keep my draft");
  assert.deepEqual({ visible, focused: await page.locator("#language:focus").count(), loads },
    { visible: true, focused: 1, loads: 1 });
});

test("the header leaves an open tree profile and its zoom intact", async (t) => {
  const page = await open(t, "chart", "en-US", "/tree/I1?view=fan&person=I1");
  const name = await page.locator("#tree-profile-name").innerText(), url = page.url();
  await page.locator('[data-z="in"]').click();
  const transform = await page.locator("#tg").getAttribute("transform");
  assert.ok(transform);
  await page.locator("#language").click();
  await page.keyboard.press("Escape");
  for (const locale of ["ru", "uk", "es", "en"]) {
    await choose(page, locale);
    assert.equal(page.url(), url);
    assert.equal(await page.locator("#tree-profile-name").innerText(), name);
    assert.equal(await page.locator("#tg").getAttribute("transform"), transform);
  }
});

test("a failed save can be retried on a small screen", async (t) => {
  const page = await open(t, "retry", "es-MX", "/people", (p) => p.setViewportSize({ width: 320, height: 640 }));
  assert.equal(await lang(page), "es");
  await page.route("**/api/me/locale", (r) => r.fulfill({ status: 503, json: {} }), { times: 1 });
  await choose(page, "ru");
  const alert = page.locator('.language-switch [role="alert"]');
  await alert.waitFor();
  assert.match(await alert.innerText(), /[а-я]/i);
  const retry = waitForSave(page);
  await alert.getByRole("button", { name: "Повторить" }).click();
  assert.equal((await retry).status(), 200);
  await alert.waitFor({ state: "hidden" });
  await page.locator("#language").click();
  const box = await page.locator("#language-options").boundingBox();
  assert.ok(box?.x >= 0 && box.x + box.width <= 320);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator("#search").click();
  await page.locator("#language-options").waitFor({ state: "hidden" });
  await page.reload();
  await page.locator("#language").waitFor();
  assert.equal(await lang(page), "ru");
});

test("the current browser can switch language when device storage is blocked", async (t) => {
  const page = await open(t, "owner", "en-US", "/people", (p) => p.addInitScript(() => {
    for (const key of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("Blocked", "SecurityError"); } });
    }
  }));
  await choose(page, "uk");
  await page.reload();
  await page.locator("#language").waitFor();
  assert.equal(await lang(page), "uk");
});

test("a failed preference does not block the rest of the page or leak into a new session", async (t) => {
  const page = await open(t, "denied", "fr-FR", "/people", async (p) => {
    await p.addInitScript(() => Object.defineProperty(navigator, "languages", { value: ["fr-FR", "es-419"] }));
    await p.route("**/api/me/locale", (r) => r.fulfill({ status: 403, json: {} }));
  });
  assert.equal(await lang(page), "es");
  await choose(page, "en");
  const alert = page.locator('.language-switch [role="alert"]');
  await alert.getByRole("button", { name: "Close" }).click();
  assert.equal(await alert.count(), 0);
  assert.equal(await lang(page), "en");
  await page.reload();
  await page.locator("#language").waitFor();
  assert.equal(await lang(page), "es");
});

test("a missing language download still opens the site in English without saving a fallback", async (t) => {
  let writes = 0;
  const page = await open(t, "offline", "ru-RU", "/people", async (p) => {
    await p.route("**/assets/site-*.js", (route) => route.abort(), { times: 1 });
    p.on("request", (r) => { if (r.method() === "PUT") writes++; });
  });
  assert.equal(await lang(page), "en");
  assert.equal(await page.locator("main h1").innerText(), "People");
  await page.locator('.language-switch [role="alert"]').waitFor();
  assert.equal(writes, 0);
  await page.reload();
  await page.locator("#language").waitFor();
  assert.equal(await lang(page), "ru");
});

test("a slow save keeps the language active and prevents conflicting writes", async (t) => {
  let release;
  const wait = new Promise((resolve) => { release = resolve; });
  const page = await open(t, "slow", "en-US", "/people", (p) => p.route("**/api/me/locale", async (route) => {
    await wait;
    await route.continue();
  }));
  const saved = waitForSave(page);
  try {
    await page.locator("#language").click();
    await page.locator('#language-options [lang="es"]').click();
    const button = page.locator('html[lang="es"] #language[aria-busy="true"]');
    await button.waitFor();
    await button.press("Enter");
    assert.equal(await button.getAttribute("aria-expanded"), "false");
    assert.equal(await page.locator("main h1").innerText(), "Personas");
  } finally { release(); }
  assert.equal((await saved).status(), 200);
  await page.locator('#language[aria-busy="false"]').waitFor();
});

test("the standalone preview remembers a choice on this device only", async (t) => {
  let writes = 0;
  const page = await open(t, "owner", "uk-UA", "/people", async (p) => {
    await p.route("**/api/me", (r) => r.fulfill({ status: 404, json: {} }));
    await p.route("**/api/tree", async (r) => {
      const tree = await (await r.fetch()).json();
      delete tree.me;
      await r.fulfill({ json: tree });
    });
    p.on("request", (r) => { if (r.method() === "PUT") writes++; });
  });
  assert.equal(await lang(page), "uk");
  await choose(page, "es", false);
  await page.reload();
  await page.locator("#language").waitFor();
  assert.equal(await lang(page), "es");
  assert.equal(writes, 0);
});
