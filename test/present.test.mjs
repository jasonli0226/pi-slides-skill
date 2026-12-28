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

/** Test-only slides: an EChart without a source, and two neighbours that use the `slide` transition,
 * a click-by-click sequence, and text that overflows its box. */
function addFixtureSlides(dir) {
  writeFileSync(join(dir, "src/slides/90-fixtures.tsx"), `import { BarChart, EChart, SlideFrame, Stat } from "../deck/components";
import { Appear } from "../deck/components";
import { C4Container, Sequence } from "../deck/diagrams";
import { Magic, magicName } from "../deck/magic";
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

export const slideA = defineSlide({
  id: "slide-a",
  transition: "slide",
  Component: () => <SlideFrame kind="closing" title="Typography gypq: a long headline that wraps onto a second line and keeps every descender" />,
});

export const slideB = defineSlide({
  id: "slide-b",
  transition: "slide",
  Component: () => <SlideFrame kind="closing" title="The neighbour of slide A" />,
});

export const MAGIC_IDS = ["none", "1", "a b", "a_b", "a_20_b"];
Object.assign(window, { __MAGIC_NAMES__: MAGIC_IDS.map(magicName), __MAGIC_NAME__: magicName });

const KpiBox = ({ width, height, fontSize }: { width: number; height: number; fontSize: number }) => (
  <Magic id="kpi box" style={{ width, height }}>
    <div style={{ height: "100%", display: "grid", placeItems: "center", background: "var(--accent)", borderRadius: 24 }}>
      <Magic as="span" id="kpi_num" style={{ fontSize, lineHeight: 1 }}>98%</Magic>
    </div>
  </Magic>
);

export const magicA = defineSlide({
  id: "magic-a",
  Component: () => <SlideFrame kind="closing" title="Three numbers matter this quarter."><KpiBox width={400} height={220} fontSize={80} /></SlideFrame>,
});

export const magicB = defineSlide({
  id: "magic-b",
  transition: "magic",
  steps: 1,
  Component: () => (
    <SlideFrame kind="closing" title="Accuracy is the one that moved.">
      <KpiBox width={900} height={560} fontSize={240} />
      <Appear at={1}><Magic id="late">Evidence</Magic></Appear>
    </SlideFrame>
  ),
});

export const magicC = defineSlide({
  id: "magic-c",
  transition: "magic",
  steps: 1,
  Component: () => (
    <SlideFrame kind="closing" title="Everything on this slide arrives settled.">
      <div style={{ display: "grid", gridTemplateColumns: "500px 500px 1fr", gap: 24, height: 640 }}>
        <Magic id="kpi box"><Stat value={98} suffix="%" label="Accuracy" illustrative /></Magic>
        <BarChart illustrative data={[{ label: "A", value: 9 }, { label: "B", value: 5 }]} />
        <div style={{ display: "grid", gridTemplateRows: "1fr 1fr" }}>
          <C4Container cols={2} legend={false} nodes={[
            { id: "x", label: "X", kind: "system", row: 1, col: 1 }, { id: "y", label: "Y", kind: "external", row: 1, col: 2 }]}
            relations={[{ from: "x", to: "y", label: "Calls" }]} />
          <Sequence actors={[{ id: "a", label: "A" }, { id: "b", label: "B" }]} messages={[{ from: "a", to: "b", label: "Ask" }]} />
        </div>
      </div>
      <Appear at={1}><p data-late>Evidence</p></Appear>
    </SlideFrame>
  ),
});

export const statSmall = defineSlide({
  id: "stat-small",
  Component: () => (
    <SlideFrame kind="closing" title="One of three numbers stands out.">
      <div className="grid-3"><Stat magic="acc" value={98} suffix="%" size="md" label="Accuracy" illustrative /><p>Two</p><p>Three</p></div>
    </SlideFrame>
  ),
});
export const statLarge = defineSlide({
  id: "stat-large",
  transition: "magic",
  Component: () => <SlideFrame kind="closing" title="Accuracy is the number that moved."><Stat magic="acc" value={98} suffix="%" size="xl" label="Accuracy" illustrative /></SlideFrame>,
});

export const longWord = defineSlide({
  id: "long-word",
  Component: () => <SlideFrame kind="title" title="Datenschutzgrundverordnung verstehen" />,
});

const LONG_LABEL = "POST /v1/organizations/{org}/projects/{project}/deployments with idempotency key and retry budget";
export const seqLong = defineSlide({
  id: "seq-long",
  steps: 2,
  Component: () => (
    <SlideFrame kind="architecture" title="A sequence with labels wider than their rows">
      <Sequence stepwise="reveal" actors={["a", "b", "c", "d", "e", "f"].map((id) => ({ id, label: id.toUpperCase() }))}
        messages={[{ from: "c", to: "d", label: LONG_LABEL }, { from: "d", to: "c", label: LONG_LABEL, dashed: true }]} />
    </SlideFrame>
  ),
});

export const seqReveal = defineSlide({
  id: "seq-reveal",
  steps: 2,
  Component: () => (
    <SlideFrame kind="architecture" title="A sequence that reveals one message per click">
      <Sequence stepwise="reveal" actors={[{ id: "a", label: "Client" }, { id: "b", label: "Server" }]}
        messages={[{ from: "a", to: "b", label: "Request" }, { from: "b", to: "a", label: "Response", dashed: true }]} />
    </SlideFrame>
  ),
});
`);
  const idx = join(dir, "src/slides/index.ts");
  writeFileSync(idx, readFileSync(idx, "utf8")
    .replace('import { defineDeck } from "../deck/types";', 'import { defineDeck } from "../deck/types";\nimport { longWord, magicA, magicB, magicC, statLarge, statSmall, seqLong, seqReveal, slideA, slideB, uncitedChart } from "./90-fixtures";')
    .replace("mediaFigure, trendChart,", "mediaFigure, trendChart, uncitedChart, slideA, slideB, seqReveal, longWord, magicA, magicB, magicC, seqLong, statSmall, statLarge,"));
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

test("sparse-layout errors on tall hollow cards that previously looked full", async () => {
  const r = await lintSlide(await slideNo("governance"), () => {
    const body = document.querySelector(".frame-body");
    body.innerHTML = "";
    const row = document.createElement("div");
    row.className = "grid-4";
    // Tall row that fills the body the way stretch-to-fill cards do, without spilling into the footer.
    Object.assign(row.style, { height: "640px", width: "100%", alignSelf: "stretch", minHeight: "0" });
    for (let i = 0; i < 4; i++) {
      const card = document.createElement("div");
      card.className = "card";
      Object.assign(card.style, { height: "100%", minHeight: "0", overflow: "visible" });
      card.innerHTML = `<div class="icon icon-md tone-accent"></div><div class="card-title">Title ${i}</div><div class="card-body">One short line of copy.</div>`;
      row.appendChild(card);
    }
    body.appendChild(row);
  });
  const hollow = ruleIssues(r, "sparse-layout").filter((i) => i.level === "error");
  assert.ok(hollow.length >= 1, JSON.stringify(r.issues));
  assert.match(hollow[0].msg, /hollow/i);
});

test("clipped errors when a lane label is cut off horizontally", async () => {
  const r = await lintSlide(await slideNo("layered-platform"), () => {
    const label = document.querySelector(".dg-layer-label");
    if (!label) throw new Error("expected a .dg-layer-label on layered-platform");
    label.textContent = "CONTROL AND ORCHESTRATION";
    label.className = "dg-layer-label";
    Object.assign(label.style, {
      overflow: "hidden",
      whiteSpace: "nowrap",
      maxWidth: "110px",
      width: "110px",
      display: "block",
    });
  });
  const found = ruleIssues(r, "clipped");
  assert.ok(found.some((i) => i.level === "error"), JSON.stringify(r.issues));
});

/** Run `measure` on a static slide and return its result. */
async function measureSlide(id, measure) {
  const n = await slideNo(id);
  const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H }, reducedMotion: "reduce" });
  try {
    await page.goto(`${url}?static&slide=${n}`);
    await lib.waitReady(page);
    return await page.evaluate(measure);
  } finally {
    await page.close();
  }
}

