// Browser tests for present mode and the review lint. Needs Chromium for Playwright
// (`npx playwright install chromium` in the template, or CHROME_PATH).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { scaffold, tryRun } from "./helpers.mjs";

let deck, lib, server, url, browser;

// The deck outlives every test in this file, so cleanup lives in the file-level after().
const cleanups = [];
before(async () => {
  deck = scaffold({ after: (fn) => cleanups.push(fn) }, ["--keep-examples"], { install: true });
  addFixtureSlides(deck);
  process.chdir(deck); // lib.mjs builds and serves the deck in the cwd
  lib = await import(pathToFileURL(join(deck, "scripts/lib.mjs")));
  ({ server, url } = await lib.buildAndServe());
  browser = await lib.launch();
}, { timeout: 300_000 });

after(async () => {
  await browser?.close();
  await server?.close();
  process.chdir("/");
  for (const fn of cleanups) fn();
});

/** Test-only slide: an EChart without a source. */
function addFixtureSlides(dir) {
  writeFileSync(join(dir, "src/slides/90-fixtures.tsx"), `import { EChart, SlideFrame } from "../deck/components";
import { defineSlide } from "../deck/types";

export const uncitedChart = defineSlide({
  id: "uncited-chart",
  Component: () => (
    <SlideFrame kind="results" title="An EChart without a source fails the citation lint.">
      <EChart label="Uncited line" height={500}
        option={{ xAxis: { type: "category", data: ["A", "B", "C"] }, series: [{ name: "S", type: "line", data: [1, 2, 3] }] }} />
    </SlideFrame>
  ),
});
`);
  const idx = join(dir, "src/slides/index.ts");
  writeFileSync(idx, readFileSync(idx, "utf8")
    .replace('import { defineDeck } from "../deck/types";', 'import { defineDeck } from "../deck/types";\nimport { uncitedChart } from "./90-fixtures";')
    .replace("mediaFigure, trendChart,", "mediaFigure, trendChart, uncitedChart,"));
}

async function present(hash = "") {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${url}${hash}`);
  await page.waitForSelector(".stage[data-slide-id]");
  return page;
}
const slideId = (page) => page.locator(".viewport .stage").first().getAttribute("data-slide-id");
const deckInfo = (page) => page.evaluate(() => window.__DECK__);

test("a step past the slide's last step is clamped", async () => {
  const probe = await present("#/1");
  const { slides } = await deckInfo(probe);
  await probe.close();
  const i = slides.findIndex((s) => s.steps > 0);
  assert.ok(i >= 0, "example deck should have a slide with click steps");
  const n = i + 1, max = slides[i].steps;
  const page = await present(`#/${n}/99`);
  await page.waitForFunction((h) => location.hash === h, `#/${n}/${max}`);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction((h) => location.hash === h, max > 1 ? `#/${n}/${max - 1}` : `#/${n}`);
  await page.close();
});

test("editing the URL hash navigates", async () => {
  const page = await present("#/1");
  const { slides } = await deckInfo(page);
  await page.evaluate(() => { location.hash = "#/5"; });
  await page.waitForFunction((id) => document.querySelector(".viewport .stage")?.getAttribute("data-slide-id") === id, slides[4].id);
  assert.equal(await slideId(page), slides[4].id);
  await page.close();
});

test("shortcuts with Ctrl/Meta/Alt are left to the browser", async () => {
  const page = await present("#/1");
  for (const k of ["Control+n", "Meta+n", "Alt+n"]) await page.keyboard.press(k);
  assert.equal(await page.locator(".notes").count(), 0, "notes toggled by a modified key");
  for (const k of ["Control+ArrowRight", "Meta+ArrowRight"]) await page.keyboard.press(k);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => location.hash), "#/1");
  await page.keyboard.press("n");
  assert.equal(await page.locator(".notes").count(), 1, "plain n should still toggle notes");
  await page.close();
});

test("review fails a deck with duplicate slide ids", { timeout: 300_000 }, () => {
  const idx = join(deck, "src/slides/index.ts");
  const orig = readFileSync(idx, "utf8");
  writeFileSync(idx, orig.replace("title, agenda,", "title, agenda, agenda,"));
  try {
    const r = tryRun(process.execPath, ["scripts/review.mjs"], deck);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /\[duplicate-id\] .*"agenda"/);
  } finally {
    writeFileSync(idx, orig);
  }
});

async function lintSlide(n, mutate) {
  const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H }, reducedMotion: "reduce" });
  try {
    await page.goto(`${url}?static&slide=${n}`);
    await lib.waitReady(page);
    if (mutate) await page.evaluate(mutate);
    return await page.evaluate(readFileSync(join(deck, "scripts/lint-in-page.js"), "utf8"));
  } finally {
    await page.close();
  }
}
const heroIssues = (r) => r.issues.filter((i) => i.rule === "hero-effects");
async function slideList() {
  const probe = await present();
  try { return (await deckInfo(probe)).slides; } finally { await probe.close(); }
}

