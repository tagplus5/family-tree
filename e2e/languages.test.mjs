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
  for (const principal of ["reader", "other", "retry", "chart", "denied", "offline", "slow", "footer", "recover", "catalog", "save", "suggest", "search", "words", "sort", "fields", "dates", "mapdates", "cutoff", "timeline"]) {
    await srv.env.DB.prepare("INSERT INTO grants (principal,tree_id,role) SELECT ?,id,'member' FROM trees")
      .bind(principal + "@example.test").run();
  }
  for (const principal of ["editor", "chat", "pending", "apply", "undo", "upload", "correct", "imported"]) {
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

function extendTree(change) {
  return (page) => page.route(/\/api\/tree\?/, async (r) => {
    const tree = await (await r.fetch()).json();
    change(tree);
    await r.fulfill({ json: tree });
  });
}

test("search matches the labels seen on the page and highlights the original spelling", async (t) => {
  const page = await open(t, "words", "en-US", "/search?q=Heimat&variants=0", extendTree((D) => {
    D.people.I4.events.push({ type: "Heimat", value: "Sample" }, { type: "Residence", value: "Straße · Мар’яна" });
  }));
  const hits = page.locator("ol.search-hits").first();
  const search = async (q) => {
    await page.evaluate((q) => { location.hash = "#/search?q=" + encodeURIComponent(q) + "&variants=0"; }, `"${q}"`);
    await hits.locator("mark").filter({ hasText: q.replace("'", "’") }).first().waitFor({ timeout: 2000 });
  };
  await search("Place of origin");
  await choose(page, "ru");
  await search("Проживание");
  await search("Мар'яна");
  assert.match(await hits.innerText(), /Straße · Мар’яна/);
});

test("place filters rebuild their alphabetical order after changing language", async (t) => {
  const page = await open(t, "sort", "en-US", "/people", extendTree((D) => {
    for (const [placeKey, place] of [["alpha", "Alfa"], ["beta", "Бета"]]) {
      D.places[placeKey] = { name: place };
      D.people.I4.events.push({ type: "Residence", place, placeKey });
    }
  }));
  const labels = () => page.locator('#pf-pl option:is([value="alpha"],[value="beta"])').allTextContents();
  assert.deepEqual(await labels(), ["Alfa", "Бета"]);
  await page.locator("#pf-pl").selectOption("alpha");
  await choose(page, "uk");
  assert.deepEqual(await labels(), ["Бета", "Alfa"]);
  assert.equal(await page.locator("#pf-pl").inputValue(), "alpha");
});

test("research findings translate known fields and preserve authored labels", async (t) => {
  const page = await open(t, "fields", "ru", "/research/findings", extendTree((D) => {
    for (const field of ["name", "parents", "Sample field"]) D.research.findings.push({
      ...D.research.findings[0], id: field, field,
    });
  }));
  const chips = await page.locator(".finding .f-head .chip").allTextContents();
  for (const expected of ["Смерть", "Иммиграция", "имя", "родители", "Sample field"]) assert.ok(chips.includes(expected), JSON.stringify(chips));
});

test("changing a date in a translated form preserves the existing event type", async (t) => {
  const page = await open(t, "correct", "en-US", "/person/I4");
  await page.locator('[data-w="event"]').click();
  const form = page.locator("#w-form"), fid = form.locator('select[name="fid"]');
  const id = await fid.locator("option").filter({ hasText: "Death" }).first().getAttribute("value");
  await fid.selectOption(id);
  await form.locator('input[name="date"]').fill("1900");
  await choose(page, "uk");
  const pending = page.waitForRequest((r) => new URL(r.url()).pathname === "/api/edit/preview");
  await form.locator("button.primary").click();
  const [op] = (await pending).postDataJSON().ops;
  assert.equal(op.fid, id);
  assert.deepEqual(op.set, { date: "1900" });
  await page.locator('[data-w="event"]').click();
  await fid.selectOption(id);
  const type = form.locator('select[name="type"]');
  assert.equal(await type.inputValue(), "Death");
  await type.selectOption("Burial");
  await choose(page, "es");
  assert.equal(await type.inputValue(), "Burial");
  const update = page.waitForRequest((r) => new URL(r.url()).pathname === "/api/edit/preview");
  await form.locator("button.primary").click();
  const ops = (await update).postDataJSON().ops;
  assert.deepEqual(ops.at(-1).set, { type: "Burial" });
});

test("an imported event keeps its type and has a distinct label in the editor", async (t) => {
  const page = await open(t, "imported", "ru", "/person/I4", extendTree((D) => {
    D.people.I4.events.push({ type: "MilitaryService", fid: "example-service" });
  }));
  await page.locator('[data-w="event"]').click();
  const form = page.locator("#w-form"), type = form.locator('select[name="type"]');
  await form.locator('select[name="fid"]').selectOption("example-service");
  for (const locale of ["ru", "uk", "es"]) {
    if (locale !== "ru") await choose(page, locale);
    assert.equal(await type.inputValue(), "MilitaryService");
    assert.notEqual(await type.locator("option:checked").innerText(), await type.locator('[value="Military"]').innerText());
  }
  await form.locator('input[name="date"]').fill("1910");
  const pending = page.waitForRequest((r) => new URL(r.url()).pathname === "/api/edit/preview");
  await form.locator("button.primary").click();
  assert.deepEqual((await pending).postDataJSON().ops[0].set, { date: "1910" });
});

test("compact person dates and the graph never show a sort estimate as a recorded year", async (t) => {
  const page = await open(t, "dates", "en-US", "/people", extendTree((D) => {
    D.people.I4.birth = { year: 1905, date: "1900–1910", dateParts: { year: 1900, qualifier: "range", end: { year: 1910 } } };
    D.people.I4.death = { year: 1980, date: "before 1980", dateParts: { year: 1980, qualifier: "before" } };
    D.people.I5.birth = { year: 1910, date: "between 1900 and 1910", dateParts: { year: 1900, qualifier: "between", end: { year: 1910 } } };
    D.people.I5.death = null;
    D.people.I5.living = false;
  }));
  const row = (id) => page.locator(`#pf-out a[href="#/person/${id}"] .sub`).first();
  assert.match(await row("I4").innerText(), /1900–1910.*before 1980/);
  assert.match(await row("I5").innerText(), /between 1900 and 1910/);
  await choose(page, "ru");
  assert.match(await row("I4").innerText(), /1900–1910.*до 1980/);
  assert.match(await row("I5").innerText(), /между 1900 и 1910/);
  await row("I4").click();
  const title = page.locator("#w-graph .g-node.focus title");
  assert.match(await title.textContent(), /1900–1910.*до 1980/);
  assert.doesNotMatch(await title.textContent(), /1905/);
});

test("map stops, place summaries and year filters use the recorded interval and localized qualifiers", async (t) => {
  const page = await open(t, "mapdates", "en", "/person/I4", extendTree((D) => {
    D.places.period = { name: "Example Place", short: "Example Place", lat: 50, lng: 1, parent: "leeds" };
    D.people.I4.events.push(
      { type: "Residence", place: "Example Place", placeKey: "period", date: "1900-1910", dateDisplay: "1900–1910",
        dateParts: { year: 1900, qualifier: "range", end: { year: 1910 } }, sort: 19050615 },
      { type: "Birth", place: "Example Place", placeKey: "period", date: "BEF 1890", dateDisplay: "before 1890",
        dateParts: { year: 1890, qualifier: "before" }, sort: 18900614 },
    );
  }));
  const stop = page.locator("#w-places .pl-stops li").filter({ hasText: "Example Place" });
  assert.match(await stop.innerText(), /1900–1910/);
  assert.match(await stop.innerText(), /before 1890/);
  await choose(page, "ru");
  assert.match(await stop.innerText(), /до 1890/);
  await stop.locator("a").click();
  const summary = page.locator(".place-page h1 + p");
  assert.match(await summary.innerText(), /до 1890.*1910/);
  assert.doesNotMatch(await summary.innerText(), /1905/);
  await page.goto(srv.url + "/#/places?place=period&from=1901&to=1901");
  const panel = page.locator(".place-panel h2 + p");
  assert.match(await panel.innerText(), /1900–1910/);
  assert.doesNotMatch(await panel.innerText(), /1905|1890/);
  await page.goto(srv.url + "/#/places?q=Example&from=1909&to=1909");
  const item = page.locator(".places-list.nested button").filter({ hasText: "Example Place" });
  assert.match(await item.innerText(), /1900–1910/);
  assert.doesNotMatch(await item.innerText(), /1905|1890/);
});

test("compact dates keep partial-year cutoffs that match the same calendar year", async (t) => {
  const page = await open(t, "cutoff", "en", "/people", extendTree((D) => {
    D.places.period = { name: "Example Place", short: "Example Place", lat: 50, lng: 1, parent: "leeds" };
    const born = { year: 1900, date: "BEF MAR 1900", dateParts: { year: 1900, month: 3, qualifier: "before" } };
    const died = { year: 1900, date: "AFT 10 AUG 1900", dateParts: { year: 1900, month: 8, day: 10, qualifier: "after" } };
    const p = D.people.I4;
    p.birth = born;
    p.death = died;
    p.events.push(
      { ...born, type: "Birth", place: "Example Place", placeKey: "period", sort: 19000314 },
      { ...died, type: "Death", place: "Example Place", placeKey: "period", sort: 19000811 },
    );
  }));
  const row = page.locator('#pf-out a[href="#/person/I4"] .sub').first();
  const en = /before Mar 1900.*after 10 Aug 1900/;
  const es = /antes de marzo de 1900.*después del 10 de agosto de 1900/;
  assert.match(await row.innerText(), en);
  await row.click();
  const title = page.locator("#w-graph .g-node.focus title");
  assert.match(await title.textContent(), en);
  await choose(page, "es");
  assert.match(await title.textContent(), es);
  await page.goto(srv.url + "/#/places?place=period&from=1900&to=1900");
  assert.match(await page.locator(".place-panel h2 + p").innerText(), es);
});

test("the localized timeline keeps conflicting dates, their evidence and the selected fact separate", async (t) => {
  const page = await open(t, "timeline", "en", "/person/I4?fact=e91", extendTree((D) => {
    const event = { type: "Birth", place: "Example Place" };
    const source = { title: "Example register", page: "2" };
    const first = { ...source, text: "First of May" };
    D.people.I4.events = [
      { ...event, fid: "e90", date: "1 May 1905", dateDisplay: "1 May 1905", sort: 19050501, dateParts: { day: 1, month: 5, year: 1905 }, citations: [first] },
      { ...event, fid: "e91", date: "2 May 1905", dateDisplay: "2 May 1905", sort: 19050502, dateParts: { day: 2, month: 5, year: 1905 },
        citations: [{ ...source, text: "Second of May" }] },
      { ...event, fid: "e92", date: "1900-1910", dateDisplay: "1900–1910", sort: 19050615, citations: [first],
        dateParts: { year: 1900, end: { year: 1910 }, qualifier: "range" } },
      { ...event, fid: "e93", date: "Season unknown", dateDisplay: "Season unknown", sort: null },
    ];
  }));
  const rows = page.locator(".timeline-list li").filter({ has: page.locator(".t-body[data-fid]") });
  for (const [locale, month] of [["en", "May"], ["ru", "мая"], ["uk", "травня"], ["es", "de mayo de"]]) {
    if (locale !== "en") await choose(page, locale);
    assert.deepEqual(await rows.locator(".t-date").allTextContents(), [`1 ${month} 1905`, `2 ${month} 1905`, "1900–1910", "Season unknown"]);
    const first = await rows.locator('[data-fid="e90"] .cite a').getAttribute("href");
    const second = await rows.locator('.fact-target[data-fid="e91"] .cite a').getAttribute("href");
    assert.notEqual(first, second);
    assert.equal(await rows.locator('[data-fid="e92"] .cite a').getAttribute("href"), first);
    assert.match(await page.locator(first).innerText(), /First of May/);
    assert.match(await page.locator(second).innerText(), /Second of May/);
  }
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

test("a sibling path and connection count agree in a view with both parents hidden", async (t) => {
  srv.env.DB.exec(`
    INSERT INTO members (principal, person_id, is_owner, created_at) VALUES ('sibling@example.test','I1',1,'2024-01-01');
    INSERT INTO views (id,name,filter) VALUES ('siblings','Siblings','{"exclude_people":["I2","I3"]}');`);
  const page = await open(t, "sibling", "en", "/person/I16", (p) =>
    p.addInitScript(() => sessionStorage.setItem("previewView", "siblings")));
  const graph = page.locator("#w-graph");
  assert.match(await page.locator("#w-rel-out p").first().innerText(), /sister/);
  assert.match(await graph.locator(".graph-stats").innerText(), /Connected to 1 of/);
  await graph.locator('[data-k="sibs"]').uncheck();
  await page.locator("#w-rel-show").click();
  await choose(page, "es");
  assert.match(await page.locator("#w-rel-out").innerText(), /hermana/);
  assert.equal(await graph.locator(".g-node.on").count(), 2);
  assert.equal(await graph.locator(".g-sibling.on").count(), 1);
  assert.equal(await graph.locator('a[href="#/person/I2"], a[href="#/person/I3"]').count(), 0);
});

test("an empty view keeps the header, language switch and preview exit usable on the home page and tree", async (t) => {
  srv.env.DB.exec(`
    INSERT INTO members (principal, is_owner, created_at) VALUES ('empty-view@example.test',1,'2024-01-01');
    INSERT INTO views (id,name,filter) VALUES ('empty','Empty','{"branches":["unlisted"]}');`);
  const page = await open(t, "empty-view", "en", "/", (p) => p.addInitScript(() => {
    if (location.hash === "#/") sessionStorage.setItem("previewView", "empty");
  }));
  assert.doesNotMatch(await page.locator("main").innerText(), /Infinity|NaN/);
  assert.equal(await page.locator('a[href*="undefined"]').count(), 0);
  assert.match(await page.locator("main").innerText(), /No people are visible/);
  await page.goto(srv.url + "/#/tree/I1");
  await choose(page, "uk");
  assert.match(await page.locator("main").innerText(), /немає видимих профілів/i);
  await page.locator(".preview-bar button").click();
  await page.locator(".tree-stage").waitFor();
  assert.equal(await lang(page), "uk");
});

test("a limited preview only reads the selected view while the owner switches languages and pages", async (t) => {
  srv.env.DB.exec(`
    INSERT INTO members (principal, is_owner, created_at) VALUES ('view-only@example.test',1,'2024-01-01');
    INSERT INTO views (id,name,filter) VALUES ('no-research','Limited','{"research":false,"exclude_people":["I2"]}');`);
  const reads = [];
  const page = await open(t, "view-only", "es", "/person/I4", async (p) => {
    await p.clock.install();
    await extendTree((D) => D.people.I4.events.push({ type: "Residence", place: "Example Place" }))(p);
    await p.addInitScript(() => {
      if (location.hash === "#/person/I4") sessionStorage.setItem("previewView", "no-research");
    });
    p.on("request", (r) => {
      const url = new URL(r.url());
      if (!url.pathname.startsWith("/api/") || ["/api/me", "/api/me/locale"].includes(url.pathname)) return;
      if (["/api/tree", "/api/graph/path"].includes(url.pathname) && url.searchParams.get("preview_view") === "no-research") return;
      reads.push(url.pathname);
    });
  });
  await page.locator("#w-rel-out p").first().waitFor();
  await choose(page, "uk");
  const controls = await page.locator('#w-edit, #w-me, #ph-add, a[href="#/admin"]').count();
  await page.goto(srv.url + "/#/research/todo");
  await page.locator('a.on[href="#/research/todo"]').waitFor();
  const liveTasks = await page.locator('#td-new, a[href="#/research/queue"]').count();
  await page.goto(srv.url + "/#/research/queue");
  await page.locator('a.on[href="#/research/todo"]').waitFor({ state: "detached" });
  await page.goto(srv.url + "/#/search?q=family");
  await page.locator("#search-all").waitFor();
  await page.clock.fastForward(1000);
  await choose(page, "ru");
  await page.goto(srv.url + "/#/places?tab=unplaced&fix=Example%20Place");
  await page.locator(".unplaced .pl-name").filter({ hasText: "Example Place" }).waitFor();
  assert.equal(await page.locator(".place-form").count(), 0);
  await page.goto(srv.url + "/#/admin");
  await page.locator(".unplaced").waitFor({ state: "detached" });
  await page.locator(".preview-bar").waitFor();
  assert.deepEqual(reads, []);
  assert.equal(controls + liveTasks, 0);
  assert.equal(await lang(page), "ru");
  await page.locator(".preview-bar button").click();
  await page.locator('[data-preview="no-research"]').waitFor();
  assert.equal(await page.locator(".preview-bar").count(), 0);
  assert.equal(await lang(page), "ru");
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

test("edit and suggestion forms omit hidden notes across language changes", async (t) => {
  srv.env.DB.exec(`INSERT INTO views (id,name,filter) VALUES ('quiet','Quiet','{"notes":false}');`);
  for (const role of ["editor", "member"]) {
    const principal = "quiet-" + role;
    await srv.env.DB.prepare("INSERT INTO grants (principal,tree_id,role,view_id) SELECT ?,id,?,'quiet' FROM trees")
      .bind(principal + "@example.test", role).run();
    const page = await open(t, principal, "es", "/source/S77", extendTree((D) => {
      D.sources.S77 = { id: "S77", title: "Example source" };
      D.research.media.I4 = [{ file: "example.jpg", caption: "Example caption" }];
    }));
    page.on("dialog", (dialog) => dialog.dismiss());
    await page.route(/\/api\/(edit|proposals)\b/, (r) => r.fulfill({ status: 409, json: { error: "Example conflict" } }));
    const submit = async (form, action, memberPath = "proposals") => {
      const path = "/api/" + (role === "editor" ? "edit" : memberPath);
      const request = page.waitForRequest((r) => new URL(r.url()).pathname === path && r.method() === "POST");
      await form.locator("button.primary").click();
      const data = (await request).postDataJSON();
      const op = (data.payload || data).ops[0];
      assert.equal(op.op, action);
      assert.ok(!Object.hasOwn(op.data || op.set || op, "note"));
    };
    await page.locator('#src-tools [data-a="edit"]').click();
    const source = page.locator(".source-form");
    await source.locator('[name="title"]').fill("Updated source");
    await source.locator('[name="reason"]').fill("Example reason");
    await choose(page, "uk");
    await submit(source, "source.upsert");
    assert.equal(await source.locator('[name="note"]').count(), 0);
    await page.goto(srv.url + "/#/place/leeds");
    await page.locator(".place-layout aside .btn-row .btn").first().click();
    const place = page.locator(".place-form");
    await choose(page, "ru");
    await submit(place, "place.save");
    assert.equal(await place.locator("textarea").count(), 0);
    await page.goto(srv.url + "/#/person/I4");
    await page.locator('[data-w="event"]').click();
    assert.equal(await page.locator('#w-form [name="note"], [data-w="review"], .fact-verify, #w-comments, .f-actions [data-a="keep"], .f-actions [data-a="reopen"]').count(), 0);
    await page.locator("#w-photos figure").first().click();
    await page.locator('dialog.lightbox [data-a="edit"]').click();
    const photo = page.locator(".lb-edit");
    await photo.locator('[name="caption"]').fill("Updated caption");
    assert.equal(await photo.locator('[name="note"]').count(), 0);
    await submit(photo, "media.update", "edit/preview");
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
      return r.fulfill({ json: { messages: [{ role: "user", text: "Earlier message" }, { role: "notice", notice: "stopped" }, { role: "notice", notice: "replyFailed" }], changes: [], busy: false } });
    });
  });
  await page.locator(".chat-fab").click();
  await page.locator(".chat-msg.me").waitFor();
  const draft = page.locator(".chat-form textarea");
  const notices = page.locator(".chat-note");
  assert.match((await notices.allTextContents()).join(" "), /Stopped.*couldn.t reply/);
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
  assert.match((await notices.allTextContents()).join(" "), /Se detuvo.*no pudo responder/);
  assert.equal(await page.locator(".chat-msg.me").innerText(), "Earlier message");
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

test("an account retry stays language neutral until the saved preference is known", async (t) => {
  let requests = 0, indicator;
  const page = await open(t, "recover", "uk-UA", "/people", (p) => p.route("**/api/me", async (r) => {
    if (++requests === 1) return r.fulfill({ status: 503, json: {} });
    indicator = await p.locator('p[aria-live="polite"]').innerText();
    await r.continue();
  }));
  assert.equal(indicator, "…");
  assert.equal(await lang(page), "uk");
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

for (const step of ["catalog", "save"]) test(`a stalled language ${step} releases the controls and allows another choice`, async (t) => {
  const pattern = step === "catalog" ? "**/assets/site-*.js" : "**/api/me/locale";
  const request = Promise.withResolvers();
  const page = await open(t, step, "en-US", "/people", async (p) => {
    await p.clock.install();
    await p.route(pattern, (r) => { request.resolve(r); }, { times: 1 });
  });
  await page.locator("#language").click();
  await page.locator('#language-options [lang="es"]').click();
  const route = await request.promise;
  await page.clock.fastForward(31000);
  await page.locator('.language-switch [role="alert"]').waitFor({ timeout: 1500 });
  assert.equal(await lang(page), step === "catalog" ? "en" : "es");
  await choose(page, "uk");
  await route.abort().catch(() => {}); // The earlier preference request may already have been canceled.
  assert.equal(await lang(page), "uk");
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

test("search suggestions stay on screen beside both header controls", async (t) => {
  const page = await open(t, "other", "en-US", "/people", (p) => p.setViewportSize({ width: 428, height: 780 }));
  await page.locator("#search").fill("Eva");
  const box = await page.locator("#search-results").boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 428, JSON.stringify(box));
});

async function withChange(t, principal, status, prepare) {
  const page = await open(t, principal, "en-US", "/people", async (p) => {
    await p.addInitScript(() => localStorage.setItem("chat:all", "pending"));
    await p.route("**/api/me", async (r) => r.fulfill({ json: { ...await (await r.fetch()).json(), ai: true } }));
    await p.route("**/api/chat/pending?*", (r) => r.fulfill({ json: {
      messages: [{ role: "assistant", parts: [{ change: 8 }] }], changes: [{ id: 8, status, summary: "Example", ops: [] }], busy: false,
    } }));
    await prepare(p);
  });
  await page.locator(".chat-fab").click();
  await page.locator('[data-change="8"]').waitFor();
  return page;
}

test("a failed chat preview changes language without sending the edit again", async (t) => {
  let previews = 0;
  const page = await withChange(t, "pending", "pending", async (p) => {
    await p.route("**/api/edit/preview?*", (r) => {
      previews++;
      return r.fulfill({ status: 400, json: { error: "Example detail" } });
    });
  });
  const error = page.locator(".chat-diff .sev-error");
  assert.match(await error.innerText(), /can't be applied.*Example detail/);
  await choose(page, "es");
  assert.match(await error.innerText(), /no se puede aplicar.*Example detail/);
  assert.equal(previews, 1);
});

for (const action of ["apply", "undo"]) test(`chat ${action} waits for a concurrent language change before reloading`, async (t) => {
  const decision = Promise.withResolvers(), language = Promise.withResolvers();
  const page = await withChange(t, action, action === "apply" ? "pending" : "applied", async (p) => {
    await p.route("**/api/edit/preview?*", (r) => r.fulfill({ json: { touched: [] } }));
    await p.route(`**/api/chat/changes/8/${action}?*`, async (r) => {
      await decision.promise;
      await r.fulfill({ json: {} });
    });
    const pause = action === "apply" ? "**/assets/site-*.js" : "**/api/me/locale";
    await p.route(pause, async (r) => { await language.promise; await r.continue(); }, { times: 1 });
  });
  const button = page.locator('[data-change="8"] .btn').first();
  const decided = page.waitForResponse((r) => r.url().includes(`chat/changes/8/${action}`));
  try {
    if (action === "undo") await button.click();
    await page.locator("#language").click();
    await page.locator('#language-options [lang="es"]').click();
    if (action === "apply") await button.click();
    else await page.locator('html[lang="es"] #language[aria-busy=true]').waitFor();
    decision.resolve();
    await decided;
    await assert.rejects(page.waitForEvent("domcontentloaded", { timeout: 350 }), { name: "TimeoutError" });
    assert.equal(await page.locator("#language").getAttribute("aria-busy"), "true");
    const reloaded = page.waitForEvent("domcontentloaded");
    language.resolve();
    await reloaded;
    await page.locator("#language").waitFor();
    assert.equal(await lang(page), "es");
  } finally { decision.resolve(); language.resolve(); }
});

test("a completed upload stays locked and a failed language save is reported before reload", async (t) => {
  const language = Promise.withResolvers();
  let notice, uploads = 0;
  const page = await open(t, "upload", "en-US", "/person/I4", async (p) => {
    await p.route("**/api/me/locale", async (r) => { await language.promise; await r.fulfill({ status: 503, json: {} }); });
    await p.route("**/api/attachments?*", (r) => { uploads++; return r.fulfill({ json: {} }); });
    p.on("dialog", async (d) => { notice = d.message(); await d.accept(); });
  });
  const box = page.locator("#w-attachments"), submit = box.locator("form .primary");
  await box.getByRole("button", { name: "Add an attachment" }).click();
  await box.locator('input[name="file"]').setInputFiles({ name: "sample.txt", mimeType: "text/plain", buffer: Buffer.from("Example") });
  try {
    await page.locator("#language").click();
    await page.locator('#language-options [lang="es"]').click();
    await page.locator('html[lang="es"] #language[aria-busy=true]').waitFor();
    await Promise.all([page.waitForResponse((r) => r.url().includes("api/attachments?")), submit.click()]);
    await assert.rejects(box.locator("form .primary:enabled").waitFor({ timeout: 350 }), { name: "TimeoutError" });
    assert.ok(await submit.isDisabled());
    const reloaded = page.waitForEvent("domcontentloaded");
    language.resolve();
    await reloaded;
    assert.equal(uploads, 1);
    assert.match(notice || "", /guardar el idioma/);
  } finally { language.resolve(); }
});

test("tree and preview changes wait for the language download and account write", async (t) => {
  srv.env.DB.exec(`
    INSERT INTO trees (id,name,definition) VALUES ('next','Second tree','{}');
    INSERT INTO members (principal,is_owner,created_at) VALUES ('switch@example.test',1,'2024-01-01');
    INSERT INTO views (id,name,filter) VALUES ('switch-view','Preview','{}');`);
  const page = await open(t, "switch", "en-US", "/admin");
  const tree = page.locator(".tree-switch");
  const preview = page.locator('[data-preview="switch-view"]');
  await preview.waitFor();
  const download = Promise.withResolvers(), write = Promise.withResolvers();
  await page.route("**/assets/site-*.js", async (r) => { await download.promise; await r.continue(); }, { times: 1 });
  await page.route("**/api/me/locale", async (r) => { await write.promise; await r.continue(); }, { times: 1 });
  try {
    await page.locator("#language").click();
    await page.locator('#language-options [lang="es"]').click();
    assert.ok(await tree.isDisabled() && await preview.isDisabled(), "switching can cancel the language download");
    download.resolve();
    await page.locator('html[lang="es"] #language[aria-busy="true"]').waitFor();
    assert.ok(await tree.isDisabled() && await preview.isDisabled(), "switching can race the preference write");
  } finally { download.resolve(); write.resolve(); }
  await page.locator('.tree-switch:enabled').waitFor();
  await Promise.all([page.waitForEvent("domcontentloaded"), tree.selectOption("next")]);
  await page.locator("#language").waitFor();
  assert.equal(await tree.inputValue(), "next");
  assert.equal(await lang(page), "es");
});

test("blocked storage cannot turn an owner preview into a full tree or lose a tree switch", async (t) => {
  srv.env.DB.exec(`
    INSERT INTO trees (id,name,definition) VALUES ('no-storage','Another tree','{}');
    INSERT INTO members (principal,is_owner,created_at) VALUES ('blocked@example.test',1,'2024-01-01');
    INSERT INTO views (id,name,filter) VALUES ('blocked-view','Restricted','{"research":false}');`);
  const page = await open(t, "blocked", "en-US", "/admin", (p) => p.addInitScript(() => {
    for (const key of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("Blocked", "SecurityError"); } });
    }
  }));
  let alert;
  page.on("dialog", async (d) => { alert = d.message(); await d.accept(); });
  await page.locator('[data-preview="blocked-view"]').click();
  assert.match(alert || "", /storage/i);
  assert.match(page.url(), /#\/admin$/);
  const tree = page.locator(".tree-switch");
  await Promise.all([page.waitForEvent("domcontentloaded"), tree.selectOption("no-storage")]);
  await page.locator("#language").waitFor();
  assert.equal(await tree.inputValue(), "no-storage");
});