test("grid-snug peers share the tallest card's height without filling the body", async () => {
  const m = await measureSlide("governance", () => {
    const body = document.querySelector(".frame-body");
    const card = (copy) => `<div><div class="card"><div class="card-title">Title</div><div class="card-body">${copy}</div></div></div>`;
    const grid = `<div class="grid-3 grid-snug">${card("Short.")}${card("Longer copy that wraps. ".repeat(8))}${card("Short.")}</div>`;
    const heights = () => [...body.querySelectorAll(".card")].map((el) => el.getBoundingClientRect().height);
    body.innerHTML = grid;
    const direct = heights();
    body.innerHTML = `<div class="layout-stack">${grid}</div>`;
    return { direct, stacked: heights(), body: body.getBoundingClientRect().height };
  });
  for (const hs of [m.direct, m.stacked]) {
    assert.equal(hs.length, 3);
    assert.ok(Math.max(...hs) - Math.min(...hs) <= 1, JSON.stringify(m));
    assert.ok(Math.max(...hs) < m.body * 0.7, `snug cards were stretched: ${JSON.stringify(m)}`);
  }
});

test("layered diagram rails fit their labels and end level with the lanes", async () => {
  const m = await measureSlide("layered-platform", () => {
    const layered = document.querySelector(".dg-layered");
    layered.querySelectorAll(".dg-rail").forEach((el) => el.remove());
    // Three lanes leave spare height, which is where the rail used to overhang.
    [...layered.querySelectorAll(".dg-layer")].slice(3).forEach((el) => el.remove());
    const rail = document.createElement("div");
    rail.className = "dg-rail dg-rail-right dg-tone-accent-2";
    rail.innerHTML = '<div class="dg-rail-label">Guardrails</div><ul><li>Token AA</li></ul>';
    layered.querySelector(".dg-layers").after(rail);
    const label = rail.querySelector(".dg-rail-label");
    const box = (el) => el.getBoundingClientRect();
    return {
      labelOverflow: label.scrollWidth - label.clientWidth,
      railBottom: box(rail).bottom,
      laneBottom: box([...layered.querySelectorAll(".dg-layer")].at(-1)).bottom,
    };
  });
  assert.ok(m.labelOverflow <= 0, JSON.stringify(m));
  assert.ok(Math.abs(m.railBottom - m.laneBottom) <= 1, JSON.stringify(m));
});

test("layered cells put a badge left of the copy, on every cell of the example", async () => {
  const cells = await measureSlide("layered-platform", () => [...document.querySelectorAll(".dg-cell")].map((el) => {
    const icon = el.querySelector(".icon")?.getBoundingClientRect();
    const copy = el.querySelector(".dg-cell-copy")?.getBoundingClientRect();
    return icon && copy && {
      size: icon.width,
      labelPx: parseFloat(getComputedStyle(el.querySelector(".dg-cell-label")).fontSize),
      lines: Math.round(el.querySelector(".dg-cell-label").getBoundingClientRect().height / 30),
      gap: copy.left - icon.right,
      offCenter: Math.abs((icon.top + icon.bottom) / 2 - (copy.top + copy.bottom) / 2),
    };
  }));
  assert.equal(cells.length, 14);
  for (const c of cells) {
    assert.ok(c, "a cell has no icon or copy block");
    assert.ok(c.size === 56 && c.labelPx === 26 && c.lines === 1 && c.gap >= 8 && c.offCenter <= 1, JSON.stringify(c));
  }
});

test("layered cells stay compact when the stack is too narrow for the larger tier", async () => {
  const m = await measureSlide("layered-platform", () => {
    document.querySelector(".dg-layered").style.width = "1100px";
    const el = document.querySelector(".dg-cell");
    return { icon: el.querySelector(".icon").getBoundingClientRect().width, label: getComputedStyle(el.querySelector(".dg-cell-label")).fontSize };
  });
  assert.deepEqual(m, { icon: 48, label: "22px" });
});