test("hero-effects passes every example slide", async () => {
  const slides = await slideList();
  for (let n = 1; n <= slides.length; n++) {
    assert.deepEqual(heroIssues(await lintSlide(n)), [], `slide ${n} (${slides[n - 1].id})`);
  }
});

test("hero-effects warns when a Stat slide also gets a glow background", async () => {
  const slides = await slideList();
  const n = slides.findIndex((s) => s.id === "contrast-floor") + 1;
  const r = await lintSlide(n, () => {
    const bg = document.createElement("div");
    bg.className = "bg bg-aurora";
    document.querySelector(".stage").prepend(bg);
  });
  const found = heroIssues(r);
  assert.equal(found.length, 1, JSON.stringify(r.issues));
  assert.equal(found[0].level, "warn");
  assert.match(found[0].msg, /count-up Stat.*glow background/);
});

const slideNo = async (id) => (await slideList()).findIndex((s) => s.id === id) + 1;
const ruleIssues = (r, rule) => r.issues.filter((i) => i.rule.startsWith(rule));

test("the EChart example renders real SVG text and passes the chart lint", async () => {
  const n = await slideNo("trend-chart");
  const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H }, reducedMotion: "reduce" });
  try {
    await page.goto(`${url}?static&slide=${n}`);
    await lib.waitReady(page);
    assert.ok(await page.locator('[data-figure="echart"] svg text').count() > 10, "ECharts should draw SVG text");
    assert.equal(await page.locator('[data-figure="echart"] .illustrative').count(), 1);
    const r = await page.evaluate(readFileSync(join(deck, "scripts/lint-in-page.js"), "utf8"));
    assert.deepEqual(r.issues, [], JSON.stringify(r.issues));
  } finally {
    await page.close();
  }
});

test("an EChart without cite fails source-missing", async () => {
  const r = await lintSlide(await slideNo("uncited-chart"));
  const found = ruleIssues(r, "source-missing");
  assert.equal(found.length, 1, JSON.stringify(r.issues));
  assert.equal(found[0].level, "error");
  assert.deepEqual(ruleIssues(r, "chart-"), [], "one series needs no highlight");
});

test("chart lint warns on charts that break the chart guide", async () => {
  const r = await lintSlide(await slideNo("trend-chart"), () => {
    const el = document.querySelector('[data-figure="echart"]');
    Object.assign(el.dataset, { chartTypes: "bar,pie", chartSeries: "6", chartPoints: "20", chartHighlight: "none",
      chartBarBaseline: "nonzero", chartDualAxis: "true" });
  });
  const msgs = r.issues.filter((i) => i.rule.startsWith("chart-")).map((i) => `${i.level} ${i.rule} ${i.msg}`);
  for (const re of [/warn chart-type .*pie/, /warn chart-legibility 6 series/, /warn chart-legibility .*no `highlight`/,
    /warn chart-legibility 20 bars/, /warn chart-baseline/, /warn chart-dual-axis/]) {
    assert.ok(msgs.some((m) => re.test(m)), `missing ${re} in ${JSON.stringify(msgs)}`);
  }
});

test("sparse-layout passes every example slide", async () => {
  const slides = await slideList();
  for (let n = 1; n <= slides.length; n++) {
    const found = ruleIssues(await lintSlide(n), "sparse-layout");
    assert.deepEqual(found, [], `slide ${n} (${slides[n - 1].id}): ${JSON.stringify(found)}`);
  }
});

test("sparse-layout warns when a content slide leaves a large empty body", async () => {
  const r = await lintSlide(await slideNo("results"), () => {
    const body = document.querySelector(".frame-body");
    body.innerHTML = "";
    const stub = document.createElement("div");
    stub.className = "card";
    stub.textContent = "Tiny stub";
    stub.style.cssText = "width:280px;height:120px;flex:0 0 auto;align-self:flex-start;min-height:0;";
    body.appendChild(stub);
  });
  const found = ruleIssues(r, "sparse-layout");
  assert.equal(found.length, 1, JSON.stringify(r.issues));
  assert.equal(found[0].level, "warn");
  assert.match(found[0].msg, /frame-body/);
});

test("BarChart fills the remaining body with a capped bar thickness", async () => {
  const n = await slideNo("results");
  const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H }, reducedMotion: "reduce" });
  try {
    await page.goto(`${url}?static&slide=${n}`);
    await lib.waitReady(page);
    const metrics = await page.evaluate(() => {
      const body = document.querySelector(".frame-body").getBoundingClientRect();
      const chart = document.querySelector("[data-figure='chart']").getBoundingClientRect();
      const bars = [...document.querySelectorAll(".chart-bar")].map((el) => el.getBoundingClientRect());
      return {
        bodyH: body.height,
        chartH: chart.height,
        barHeights: bars.map((b) => b.height),
        topGap: chart.top - body.top,
        botGap: body.bottom - chart.bottom,
      };
    });
    assert.ok(metrics.barHeights.length === 3, JSON.stringify(metrics));
    for (const h of metrics.barHeights) {
      assert.ok(h >= 28 && h <= 72, `bar thickness ${h} should be capped (~28–72px): ${JSON.stringify(metrics)}`);
    }
    assert.ok(metrics.chartH / metrics.bodyH >= 0.7, `chart should fill leftover body: ${JSON.stringify(metrics)}`);
    assert.ok(metrics.topGap < 48, `chart should hang from the title, not float: ${JSON.stringify(metrics)}`);
  } finally {
    await page.close();
  }
});

