// Runs inside the browser on one static slide. Returns a list of issues.
// Rules: frame, title-sentence, source-missing, cite-unknown, leftover, emoji-icon,
//        img-alt, img-broken, off-stage, footer-overlap, clipped, box-overlap, safe-margin,
//        uneven-gaps, sparse-layout, absolute-spam, tiny-text, contrast, hero-effects, magic-duplicate, chart-type,
//        chart-legibility, chart-baseline, chart-dual-axis.
(() => {
  const issues = [];
  const add = (level, rule, msg, el) =>
    issues.push({ level, rule, msg, text: el ? (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 90) : undefined });
  const stage = document.querySelector(".stage");
  const sr = stage.getBoundingClientRect();
  const frame = stage.querySelector("[data-title]");

  /* ---- structure + title ---- */
  if (!frame) add("error", "frame", "Slide does not use <SlideFrame> (no data-title).");
  const kind = frame?.dataset.kind ?? "";
  const title = frame?.dataset.title ?? "";
  if (frame && kind !== "section") {
    const words = title.trim().split(/\s+/).filter(Boolean).length;
    if (words < 5) add("error", "title-sentence", `Title "${title}" is not a full-sentence takeaway (${words} words).`);
    if (!/[.!?]$/.test(title.trim())) add("warn", "title-sentence", `Title "${title}" should read as a sentence (end with a period).`);
    if (title.length > 110) add("warn", "title-length", `Title is ${title.length} chars; aim for <= 110 so it fits two lines.`);
  }

  /* ---- sources ---- */
  stage.querySelectorAll("[data-uncited]").forEach((el) =>
    add("error", "source-missing", "A Stat/BarChart/EChart/Quote/Figure has no `cite` (or `illustrative`).", el.parentElement));
  stage.querySelectorAll("[data-cite-missing]").forEach((el) =>
    add("error", "cite-unknown", `<Cite id="${el.dataset.cite}"> is not in this slide's sources.`, el.parentElement));

  /* ---- media / images ---- */
  stage.querySelectorAll("img").forEach((el) => {
    if (!el.hasAttribute("alt")) add("error", "img-alt", "Image is missing an alt attribute. Use <Figure alt=\"...\">.", el);
    else if (!(el.getAttribute("alt") || "").trim() && el.getAttribute("data-decorative") !== "true")
      add("error", "img-alt", "Image alt is empty. Describe the image, or mark it data-decorative=\"true\".", el);
    if (el.complete && el.naturalWidth === 0)
      add("error", "img-broken", `Image failed to load: ${el.getAttribute("src") || "(no src)"}.`, el);
  });

  /* ---- leftovers ---- */
  const text = stage.innerText;
  const leftover = text.match(/lorem|ipsum|\bTODO\b|\bTBD\b|\bFIXME\b|\bXXX\b|placeholder|click to (add|edit)|your (title|text|logo) here|\{\{|\}\}|\[object Object\]/i) || text.match(/\bundefined\b|\bNaN\b/);
  if (leftover) add("error", "leftover", `Template leftover / broken value: "${leftover[0]}".`);
  const emoji = [...text.matchAll(/\p{Extended_Pictographic}/gu)].map((m) => m[0]).filter((c) => !"©®™".includes(c));
  if (emoji.length) add("error", "emoji-icon", `Emoji found (${emoji.join(" ")}). Use <Icon icon={...}> from lucide-react instead.`);

  /* ---- geometry ---- */
  const isBg = (el) => !!el.closest(".bg, .title-backdrop, .title-scrim");
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    let o = 1, n = el;
    while (n && n !== stage) { o *= parseFloat(getComputedStyle(n).opacity || "1"); n = n.parentElement; }
    return o > 0.05;
  };
  const footer = stage.querySelector(".frame-footer");
  const fr = footer?.getBoundingClientRect();
  const body = stage.querySelector(".frame-body");
  for (const el of stage.querySelectorAll("*")) {
    if (isBg(el) || el.closest("svg") && el.tagName !== "svg") continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || !visible(el)) continue;
    if (r.left < sr.left - 1 || r.top < sr.top - 1 || r.right > sr.right + 1 || r.bottom > sr.bottom + 1) {
      add("error", "off-stage", `<${el.tagName.toLowerCase()} class="${el.className?.baseVal ?? el.className}"> extends outside the 1920x1080 stage.`, el);
      continue;
    }
    if (fr && body?.contains(el) && el.children.length === 0 && r.bottom > fr.top - 4 && (el.textContent || "").trim())
      add("error", "footer-overlap", "Content runs into the sources/footer band.", el);
    const cs = getComputedStyle(el);
    const hasText = !!(el.textContent || "").trim() && !el.closest(".overview");
    if (!hasText) continue;
    if (el.classList.contains("stage") || el.classList.contains("frame") || el.classList.contains("print-page")) continue;
    const clips = (v) => ["hidden", "clip"].includes(v);
    const ox = cs.overflowX || cs.overflow;
    const oy = cs.overflowY || cs.overflow;
    // Vertical or horizontal clip inside overflow:hidden/clip boxes (incl. narrow lane labels).
    if (clips(oy) && el.scrollHeight > el.clientHeight + 2)
      add("error", "clipped", "Text is clipped by an overflow:hidden container.", el);
    else if (clips(ox) && el.scrollWidth > el.clientWidth + 2)
      add("error", "clipped", "Text is clipped horizontally by an overflow:hidden container.", el);
    // Lane / rail labels that do not fit their column (clip or spill).
    else if (el.matches?.(".dg-layer-label, .dg-rail-label, .dg-rail li, .dg-cell-label")
        && el.scrollWidth > el.clientWidth + 2)
      add("error", "clipped", "Label text overflows its lane/rail. Shorten the label or widen the column.", el);
  }

  /* ---- layout feel: uneven gutters + absolute spam in the body ---- */
  const layoutRoots = stage.querySelectorAll(
    ".grid-2, .grid-3, .grid-4, .row, .layout-kpi, .layout-compare, .layout-hero, .layout-hero-flip, .layout-stack"
  );
  for (const root of layoutRoots) {
    const kids = [...root.children].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && visible(el) && !isBg(el);
    });
    if (kids.length < 2) continue;
    const cs = getComputedStyle(root);
    const horizontal = cs.display.includes("flex")
      ? (cs.flexDirection || "row").startsWith("row")
      : true;
    const gaps = [];
    for (let i = 0; i < kids.length - 1; i++) {
      const a = kids[i].getBoundingClientRect();
      const b = kids[i + 1].getBoundingClientRect();
      if (horizontal) {
        if (Math.abs(a.top - b.top) > 8) continue;
        gaps.push(b.left - a.right);
      } else {
        if (Math.abs(a.left - b.left) > 8) continue;
        gaps.push(b.top - a.bottom);
      }
    }
    if (gaps.length >= 2) {
      const lo = Math.min(...gaps), hi = Math.max(...gaps);
      if (hi - lo > 16) {
        add("warn", "uneven-gaps",
          `Sibling gutters in .${[...root.classList].join(".")} differ by ${(hi - lo).toFixed(0)}px (min ${lo.toFixed(0)}, max ${hi.toFixed(0)}). Prefer gap + equal flex/grid tracks.`,
          root);
      }
    }
    const cards = kids.filter((el) => el.classList?.contains("card"));
    if (cards.length >= 2) {
      const hs = cards.map((el) => el.getBoundingClientRect().height);
      const lo = Math.min(...hs), hi = Math.max(...hs);
      if (hi - lo > 24) {
        add("warn", "uneven-gaps",
          `Card heights in a row differ by ${(hi - lo).toFixed(0)}px. Use align-items: stretch (layout-compare / grid-*) so peers match.`,
          cards[0]);
      }
    }
  }
  let absCount = 0;
  for (const el of stage.querySelectorAll(".frame-body *")) {
    if (isBg(el) || el.closest("svg")) continue;
    if (getComputedStyle(el).position === "absolute") {
      if (el.closest(".timeline, .dg-c4, .dg-seq, .dg-layered, .dg-flow, .deck-figure, .mermaid-box, .code-window, [data-figure]")) continue;
      absCount++;
    }
  }
  if (absCount > 5) {
    add("error", "absolute-spam",
      `${absCount} position:absolute nodes in the frame body. Prefer Grid/Flex layouts (see layout-guide.md).`);
  } else if (absCount > 2) {
    add("warn", "absolute-spam",
      `${absCount} position:absolute nodes in the frame body. Prefer Grid/Flex layouts (see layout-guide.md).`);
  }

  /* ---- box overlap + safe margins ---- */
  const unitSel = [
    ".card", ".stat", ".deck-figure", ".pill", ".quote", ".mermaid-box", ".code-window",
    ".timeline-item", ".icon-list > *", ".echart", ".chart", "table.compare", ".dg-layered", ".dg-c4", ".dg-seq", ".dg-flow",
    ".layout-bento > *", ".layout-bento-4 > *", ".layout-compare > *", ".layout-kpi > *",
  ].join(", ");
  const units = [];
  for (const el of stage.querySelectorAll(unitSel)) {
    if (isBg(el) || !visible(el)) continue;
    if (el.closest(".frame-footer")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    // Prefer outermost unit: skip if an ancestor is already queued as a unit
    if (units.some((u) => u.el.contains(el))) continue;
    // Drop any previously queued descendants of this el
    for (let i = units.length - 1; i >= 0; i--) {
      if (el.contains(units[i].el)) units.splice(i, 1);
    }
    units.push({ el, r });
  }
  const area = (r) => Math.max(0, r.width) * Math.max(0, r.height);
  const intersect = (a, b) => {
    const left = Math.max(a.left, b.left), right = Math.min(a.right, b.right);
    const top = Math.max(a.top, b.top), bottom = Math.min(a.bottom, b.bottom);
    if (right - left <= 1 || bottom - top <= 1) return 0;
    return (right - left) * (bottom - top);
  };
  const overlapSeen = new Set();
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i], b = units[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const ov = intersect(a.r, b.r);
      if (ov < 64) continue; // ignore 1px hairline touches
      const smaller = Math.min(area(a.r), area(b.r)) || 1;
      if (ov / smaller < 0.08) continue; // ignore tiny corner clips
      const key = [a.el.className, b.el.className].map(String).sort().join("|");
      if (overlapSeen.has(key)) continue;
      overlapSeen.add(key);
      add("error", "box-overlap",
        `Content boxes overlap by ~${Math.round(ov)}px². Use Grid/Flex gap or a named .layout-* — do not stack with absolute offsets.`,
        a.el);
    }
  }

  // Safe stage margins: body/header leaf content must stay inside SlideFrame padding band.
  const safe = { left: 96, right: 96, top: 56, bottom: 48 };
  const safeBox = {
    left: sr.left + safe.left, right: sr.right - safe.right,
    top: sr.top + safe.top, bottom: sr.bottom - safe.bottom,
  };
  const marginRoots = [stage.querySelector(".frame-header"), stage.querySelector(".frame-body")].filter(Boolean);
  for (const root of marginRoots) {
    for (const el of root.querySelectorAll("*")) {
      if (isBg(el) || el.closest("svg") && el.tagName !== "svg") continue;
      if (el.children.length > 0) continue; // leaf only
      if (!(el.textContent || "").trim() && el.tagName !== "IMG" && !el.classList?.contains("icon")) continue;
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.left < safeBox.left - 2 || r.right > safeBox.right + 2 ||
          r.top < safeBox.top - 2 || r.bottom > safeBox.bottom + 2) {
        add("error", "safe-margin",
          `Content sits outside the safe padding band (~120×72). Keep copy inside SlideFrame padding.`,
          el);
      }
    }
  }


  /* ---- sparse / underfilled body + hollow stretched cards (content slides only) ---- */
  const sparseExempt = new Set(["title", "closing", "section", "quote"]);
  const sparseSlide = frame && body && !sparseExempt.has(kind)
      && !frame.classList.contains("frame-center")
      && !frame.classList.contains("frame-title-hero");
  if (sparseSlide) {
    const br = body.getBoundingClientRect();
    const bodyArea = Math.max(1, br.width * br.height);
    const boxes = [];
    const pushBox = (el) => {
      if (isBg(el) || !visible(el) || el.closest(".frame-footer")) return;
      if (!body.contains(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      const clipped = {
        left: Math.max(r.left, br.left), right: Math.min(r.right, br.right),
        top: Math.max(r.top, br.top), bottom: Math.min(r.bottom, br.bottom),
      };
      if (clipped.right - clipped.left < 8 || clipped.bottom - clipped.top < 8) return;
      boxes.push(clipped);
    };
    for (const u of units) pushBox(u.el);
    for (const el of body.querySelectorAll(".chart, [data-figure='chart'], .timeline, .code-window, .mermaid-box, .icon-list")) {
      pushBox(el);
    }
    const unionArea = (rects) => {
      if (!rects.length) return 0;
      const xs = [...new Set(rects.flatMap((r) => [r.left, r.right]))].sort((a, b) => a - b);
      let area = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        const x1 = xs[i], x2 = xs[i + 1], dx = x2 - x1;
        if (dx <= 0) continue;
        const segs = rects.filter((r) => r.left <= x1 + 0.01 && r.right >= x2 - 0.01)
          .map((r) => [r.top, r.bottom]).sort((a, b) => a[0] - b[0]);
        let start = 0, end = -Infinity;
        for (const [top, bot] of segs) {
          if (top > end) {
            if (end > start) area += dx * (end - start);
            start = top; end = bot;
          } else end = Math.max(end, bot);
        }
        if (end > start) area += dx * (end - start);
      }
      return area;
    };
    const fill = unionArea(boxes) / bodyArea;
    const contentTop = boxes.length ? Math.min(...boxes.map((b) => b.top)) : br.bottom;
    const contentBottom = boxes.length ? Math.max(...boxes.map((b) => b.bottom)) : br.top;
    const topBand = contentTop - br.top;
    const botBand = br.bottom - contentBottom;
    const bandLimit = br.height * 0.22;
    // Body-level: catch floating / nearly-empty bodies. A snug short-copy row that hangs
    // from the title may leave room below — that is OK. Stretching short copy into tall
    // empty card chrome is handled by the hollow-card check below (error).
    const floating = topBand > bandLimit && botBand > bandLimit;
    const gapFromTitle = topBand > bandLimit;
    const nearlyEmpty = fill < 0.22 || boxes.length === 0;
    if (nearlyEmpty || floating || gapFromTitle) {
      const why = gapFromTitle && !nearlyEmpty
        ? `leaves a ${Math.round(topBand)}px empty band under the title`
        : floating
          ? `is vertically centered with empty bands (${Math.round(topBand)}px / ${Math.round(botBand)}px)`
          : `fills only ${Math.round(fill * 100)}% of .frame-body`;
      add("warn", "sparse-layout",
        `Body content ${why}. Hang content from the title; stretch charts and dense cards, or use a compact row for short copy (see layout-guide.md).`,
        body);
    }

    // Hollow stretched cards/columns: outer box fills the body, ink only in the top portion.
    const hollowSkip = ".chart, [data-figure], .echart, .code-window, .mermaid-box, .timeline, .dg-seq, .dg-c4";
    for (const el of body.querySelectorAll(".card, .dg-flow-card, .dg-cell")) {
      if (isBg(el) || !visible(el)) continue;
      if (el.closest(hollowSkip) || el.querySelector(hollowSkip)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 260) continue;
      const ink = [];
      for (const child of el.querySelectorAll("*")) {
        if (!visible(child) || isBg(child)) continue;
        if (child.closest("svg") && child.tagName !== "svg") continue;
        const cr = child.getBoundingClientRect();
        if (cr.width < 2 || cr.height < 2) continue;
        const leafText = (child.textContent || "").trim() && child.children.length === 0;
        const media = child.tagName === "IMG" || child.tagName === "SVG" || child.classList?.contains("icon");
        const slot = child.classList?.contains("card-title") || child.classList?.contains("card-body")
          || child.classList?.contains("dg-cell-label") || child.classList?.contains("dg-cell-sub")
          || child.classList?.contains("dg-flow-title") || child.classList?.contains("dg-flow-body")
          || child.classList?.contains("dg-flow-num");
        if (!leafText && !media && !slot) continue;
        ink.push(cr);
      }
      if (!ink.length) {
        add("error", "sparse-layout",
          "Stretched card/column is empty. Size short-copy cards to their content or use a compact row (see layout-guide.md).",
          el);
        continue;
      }
      const inkTop = Math.min(...ink.map((x) => x.top));
      const inkBottom = Math.max(...ink.map((x) => x.bottom));
      const inkSpan = Math.max(0, inkBottom - inkTop);
      const emptyBand = r.bottom - inkBottom;
      const fillRatio = inkSpan / Math.max(1, r.height);
      if (fillRatio < 0.50 && emptyBand > r.height * 0.40) {
        add("error", "sparse-layout",
          `Stretched card/column is hollow — content fills ~${Math.round(fillRatio * 100)}% with a ${Math.round(emptyBand)}px empty band below. Size short-copy cards to their content or use .grid-snug; stretch only charts and dense content (see layout-guide.md).`,
          el);
      }
    }
  }

  /* ---- text: size + contrast ---- */
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bot) => ({
    r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a),
    b: top.b * top.a + bot.b * (1 - top.a), a: 1,
  });
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => {
    const chain = [];
    for (let n = el; n; n = n.parentElement) chain.push(n);
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const n of chain.reverse()) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) bg = over(c, bg);
    }
    return bg;
  };
  /* Light title-hero scrim is a sibling gradient (not background-color); treat copy as on white. */
  const scrimLight = frame?.dataset.scrim === "light";
  const underLightScrim = (el) =>
    scrimLight && !!el.closest(".frame-header, .frame-body, .title-hero-label");
  const seen = new Set();
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (!el || isBg(el) || el.closest("svg") || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const px = parseFloat(cs.fontSize);
    if (px < 18) add("error", "tiny-text", `Text is ${px}px; minimum on the 1920 stage is 18px.`, el);
    const fg = parse(cs.color);
    if (!fg || fg.a === 0) continue; // gradient-clipped text: verified visually + via tokens
    const bg = underLightScrim(el) ? { r: 255, g: 255, b: 255, a: 1 } : bgOf(el);
    const cr = ratio(over(fg, bg), bg);
    const large = px >= 24 || (px >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
    const need = large ? 3 : 4.5;
    const key = `${cs.color}|${JSON.stringify(bg)}|${need}`;
    if (cr < need && !seen.has(key)) {
      seen.add(key);
      add("error", "contrast", `Contrast ${cr.toFixed(2)}:1 < ${need}:1 (${cs.color} on rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}), ${px}px).`, el);
    }
  }
  /* ---- diagram/chart text: SVG is scaled, so measure the rendered size ---- */
  let minSvg = Infinity, minEl = null;
  for (const el of stage.querySelectorAll("svg text, svg .nodeLabel, svg .edgeLabel span, svg foreignObject p")) {
    if (!(el.textContent || "").trim() || isBg(el) || !visible(el)) continue;
    const lines = Math.max(1, el.querySelectorAll("br").length + 1);
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue;
    const px = r.height / lines / 1.2;
    if (px < minSvg) { minSvg = px; minEl = el; }
  }
  if (minSvg < 18) add("error", "tiny-text", `Diagram/chart text renders at ~${minSvg.toFixed(0)}px (< 18px). Use fewer nodes, a larger height, or a wider column.`, minEl);

  /* ---- hero effects: at most one per slide. A Stat group counts once; slide transitions don't count. ---- */
  const heroes = [
    stage.querySelector('[data-figure="stat"]') && "count-up Stat",
    stage.querySelector(".bg-aurora, .bg-spotlight") && "glow background",
    [...stage.querySelectorAll(".text-gradient")].some((el) => !el.closest(".stat")) && "gradient text",
  ].filter(Boolean);
  if (heroes.length > 1)
    add("warn", "hero-effects", `${heroes.length} hero effects compete (${heroes.join(", ")}). Keep the one on the focal point.`);

  /* ---- magic move: the browser skips the whole move when two elements share a name ---- */
  const magicIds = [...stage.querySelectorAll("[data-magic]")].map((el) => el.dataset.magic);
  new Set(magicIds.filter((id, i) => magicIds.indexOf(id) !== i)).forEach((id) =>
    add("error", "magic-duplicate", `Magic id "${id}" is used more than once on this slide; ids must be unique per slide.`));

  /* ---- charts (EChart): cheap checks from references/chart-guide.md ---- */
  stage.querySelectorAll('[data-figure="echart"]').forEach((el) => {
    const d = el.dataset;
    const types = (d.chartTypes || "").split(",").filter(Boolean);
    const series = Number(d.chartSeries || 0), points = Number(d.chartPoints || 0);
    const odd = types.filter((t) => t === "pie" || /3D$/.test(t) || t === "radar" || t === "gauge");
    if (odd.length) add("warn", "chart-type", `Chart type ${odd.join(", ")} is off the chart guide. Use a stacked bar for part-to-whole and flat 2D charts.`, el);
    if (series > 5) add("warn", "chart-legibility", `${series} series on one chart; keep it to 5 or fewer (one highlighted, the rest muted context).`, el);
    if (d.chartHighlight === "none") add("warn", "chart-legibility", `${series} series and no \`highlight\`. Name the series the title talks about.`, el);
    if (d.chartHighlight === "unknown") add("warn", "chart-legibility", "`highlight` names no series in the chart.", el);
    if (types.includes("bar") && points > 12) add("warn", "chart-legibility", `${points} bars per series; keep bar charts to 12 or fewer categories (aggregate, or use a line).`, el);
    if (d.chartBarBaseline === "nonzero") add("warn", "chart-baseline", "A bar chart's value axis does not start at zero; bar length must encode the value.", el);
    if (d.chartDualAxis) add("warn", "chart-dual-axis", "Two value axes on one chart. Split into two charts unless the notes justify the dual axis.", el);
  });

  const errs = window.__DECK_ERRORS__ || [];
  errs.forEach((e) => add("error", "render", e));
  return { title, kind, issues };
})()