test("C4 edges are visible, end on box edges, and keep labels off the boxes", async () => {
  const m = await measureSlide("c4-context", () => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const svg = document.querySelector(".dg-c4-edges");
    const o = svg.getBoundingClientRect();
    const nodes = [...document.querySelectorAll(".dg-c4-node")].map(box);
    // Distance from a point to the nearest box outline.
    const toEdge = (x, y) => Math.min(...nodes.map((n) => {
      const dx = Math.max(n.l - x, 0, x - n.r), dy = Math.max(n.t - y, 0, y - n.b);
      return dx || dy ? Math.hypot(dx, dy) : Math.min(x - n.l, n.r - x, y - n.t, n.b - y);
    }));
    const paths = [...svg.querySelectorAll(":scope > path")];
    return {
      widths: paths.map((p) => parseFloat(getComputedStyle(p).strokeWidth)),
      ends: paths.flatMap((p) => [p.getPointAtLength(0), p.getPointAtLength(p.getTotalLength())])
        .map((q) => toEdge(o.left + q.x, o.top + q.y)),
      overlaps: [...document.querySelectorAll(".dg-c4-edge-label")].filter((el) => {
        const r = box(el);
        return nodes.some((n) => Math.min(r.r, n.r) - Math.max(r.l, n.l) > 1 && Math.min(r.b, n.b) - Math.max(r.t, n.t) > 1);
      }).map((el) => el.textContent),
    };
  });
  assert.equal(m.widths.length, 4);
  for (const w of m.widths) assert.ok(w >= 2, JSON.stringify(m));
  for (const d of m.ends) assert.ok(d <= 2, JSON.stringify(m));
  assert.deepEqual(m.overlaps, []);
});

test("sequence returns stay dashed on the path and labels clear every line", async () => {
  const m = await measureSlide("chat-sequence", () => [...document.querySelectorAll(".dg-seq-line")].map((el) => ({
    dashed: getComputedStyle(el).backgroundImage.includes("repeating-linear-gradient"),
    gap: el.getBoundingClientRect().top - el.querySelector(".dg-seq-label").getBoundingClientRect().bottom,
  })));
  assert.deepEqual(m.map((x) => x.dashed), [false, false, false, true, true, true]);
  for (const x of m) assert.ok(x.gap >= 4, JSON.stringify(m));
});

test("Mermaid keeps authored label lines and draws edges at least 2px wide", async () => {
  const m = await measureSlide("architecture", () => ({
    nodeHeights: [...document.querySelectorAll(".mermaid-box g.node")].map((el) => el.getBoundingClientRect().height),
    widths: [...document.querySelectorAll(".mermaid-box .flowchart-link")].map((el) => parseFloat(getComputedStyle(el).strokeWidth)),
  }));
  assert.equal(m.nodeHeights.length, 5);
  assert.ok(Math.max(...m.nodeHeights) <= 150, `a label wrapped past two lines: ${JSON.stringify(m)}`);
  assert.equal(m.widths.length, 5);
  for (const w of m.widths) assert.ok(w >= 2, JSON.stringify(m));
});

test("footer is pinned to the slide margins below the body", async () => {
  const m = await measureSlide("governance", () => {
    const box = (sel) => document.querySelector(sel).getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(document.querySelector(".frame")).paddingRight);
    const stage = box(".stage"), footer = box(".frame-footer");
    return {
      pad,
      left: footer.left - stage.left,
      right: stage.right - box(".page-no").right,
      bottom: stage.bottom - footer.bottom,
      belowBody: footer.top - box(".frame-body").bottom,
    };
  });
  assert.ok(Math.abs(m.left - m.pad) <= 1, JSON.stringify(m));
  assert.ok(Math.abs(m.right - m.pad) <= 1, JSON.stringify(m));
  assert.ok(Math.abs(m.bottom - 32) <= 1, JSON.stringify(m));
  assert.ok(m.belowBody >= 0, JSON.stringify(m));
});

test("BarChart caps the space between bars and hangs them from the top", async () => {
  const m = await measureSlide("results", () => {
    const box = (el) => el.getBoundingClientRect();
    const bars = [...document.querySelectorAll(".chart-bar")].map(box);
    return {
      barH: bars[0].height,
      gaps: bars.slice(1).map((b, i) => b.top - bars[i].bottom),
      topPad: bars[0].top - box(document.querySelector(".chart")).top,
      citeGap: box(document.querySelector(".chart-cite")).top - bars.at(-1).bottom,
    };
  });
  for (const gap of m.gaps) assert.ok(gap <= m.barH, JSON.stringify(m));
  assert.ok(m.topPad <= 48, JSON.stringify(m));
  assert.ok(m.citeGap >= 0 && m.citeGap <= 48, JSON.stringify(m));
});

test("IconList rows keep a fixed gap and size to their copy", async () => {
  const m = await measureSlide("lessons", () => {
    const rows = [...document.querySelectorAll(".icon-list-item")].map((el) => el.getBoundingClientRect());
    return {
      heights: rows.map((r) => r.height),
      gaps: rows.slice(1).map((r, i) => r.top - rows[i].bottom),
      fontSize: parseFloat(getComputedStyle(document.querySelector(".icon-list-item")).fontSize),
    };
  });
  assert.equal(m.heights.length, 4);
  for (const h of m.heights) assert.ok(h <= 130, `row stretched: ${JSON.stringify(m)}`);
  for (const gap of m.gaps) assert.ok(Math.abs(gap - 24) <= 1, JSON.stringify(m));
  assert.equal(m.fontSize, 36);
});