test("?presenter shows the speaker layout and stays in step with the audience window", async () => {
  // BroadcastChannel only spans one browser context, so both pages share a context
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const aud = await ctx.newPage();
    await aud.goto(`${url}#/1`);
    await aud.waitForSelector(".viewport .stage[data-slide-id]");
    const { slides } = await deckInfo(aud);
    const i = slides.findIndex((s) => s.steps > 1);
    assert.ok(i >= 0 && i < slides.length - 1, "example deck needs a slide with 2+ steps that is not last");

    // audience is already at slide i+1 when the presenter opens: it must learn that, not start at 1
    await aud.evaluate((h) => { location.hash = h; }, `#/${i + 1}`);
    await aud.waitForFunction((id) => document.querySelector(".viewport .stage")?.getAttribute("data-slide-id") === id, slides[i].id);
    const pres = await ctx.newPage();
    await pres.goto(`${url}?presenter`);
    await pres.waitForSelector(".presenter .pv-frame .stage[data-slide-id]");
    await pres.waitForFunction((id) => document.querySelector(".pv-current .stage")?.getAttribute("data-slide-id") === id, slides[i].id);

    // speaker layout present; audience clean
    for (const sel of [".pv-current", ".pv-next", ".pv-notes", ".pv-time"]) assert.equal(await pres.locator(sel).count(), 1, sel);
    for (const sel of [".presenter", ".pv-next", ".pv-time", ".notes"]) assert.equal(await aud.locator(sel).count(), 0, `audience shows ${sel}`);
    assert.match(await pres.locator(".pv-next").innerText(), /Next step/);

    // stepwise forward in the audience window -> presenter follows
    await aud.keyboard.press("ArrowRight");
    await pres.waitForFunction((h) => location.hash === h, `#/${i + 1}/1`);
    // forward in the presenter window -> audience follows (intermediate step)
    await pres.keyboard.press("ArrowRight");
    await aud.waitForFunction((h) => location.hash === h, `#/${i + 1}/2`);
    // back in the presenter -> audience follows
    await pres.keyboard.press("ArrowLeft");
    await aud.waitForFunction((h) => location.hash === h, `#/${i + 1}/1`);
    // past the last step the next preview becomes the next slide
    await pres.keyboard.press("End");
    await aud.waitForFunction((n) => location.hash === `#/${n}`, slides.length);
    assert.match(await pres.locator(".pv-next").innerText(), /End of deck/);
    await aud.keyboard.press("ArrowLeft");
    await pres.waitForFunction((h) => location.hash !== h, `#/${slides.length}`);
    assert.equal(await aud.locator(".notes").count(), 0, "audience notes opened without N");
  } finally {
    await ctx.close();
  }
});

test("P opens the named presenter window; N still toggles the in-page notes", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const aud = await ctx.newPage();
    await aud.goto(`${url}#/2`);
    await aud.waitForSelector(".viewport .stage[data-slide-id]");
    const popup = ctx.waitForEvent("page");
    await aud.keyboard.press("p");
    const pres = await popup;
    await pres.waitForSelector(".presenter");
    assert.match(pres.url(), /\?presenter#\/2/);
    await aud.keyboard.press("Control+p");
    await aud.keyboard.press("n");
    assert.equal(await aud.locator(".notes").count(), 1);
    assert.equal(await ctx.pages().length, 2, "Ctrl+P must not open another window");
    await aud.keyboard.press("n");
    assert.equal(await aud.locator(".notes").count(), 0);
  } finally {
    await ctx.close();
  }
});

test("presenter timer Reset restarts from 0 while running or paused", async () => {
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
  const sec = (t) => { const p = t.split(":").map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
  try {
    await page.goto(`${url}?presenter#/2`);
    await page.waitForSelector(".pv-time");
    await page.waitForFunction(() => {
      const t = document.querySelector(".pv-time")?.textContent ?? "00:00";
      const p = t.split(":").map(Number);
      return (p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]) >= 2;
    }, undefined, { timeout: 8_000 });
    const before = await page.locator(".pv-time").innerText();
    await page.getByRole("button", { name: "Reset" }).click();
    await page.waitForTimeout(500); // at least one 250ms tick; the old bug restored the previous elapsed here
    const afterRun = await page.locator(".pv-time").innerText();
    assert.ok(sec(afterRun) <= 1, `running reset should restart from 0, got ${afterRun} (was ${before})`);
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: "Reset" }).click();
    assert.equal(await page.locator(".pv-time").innerText(), "00:00");
    await page.waitForTimeout(500);
    assert.equal(await page.locator(".pv-time").innerText(), "00:00", "paused reset should stay at 0");
  } finally {
    await page.close();
  }
}, { timeout: 15_000 });