test("stacked stats size to their content", async () => {
  const m = await measureSlide("results", () => {
    const stat = document.querySelector(".stat").outerHTML;
    document.querySelector(".frame-body").innerHTML = `<div class="layout-stack">${stat}${stat}</div>`;
    const [a, b] = [...document.querySelectorAll(".stat")].map((el) => el.getBoundingClientRect());
    const label = document.querySelector(".stat-label").getBoundingClientRect();
    return { slack: a.bottom - label.bottom, gap: b.top - a.bottom };
  });
  assert.ok(Math.abs(m.slack) <= 1, JSON.stringify(m));
  assert.ok(Math.abs(m.gap - 48) <= 1, JSON.stringify(m));
});

test("sparse-layout keeps chart-filled and title/closing slides clean", async () => {
  for (const id of ["trend-chart", "results", "title", "closing"]) {
    const found = ruleIssues(await lintSlide(await slideNo(id)), "sparse-layout");
    assert.deepEqual(found, [], `${id}: ${JSON.stringify(found)}`);
  }
  // Title/closing stay exempt even with a planted hollow card.
  for (const id of ["title", "closing"]) {
    const r = await lintSlide(await slideNo(id), () => {
      const host = document.querySelector(".frame-body") || document.querySelector(".frame");
      if (!host) return;
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = "<div class=\"card-title\">Only a title</div><div class=\"card-body\">Short.</div>";
      Object.assign(card.style, { height: "720px", width: "420px" });
      host.appendChild(card);
    });
    assert.deepEqual(ruleIssues(r, "sparse-layout"), [], `${id} exempt: ${JSON.stringify(r.issues)}`);
  }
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
      assert.ok(h >= 28 && h <= 84, `bar thickness ${h} should be capped (28–84px): ${JSON.stringify(metrics)}`);
    }
    assert.ok(metrics.chartH / metrics.bodyH >= 0.7, `chart should fill leftover body: ${JSON.stringify(metrics)}`);
    assert.ok(metrics.topGap < 48, `chart should hang from the title, not float: ${JSON.stringify(metrics)}`);
  } finally {
    await page.close();
  }
});

/* ---------- choreography: sampled frame by frame in present mode ---------- */

const SETTLE_MS = 1800;

/** Record `measure()` on every animation frame while `action` runs, for `ms`. */
async function sampleFrames(page, action, measure, ms = SETTLE_MS) {
  await page.evaluate((src) => {
    const measure = (0, eval)(`(${src})`);
    const rec = { samples: [], on: true };
    window.__REC__ = rec;
    const tick = () => { if (rec.on) { rec.samples.push(measure()); requestAnimationFrame(tick); } };
    tick();
  }, measure.toString());
  await action();
  await page.waitForTimeout(ms);
  return page.evaluate(() => { window.__REC__.on = false; return window.__REC__.samples; });
}

/** Open the deck on `from`, wait for it to settle, and hand the page to `fn`. */
async function onSlide(from, fn, options = {}) {
  const n = await slideNo(from);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...options });
  try {
    await page.goto(`${url}#/${n}`);
    await page.waitForSelector(`.viewport .stage[data-slide-id="${from}"]`);
    await page.waitForTimeout(300);
    return await fn(page);
  } finally {
    await page.close();
  }
}
const jumpTo = async (page, id) => {
  const n = await slideNo(id);
  return () => page.evaluate((h) => { location.hash = h; }, `#/${n}`);
};

const stageX = () => {
  const el = document.querySelector(".viewport .stage");
  return el && { id: el.dataset.slideId, x: new DOMMatrix(getComputedStyle(el).transform).m41 };
};
const xsOf = (samples, id) => samples.filter((s) => s?.id === id).map((s) => s.x);

test("slide transition mirrors when going back", async () => {
  const forward = await onSlide("slide-a", (page) => sampleFrames(page, () => page.keyboard.press("ArrowRight"), stageX));
  const back = await onSlide("slide-b", (page) => sampleFrames(page, () => page.keyboard.press("ArrowLeft"), stageX));
  const range = (xs) => ({ min: Math.min(...xs), max: Math.max(...xs), last: xs.at(-1) });
  const f = { a: range(xsOf(forward, "slide-a")), b: range(xsOf(forward, "slide-b")) };
  const r = { a: range(xsOf(back, "slide-a")), b: range(xsOf(back, "slide-b")) };
  const msg = JSON.stringify({ f, r });
  assert.ok(f.a.min < -5 && f.a.max <= 5, `forward exits left: ${msg}`);
  assert.ok(f.b.max > 5 && f.b.min >= -5 && f.b.last === 0, `forward enters from the right: ${msg}`);
  assert.ok(r.b.max > 5 && r.b.min >= -5, `back exits right: ${msg}`);
  assert.ok(r.a.min < -5 && r.a.max <= 5 && r.a.last === 0, `back enters from the left: ${msg}`);
});

test("a backward hash jump uses the backward direction", async () => {
  const xs = await onSlide("slide-b", async (page) =>
    xsOf(await sampleFrames(page, await jumpTo(page, "slide-a"), stageX), "slide-b"));
  assert.ok(Math.max(...xs) > 5, JSON.stringify(xs));
});

test("reversing mid-transition settles on the original slide", async () => {
  const m = await onSlide("slide-a", async (page) => {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(SETTLE_MS);
    return page.evaluate(() => [...document.querySelectorAll(".viewport .stage")].map((el) => ({
      id: el.dataset.slideId, x: new DOMMatrix(getComputedStyle(el).transform).m41, opacity: getComputedStyle(el).opacity,
    })));
  });
  assert.deepEqual(m, [{ id: "slide-a", x: 0, opacity: "1" }]);
});

/**
 * The title's Appear wrapper: slide id, clip-path, opacity, and the bottom clip inset in px.
 * `edge` is how far the mask's bottom edge sits below the title's resting box.
 */
const headline = () => {
  const stage = document.querySelector(".viewport .stage, .stage");
  const el = stage?.querySelector(".slide-title, .hero-title")?.parentElement;
  if (!el) return null;
  const cs = getComputedStyle(el);
  const sides = cs.clipPath.match(/^inset\((.*)\)$/)?.[1].match(/calc\([^)]*\)|\S+/g);
  const toPx = (v) => [...v.matchAll(/([+-] )?(-?[\d.]+(?:e[+-]?\d+)?)(px|%)/g)]
    .reduce((sum, [, sign, n, unit]) => sum + (sign === "- " ? -1 : 1) * n * (unit === "%" ? el.offsetHeight / 100 : 1), 0);
  const bottom = sides ? toPx(sides[2] ?? sides[0]) : null;
  const y = new DOMMatrix(cs.transform).m42;
  return { id: stage.dataset.slideId, clip: cs.clipPath, bottom, opacity: cs.opacity, edge: bottom === null ? null : y - bottom };
};

test("the headline rises from behind a mask that stays still", async () => {
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "slide-a"), headline));
  const seen = samples.filter((s) => s?.id === "slide-a");
  assert.ok(seen.some((s) => s.bottom > 0), JSON.stringify(seen.slice(0, 5)));
  assert.equal(seen.at(-1).bottom, -24, JSON.stringify(seen.at(-1)));
  const edges = seen.map((s) => s.edge);
  assert.ok(Math.max(...edges) - Math.min(...edges) <= 1, `mask edge moved: ${JSON.stringify(edges)}`);
});

test("the headline is not masked in static, print or reduced motion", async () => {
  const n = await slideNo("slide-a");
  for (const query of [`?static&slide=${n}`, "?print"]) {
    const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H } });
    try {
      await page.goto(`${url}${query}`);
      await lib.waitReady(page);
      const m = await page.evaluate(headline);
      assert.deepEqual([m.clip, m.opacity], ["none", "1"], query);
    } finally {
      await page.close();
    }
  }
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "slide-a"), headline), { reducedMotion: "reduce" });
  const seen = samples.filter((s) => s?.id === "slide-a").slice(1);
  assert.ok(seen.length > 5);
  for (const s of seen) assert.deepEqual([s.clip, s.opacity], ["none", "1"], JSON.stringify(seen.slice(0, 5)));
});

test("loading directly on a slide shows its headline", async () => {
  const m = await onSlide("slide-a", async (page) => {
    await page.waitForTimeout(1000);
    const box = await page.evaluate(() => {
      const t = document.querySelector(".viewport .slide-title").getBoundingClientRect();
      const s = document.querySelector(".viewport .stage").getBoundingClientRect();
      return t.height > 0 && t.top >= s.top && t.bottom <= s.bottom;
    });
    return { ...(await page.evaluate(headline)), inside: box };
  });
  assert.equal(m.opacity, "1");
  assert.ok(!(m.bottom > 0) && m.inside, JSON.stringify(m));
});

/** C4 edges and their draw masks. `drawn` is the visible share of each mask path, 0 to 1. */
const c4Edges = () => {
  const stage = document.querySelector(".viewport .stage, .print-page .stage[data-slide-id='c4-context'], .stage");
  const svg = stage?.querySelector(".dg-c4-edges");
  if (!svg) return null;
  return {
    id: stage.dataset.slideId,
    masks: [...svg.querySelectorAll("mask")].map((m) => {
      const p = m.querySelector("path");
      return {
        units: m.getAttribute("maskUnits"), w: Number(m.getAttribute("width")), h: Number(m.getAttribute("height")),
        d: p.getAttribute("d"), drawn: parseFloat(getComputedStyle(p).strokeDasharray),
      };
    }),
    edges: [...svg.querySelectorAll(":scope > path")].map((p) => ({
      d: p.getAttribute("d"), masked: p.hasAttribute("mask"), dash: p.getAttribute("stroke-dasharray"),
    })),
  };
};

test("C4 edges draw in through a mask", async () => {
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "c4-context"), c4Edges, 2200));
  const seen = samples.filter((s) => s?.id === "c4-context" && s.masks.length);
  assert.ok(seen.length > 0, "no edge masks were rendered");
  const last = seen.at(-1);
  assert.equal(last.masks.length, 4);
  for (const [i, m] of last.masks.entries()) {
    assert.ok(m.units === "userSpaceOnUse" && m.w > 0 && m.h > 0, JSON.stringify(m));
    assert.equal(m.d, last.edges[i].d);
    assert.ok(last.edges[i].masked, `edge ${i} is not masked`);
    const drawn = seen.map((s) => s.masks[i].drawn);
    assert.ok(drawn[0] < 0.05 && drawn.some((v) => v > 0.1 && v < 0.9) && drawn.at(-1) === 1, JSON.stringify(drawn));
  }
  assert.deepEqual(last.edges.map((e) => e.dash).filter(Boolean), ["9 6"]);
});

test("C4 edges are unmasked in static, print and reduced motion", async () => {
  const n = await slideNo("c4-context");
  const results = [];
  for (const query of [`?static&slide=${n}`, "?print"]) {
    const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H } });
    try {
      await page.goto(`${url}${query}`);
      await lib.waitReady(page);
      results.push(await page.evaluate(() => {
        const svg = document.querySelector(".dg-c4-edges");
        return { masks: svg.querySelectorAll("mask").length, masked: svg.querySelectorAll("[mask]").length, edges: svg.querySelectorAll(":scope > path").length };
      }));
    } finally {
      await page.close();
    }
  }
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "c4-context"), c4Edges), { reducedMotion: "reduce" });
  const reduced = samples.filter((s) => s?.id === "c4-context" && s.edges.length);
  assert.ok(reduced.length > 5);
  for (const s of reduced) results.push({ masks: s.masks.length, masked: s.edges.filter((e) => e.masked).length, edges: s.edges.length });
  for (const r of results) assert.deepEqual(r, { masks: 0, masked: 0, edges: 4 });
});

test("a path walk does not restart the edge draw", async () => {
  const { samples, opacities } = await onSlide("title", async (page) => {
    const jump = await jumpTo(page, "c4-context");
    const samples = await sampleFrames(page, async () => {
      await jump();
      await page.waitForSelector('.viewport .stage[data-slide-id="c4-context"] mask', { state: "attached", timeout: 5000 });
      await page.waitForTimeout(500);
      await page.keyboard.press("ArrowRight");
    }, c4Edges);
    return { samples, opacities: await page.evaluate(() => [...document.querySelectorAll(".dg-c4-edge-label.is-dim")].map((el) => getComputedStyle(el).opacity)) };
  });
  const seen = samples.filter((s) => s?.masks?.length);
  assert.ok(seen.length > 0, "no edge masks were rendered");
  for (let i = 0; i < 4; i++) {
    const drawn = seen.map((s) => s.masks[i].drawn);
    assert.ok(drawn.every((v, k) => k === 0 || v >= drawn[k - 1]) && drawn.at(-1) === 1, JSON.stringify(drawn));
  }
  assert.ok(opacities.length > 0 && opacities.every((o) => o === "0.65"), JSON.stringify(opacities));
});

test("loading directly on a C4 slide shows every edge", async () => {
  const m = await onSlide("c4-context", async (page) => {
    await page.waitForTimeout(1500);
    return page.evaluate(c4Edges);
  });
  assert.equal(m.edges.length, 4);
  assert.deepEqual(m.masks.map((x) => x.drawn), [1, 1, 1, 1]);
});

/** Sequence rows: clip insets in %, sender side, opacity and line width. */
const seqRows = () => {
  const stage = document.querySelector(".viewport .stage, .stage");
  if (!stage) return null;
  return {
    id: stage.dataset.slideId,
    rows: [...stage.querySelectorAll(".dg-seq-msg")].map((el) => {
      const cs = getComputedStyle(el);
      const v = cs.clipPath.match(/^inset\((.*)\)$/)?.[1].split(" ").map(parseFloat);
      const right = v && (v[1] ?? v[0]);
      return {
        clip: cs.clipPath, opacity: cs.opacity, right, left: v && (v[3] ?? right),
        reverse: Boolean(el.querySelector(".is-rev")), width: el.querySelector(".dg-seq-line").getBoundingClientRect().width,
      };
    }),
  };
};

test("sequence messages wipe from sender to receiver", async () => {
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "chat-sequence"), seqRows, 2200));
  const seen = samples.filter((s) => s?.id === "chat-sequence");
  const last = seen.at(-1);
  assert.equal(last.rows.length, 6);
  assert.ok(last.rows.some((r) => r.reverse) && last.rows.some((r) => !r.reverse));
  for (const [i, row] of last.rows.entries()) {
    const frames = seen.map((s) => s.rows[i]);
    const [closing, open] = row.reverse ? ["left", "right"] : ["right", "left"];
    assert.ok(frames.some((f) => f[closing] > 0 && f[closing] < 100), `row ${i} never wiped: ${row.clip}`);
    assert.ok(frames.every((f) => f[open] < 0), `row ${i} is clipped on the sender side`);
    assert.ok(row.left < 0 && row.right < 0, `row ${i} settled clipped: ${row.clip}`);
    assert.ok(frames.every((f) => Math.abs(f.width - row.width) < 0.5), `row ${i} was stretched`);
  }
});

test("sequence messages are unclipped in static, print and reduced motion", async () => {
  const n = await slideNo("chat-sequence");
  const check = (rows, where) => {
    assert.equal(rows.length, 6, where);
    for (const r of rows) assert.deepEqual([r.clip, r.opacity], ["none", "1"], where);
  };
  for (const query of [`?static&slide=${n}`, "?print"]) {
    const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H } });
    try {
      await page.goto(`${url}${query}`);
      await lib.waitReady(page);
      check(await page.evaluate(() => [...document.querySelectorAll("[data-slide-id='chat-sequence'] .dg-seq-msg")].map((el) => {
        const cs = getComputedStyle(el);
        return { clip: cs.clipPath, opacity: cs.opacity };
      })), query);
    } finally {
      await page.close();
    }
  }
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "chat-sequence"), seqRows), { reducedMotion: "reduce" });
  const seen = samples.filter((s) => s?.id === "chat-sequence").slice(1);
  assert.ok(seen.length > 5);
  for (const s of seen) check(s.rows, "reduced motion");
});

test("stepping back hides a revealed message", async () => {
  const rows = await onSlide("seq-reveal", async (page) => {
    for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft"]) { await page.keyboard.press(key); await page.waitForTimeout(1000); }
    return (await page.evaluate(seqRows)).rows;
  });
  assert.ok(rows[0].left < 0 && rows[0].right < 0, JSON.stringify(rows[0]));
  assert.ok(rows[1].left + rows[1].right >= 100, JSON.stringify(rows[1]));
});

/** Horizontal extent of `inner`'s text and of `outer`'s clip window, in stage px relative to `outer`. */
const clipVsText = ([outerSel, innerSel]) => [...document.querySelectorAll(`.viewport .stage ${innerSel}`)].map((inner) => {
  const outer = inner.closest(outerSel);
  const box = outer.getBoundingClientRect();
  const scale = box.width / outer.offsetWidth;
  const range = document.createRange();
  range.selectNodeContents(inner);
  const text = range.getBoundingClientRect();
  const v = getComputedStyle(outer).clipPath.match(/^inset\((.*)\)$/)?.[1].match(/calc\([^)]*\)|\S+/g) ?? ["-9999px"];
  const px = (x) => parseFloat(x) * (x.endsWith("%") ? outer.offsetWidth / 100 : 1);
  const right = px(v[1] ?? v[0]), left = px(v[3] ?? v[1] ?? v[0]);
  return {
    text: [(text.left - box.left) / scale, (text.right - box.left) / scale],
    clip: [left, outer.offsetWidth - right], width: outer.offsetWidth,
  };
});
const showsAllText = (m) => m.clip[0] <= m.text[0] && m.clip[1] >= m.text[1];

test("the headline keeps a long word that overflows its box", async () => {
  const [m] = await onSlide("title", async (page) => {
    await (await jumpTo(page, "long-word"))();
    await page.waitForSelector('.viewport .stage[data-slide-id="long-word"]');
    await page.waitForTimeout(SETTLE_MS);
    await page.evaluate(() => { document.querySelector(".viewport .hero-title").parentElement.dataset.clip = ""; });
    return page.evaluate(clipVsText, ["[data-clip]", ".hero-title"]);
  });
  assert.ok(m.text[1] > m.width + 24, `the fixture should overflow: ${JSON.stringify(m)}`);
  assert.ok(showsAllText(m), JSON.stringify(m));
});

test("sequence messages hide long labels until revealed, then show them whole", async () => {
  const measure = (page) => page.evaluate(clipVsText, [".dg-seq-msg", ".dg-seq-label"]);
  const { before, after } = await onSlide("title", async (page) => {
    await (await jumpTo(page, "seq-long"))();
    await page.waitForSelector('.viewport .stage[data-slide-id="seq-long"]');
    await page.waitForTimeout(1000);
    const before = await measure(page);
    for (let i = 0; i < 2; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(1000); }
    return { before, after: await measure(page) };
  });
  assert.equal(after.length, 2);
  for (const m of after) {
    assert.ok(m.text[1] - m.text[0] > m.width * 1.4, `the fixture should overflow: ${JSON.stringify(m)}`);
    assert.ok(showsAllText(m), `label cut off: ${JSON.stringify(m)}`);
  }
  for (const m of before) assert.ok(m.clip[1] <= m.clip[0], `label visible before its click: ${JSON.stringify(m)}`);
});

/* ---------- magic move ---------- */

test("Magic names are valid and distinct", async () => {
  const page = await present();
  const names = await page.evaluate(() => window.__MAGIC_NAMES__.map((n) => [n, CSS.supports("view-transition-name", n)]));
  await page.close();
  assert.equal(new Set(names.map(([n]) => n)).size, 5, JSON.stringify(names));
  for (const [n, ok] of names) assert.ok(ok && n.startsWith("magic-"), JSON.stringify(names));
});

test("Magic sets names only in present mode and only when shown", async () => {
  const lateName = () => getComputedStyle(document.querySelector('.viewport [data-magic="late"]')).viewTransitionName;
  const [hidden, shown] = await onSlide("magic-b", async (page) => {
    const before = await page.evaluate(lateName);
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => location.hash.endsWith("/1"));
    return [before, await page.evaluate(lateName)];
  });
  assert.deepEqual([hidden, shown], ["none", "magic-late"]);
  const n = await slideNo("magic-b");
  for (const query of [`?static&slide=${n}`, "?print"]) {
    const page = await browser.newPage({ viewport: { width: lib.W, height: lib.H } });
    try {
      await page.goto(`${url}${query}`);
      await lib.waitReady(page);
      const names = await page.evaluate(() => [...document.querySelectorAll("[data-magic], .slide-title, .hero-title")]
        .map((el) => getComputedStyle(el).viewTransitionName));
      assert.ok(names.length >= 4, query);
      assert.deepEqual([...new Set(names)], ["none"], query);
    } finally {
      await page.close();
    }
  }
});

test("magic-duplicate fails a slide that repeats an id", async () => {
  const n = await slideNo("magic-a");
  assert.deepEqual(ruleIssues(await lintSlide(n), "magic-duplicate"), []);
  const found = ruleIssues(await lintSlide(n, () => {
    const el = document.querySelector('[data-magic="kpi_num"]');
    el.after(el.cloneNode(true));
  }), "magic-duplicate");
  assert.equal(found.length, 1, JSON.stringify(found));
  assert.equal(found[0].level, "error");
  assert.match(found[0].msg, /kpi_num/);
});

/** Count view transitions from here on. */
const countMoves = (page) => page.evaluate(() => {
  const run = document.startViewTransition.bind(document);
  window.__MOVES__ = 0;
  document.startViewTransition = (f) => { window.__MOVES__++; return run(f); };
});
const deckState = (page) => page.evaluate(() => ({
  hash: location.hash, moves: window.__MOVES__,
  stages: [...document.querySelectorAll(".viewport .stage")].map((el) => `${el.dataset.slideId}@${getComputedStyle(el).opacity}`),
}));

test("a magic move glides the shared element both ways", async () => {
  const n = await slideNo("magic-a");
  await onSlide("magic-a", async (page) => {
    await countMoves(page);
    const widths = await sampleFrames(page, () => page.keyboard.press("ArrowRight"), () =>
      parseFloat(getComputedStyle(document.documentElement, `::view-transition-group(${window.__MAGIC_NAME__("kpi box")})`).width));
    assert.ok(widths.some((w) => w > 405 && w < 895), JSON.stringify(widths.slice(0, 30)));
    assert.deepEqual(await deckState(page), { hash: `#/${n + 1}`, moves: 1, stages: ["magic-b@1"] });
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(SETTLE_MS);
    assert.deepEqual(await deckState(page), { hash: `#/${n}`, moves: 2, stages: ["magic-a@1"] });
  });
});

test("rapid keys during magic moves all count", async () => {
  const n = await slideNo("magic-a");
  const after = (await slideList())[n + 1].id;
  await onSlide("magic-a", async (page) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await countMoves(page);
    for (const k of ["Right", "Left", "Right", "Left", "Right", "Right", "Right"]) {
      await page.keyboard.press(`Arrow${k}`);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(SETTLE_MS);
    const s = await deckState(page);
    assert.deepEqual([s.hash, s.stages, errors], [`#/${n + 2}`, [`${after}@1`], []], JSON.stringify(s));
    assert.ok(s.moves >= 5, JSON.stringify(s));
  });
});

test("clicks during a magic move still navigate", async () => {
  const n = await slideNo("magic-a");
  const clickMidMove = (notes) => onSlide("magic-a", async (page) => {
    await countMoves(page);
    if (notes) await page.keyboard.press("n");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.getAnimations().some((a) => a.effect?.pseudoElement));
    const box = notes ? await page.locator(".notes").boundingBox() : { x: 900, y: 300, width: 0, height: 0 };
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const midMove = await page.evaluate(() => document.getAnimations().some((a) => a.effect?.pseudoElement));
    await page.waitForTimeout(SETTLE_MS);
    assert.ok(midMove, "the click should land during the move");
    return (await deckState(page)).hash;
  });
  assert.equal(await clickMidMove(false), `#/${n + 1}/1`);
  assert.equal(await clickMidMove(true), `#/${n + 1}`, "a click on the notes panel must not advance the deck");
});

test("magic falls back to fade", async () => {
  const n = await slideNo("magic-b");
  const go = (from, action, options, prepare = countMoves) => onSlide(from, async (page) => {
    await prepare(page);
    await action(page);
    await page.waitForTimeout(SETTLE_MS);
    const s = await deckState(page);
    assert.deepEqual([s.hash, s.stages, s.moves ?? 0], [`#/${n}`, ["magic-b@1"], 0], JSON.stringify(s));
  }, options);
  const right = (page) => page.keyboard.press("ArrowRight");
  await go("magic-a", right, { reducedMotion: "reduce" });
  await go("magic-a", right, {}, (page) => page.evaluate(() =>
    Object.defineProperty(document, "startViewTransition", { value: undefined })));
  await go("long-word", async (page) => (await jumpTo(page, "magic-b"))());
  await go("magic-a", async (page) => {
    await page.keyboard.press("o");
    await page.locator(".overview-item").nth(n - 1).click();
  });
});

test("returning by fade plays the entrance again after a magic move", async () => {
  const samples = await onSlide("magic-a", async (page) => {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(1000);
    await (await jumpTo(page, "title"))();
    await page.waitForTimeout(1500);
    return sampleFrames(page, await jumpTo(page, "magic-b"), headline);
  });
  assert.ok(samples.some((s) => s?.id === "magic-b" && s.bottom > 0));
});

const entranceState = () => {
  const stage = document.querySelector(".viewport .stage");
  const css = (sel, prop) => [...stage.querySelectorAll(sel)].map((el) => getComputedStyle(el)[prop]);
  return {
    id: stage.dataset.slideId,
    stat: stage.querySelector(".stat-value")?.firstChild && stage.querySelector(".stat-value").textContent.match(/^[\d.]+/)?.[0],
    bars: [...stage.querySelectorAll(".chart-bar")].map((el) => Math.round(el.getBoundingClientRect().width)),
    title: getComputedStyle(stage.querySelector(".slide-title, .hero-title").parentElement).clipPath,
    edges: css(".dg-c4-edges mask path", "strokeDasharray"),
    labels: css(".dg-c4-stage > div:has(> .dg-c4-edge-label)", "opacity"),
    messages: css(".dg-seq-msg", "clipPath"),
    late: stage.querySelector("[data-late]") && getComputedStyle(stage.querySelector("[data-late]").parentElement).opacity,
  };
};

test("entrance motion is settled when a magic move captures the slide", async () => {
  const { captured, settled, clicked } = await onSlide("magic-b", async (page) => {
    await page.evaluate((src) => {
      const read = (0, eval)(`(${src})`);
      const run = document.startViewTransition.bind(document);
      document.startViewTransition = (f) => run(() => { f(); window.__CAPTURED__ = read(); });
    }, entranceState.toString());
    await (await jumpTo(page, "magic-c"))();
    await page.waitForTimeout(SETTLE_MS);
    const settled = await page.evaluate(entranceState);
    const captured = await page.evaluate(() => window.__CAPTURED__);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(1000);
    return { captured, settled, clicked: await page.evaluate(entranceState) };
  });
  assert.deepEqual(captured, settled);
  assert.equal(captured.id, "magic-c");
  assert.equal(captured.stat, "98");
  assert.deepEqual([captured.bars.length, captured.edges.length, captured.labels.length, captured.messages.length], [2, 1, 1, 1]);
  assert.deepEqual([captured.late, clicked.late], ["0", "1"]);
});

test("a normal arrival still animates Stat and BarChart", async () => {
  const samples = await onSlide("title", async (page) => sampleFrames(page, await jumpTo(page, "magic-c"), entranceState));
  const seen = samples.filter((s) => s?.id === "magic-c");
  const last = seen.at(-1);
  assert.equal(last.stat, "98");
  assert.ok(seen.some((s) => Number(s.stat) < 98), "the Stat did not count up");
  assert.ok(seen.some((s) => s.bars[0] !== last.bars[0]), "the bars did not grow");
});

test("a Stat number keeps its shape during a magic move", async () => {
  await onSlide("stat-small", async (page) => {
    const number = () => {
      const el = document.querySelector('.viewport [data-magic="acc"]');
      return el && { w: el.offsetWidth, h: el.offsetHeight, text: el.textContent };
    };
    await page.waitForFunction(() => document.querySelector('.viewport [data-magic="acc"]')?.textContent === "98%"); // count-up done
    const from = await page.evaluate(number);
    const samples = await sampleFrames(page, () => page.keyboard.press("ArrowRight"), () => {
      const cs = getComputedStyle(document.documentElement, `::view-transition-group(${window.__MAGIC_NAME__("acc")})`);
      return { w: parseFloat(cs.width), h: parseFloat(cs.height) };
    });
    const to = await page.evaluate(number);
    const parentPaint = await page.evaluate(() => getComputedStyle(document.querySelector(".viewport .stat-value")).backgroundImage);
    assert.equal(parentPaint, "none", "the number would be painted twice");
    assert.deepEqual([from?.text, to?.text], ["98%", "98%"], "only the number should be named");
    assert.ok(to.w > from.w * 1.3, JSON.stringify({ from, to }));
    const ratio = to.w / to.h;
    const moving = samples.filter((s) => s.w > from.w + 2 && s.w < to.w - 2);
    assert.ok(moving.length > 0, "the number never moved");
    for (const s of [from, ...moving]) assert.ok(Math.abs(s.w / s.h - ratio) / ratio < 0.05, JSON.stringify({ from, to, s }));
  });
});
