# pi-slides-skill

[![CI](https://github.com/jasonli0226/pi-slides-skill/actions/workflows/test.yml/badge.svg)](https://github.com/jasonli0226/pi-slides-skill/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/v/pi-slides-skill)](https://www.npmjs.com/package/pi-slides-skill)
![Node 20+](https://img.shields.io/badge/node-%3E%3D20-brightgreen)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An [Agent Skills](https://agentskills.io) bundle for Claude Code, Codex, Cursor, [jas](https://github.com/jasonli0226/jas-agent), [pi](https://github.com/badlogic/pi-mono), and other coding agents that builds **research-backed, animated React web slide decks** as a PowerPoint alternative.

Decks run on a 1920×1080 React 19 + Vite + Motion stage, enforce citations, contrast, and layout rules through automated Playwright checks, and export cleanly to PDF and PNG.

<table>
  <tr>
    <td align="center">
      <img src="examples/demo-dark-theme.gif" alt="Official example deck in the midnight dark theme" />
      <br />
      <sub><strong>midnight</strong> (dark) — includes stepwise path walks on layered, C4, and sequence slides</sub>
    </td>
    <td align="center">
      <img src="examples/demo-light-theme.gif" alt="Official example deck in the paper light theme" />
      <br />
      <sub><strong>paper</strong> (light) — same deck with swapped theme tokens (<a href="examples/example-deck.pdf">PDF</a>)</sub>
    </td>
  </tr>
</table>

<details>
<summary><strong>Contact sheet &amp; slide highlights</strong> (click to expand)</summary>

<br />

![Contact sheet of the official example deck](examples/screenshots/contact-sheet.png)

<table>
  <tr>
    <td align="center">
      <img src="examples/screenshots/slide-06-layered-platform.png" alt="Layered architecture slide" />
      <sub>Layered architecture + path walk</sub>
    </td>
    <td align="center">
      <img src="examples/screenshots/slide-07-c4-context.png" alt="C4 container diagram slide" />
      <sub>C4 container diagram</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="examples/screenshots/slide-08-chat-sequence.png" alt="Sequence diagram slide" />
      <sub>Sequence diagram</sub>
    </td>
    <td align="center">
      <img src="examples/screenshots/slide-11-results.png" alt="Results KPI and bar chart slide" />
      <sub>Results: count-up stat + BarChart</sub>
    </td>
  </tr>
</table>

</details>

---

## Quick Start

Install all three companion skills (`web-slides`, `style-library`, `slide-reviewer`).

**Requirements:** Node.js 20+, npm, and Chromium for Playwright (`npx playwright install chromium`, or set `CHROME_PATH`).

### Any agent (Claude Code, Codex, Cursor, pi, …)

Using the [`skills`](https://github.com/vercel-labs/skills) CLI:

```bash
# choose skills and agents interactively
npx skills add jasonli0226/pi-slides-skill

# install all three globally for specific agents
npx skills add jasonli0226/pi-slides-skill -g -s '*' -a claude-code -a codex
```

Omit `-g` to install into the current project only. Update later with `npx skills update`.

### jas

```bash
jas skill install https://github.com/jasonli0226/pi-slides-skill
```

Add `--profile NAME` to install into a specific [jas](https://github.com/jasonli0226/jas-agent) profile.

### pi

This repo is also a pi package (`"pi": { "skills": ["./skills"] }`):

```bash
pi install npm:pi-slides-skill                          # from npm
pi install git:github.com/jasonli0226/pi-slides-skill   # from GitHub
```

Add `-l` to write to `.pi/settings.json` instead of `~/.pi/agent/settings.json`. After editing a skill, run `/reload`.

### Manual

Clone this repo and copy or symlink the three folders under `skills/` into your agent's skills directory side by side (for example `~/.claude/skills/`, `~/.pi/agent/skills/`, or `~/.agents/skills/`).

### Try it

Ask your agent for a deck directly, or invoke the skill by name (`/web-slides` in Claude Code, `/skill:web-slides` in pi):

```text
Make a 5-slide executive pitch on our Q3 latency cut using the navy-pitch theme and export a PDF.
```

```text
Build a 10-minute architecture walkthrough of this repository with source-backed layered and sequence diagrams.
```

```text
Import the visual style from https://example.com, build a 7-slide product deck, and save the theme to my style library.
```

---

## Included Skills

| Skill | Role | When to use |
| --- | --- | --- |
| [`web-slides`](skills/web-slides/SKILL.md) | Deck builder & verifier | Create a new deck from brief/research, review screenshots, and export PDF/PNG. |
| [`style-library`](skills/style-library/SKILL.md) | Reusable style packs | Save, list, apply, or update named theme + React/CSS component packs across decks. |
| [`slide-reviewer`](skills/slide-reviewer/SKILL.md) | Visual critique phase | Inspect screenshots after `npm run review` and write `review/critique.md` (critique only — no auto-rewrites unless asked). |

---

## How It Works

```text
brief → research → editable YAML spec (approval) → React build → Playwright lint → visual critique → PDF / PNG
```

- **Spec-first workflow with approval gate:** Drafts `content/deck.spec.yaml` (slide types, layouts, chart data, speaker notes) for approval before authoring slides. Regenerating stubs via `npm run spec` never overwrites `status: locked` slides.
- **Fast path for short decks:** Decks of 5 slides or fewer use a streamlined flow — one approval, one review pass, optional critique.

### Deck standards enforced by code

Rather than relying on prompt instructions alone, `npm run review` renders every slide in headless Chromium (`?static`) and fails the build on violations:

- **Citations & claims:** Every `Stat`, chart, or quote must cite a source listed on its slide; titles must be full-sentence takeaways.
- **Accessibility:** WCAG 2.2 AA contrast checks run at both the token level (`check:tokens`) and in the rendered DOM, and `prefers-reduced-motion` is respected.
- **Layout & hygiene:** Fails on emoji icons, template leftovers (`lorem`, `TODO`, `{{ }}`, `NaN`), viewport overflow, text under 18px, `clipped` lane/rail labels, hollow `sparse-layout` cards, and unfinished `stub-slide`s. Warns when a slide stacks multiple hero effects.
- **Chart rules:** No pie or 3D charts, at most 5 series with the headline series highlighted, zero-based bar axes, and no unjustified dual axes.

### Slide catalog, charts & diagrams

- **13 built-in slide types:** title, agenda, big number, architecture, comparison, timeline, code walkthrough (Shiki with per-step focus), quote, results, governance, lessons, closing, and section.
- **Charts:** `BarChart` for compact comparisons and lazy-loaded SVG `<EChart>` (trends, stacked part-to-whole, distributions, scatter, sankey, heatmaps) with selectable PDF text and theme-tokenized styling.
- **Source-backed diagrams & path walks:** Use Mermaid for small flows (≤8 nodes) and React + CSS `LayeredArchitecture`, `C4Container`, `Sequence`, and `FlowSteps` for dense architectures — supporting validated source-file evidence pins and stepwise click-through path walks.
- **Local media:** `<Figure>` renders user logos and screenshots from `public/media/` with linted `alt` text and attribution.

### Themes, brand import & style packs

- **6 built-in themes:** Core `midnight`, `aurora`, and `paper`, plus inspiration presets `tech-dark`, `bento-minimal`, and `navy-pitch` (see [docs/template-inspiration.md](docs/template-inspiration.md)).
- **Brand style import:** `npm run style:url -- <url>`, `style:images -- <dir>`, and `style:svg -- <dir>` derive a WCAG-checked `[data-theme="brand"]` in `brand.css`, swap proprietary fonts for free equivalents, and normalize SVGs — borrowing visual style, never copyrighted assets.
- **Named style packs:** `style-library` persists and wires theme tokens + React/CSS slide patterns into new decks (`npm run style-lib -- list`).

### Presenting & export

- **Live present mode:** Arrow keys or clicks advance slides and click-steps; **N** toggles speaker notes, **O** opens overview, **F** toggles fullscreen.
- **Deterministic exports:** Vector PDF (`npm run export:pdf`), pixel-exact raster PDF (`npm run export:pdf -- --raster`), and 1920×1080 PNG screenshots + `contact-sheet.png`.

---

## Use the Scaffold Directly

```bash
node skills/web-slides/scripts/new-deck.mjs ./my-deck --title "Our pilot cut triage time in half." --theme midnight
cd my-deck && npm install && npx playwright install chromium

npm run dev          # present mode + Vite HMR — edit slides, browser updates live
npm run live         # HMR + watch content/deck.outline.md → generated stub slides
npm run outline      # regenerate outline stubs once (no Vite)
npm run spec         # validate content/deck.spec.yaml + generate stubs (status: stub only)
npm run review       # Playwright screenshots + DOM lint → review/ (contact-sheet.png, report.md)
npm run critique     # write visual critique findings → review/critique.md
npm run export:pdf   # export/deck.pdf (add -- --raster for a pixel-exact PDF)
npm run verify       # tokens + typecheck + build + review + pdf (CI exit code)
```

### Live mode & outlines

React slides stay the source of truth:

1. `npm run dev` serves present mode with Vite HMR at `http://127.0.0.1:5173`.
2. `npm run live` additionally watches `content/deck.outline.md` and regenerates `src/slides/generated/from-outline.tsx` (uncomment `outlineSlides` in `src/slides/index.ts` to preview). Outline stubs are intentionally thin (title + bullets) — promote each stub into a hand-crafted TSX slide before `npm run review`.

---

## Why React + Motion?

We evaluated Slidev, reveal.js, Spectacle, and a custom React + Vite + Motion scaffold (full comparison, benchmarks, and sources in [docs/research.md](docs/research.md)):

- **Deterministic self-review:** Dedicated `?static` and `?print` URL modes let Playwright screenshot slides, run DOM/contrast lints, and export PDFs reliably without fighting animation timers.
- **Full layout & diagram freedom:** Plain TSX components let agents combine React + CSS architectural diagrams, ECharts, Shiki, and Motion without fighting Markdown slide DSL limits.
- **Accessible by default:** Motion's `reducedMotion="user"` and WCAG 2.2 AA (4.5:1 body, 3:1 large text) checks are built into the template.

---

## Known Limits

- Presenter view is an in-page notes overlay (**N**), not a separate dual-screen presenter window.
- Text inside SVG charts (`EChart`) and diagrams is skipped by the DOM contrast lint; colors come from theme tokens verified by `check:tokens`.
- Automated contrast checking covers solid and semi-transparent backgrounds; gradient text and text over glows or photos must be checked by eye during review.
- No editable PPTX export — hand-off formats are vector/raster PDF and PNG.
- Vector PDF drops the grain overlay and renders gradient text in solid accent color; pass `-- --raster` for a pixel-exact PDF.
- The template's `brand.css` starts empty; generate it via `npm run style:*` or author it directly.
- Style import is heuristic: full-bleed hero photos, videos, or cookie walls can skew color detection (pass a screenshot to `style:images` for sites that block headless browsers). SVG parsing is regex-based unless `svgo` is installed and does not resolve `<style>` block CSS classes.

---

## Development

```bash
npm test                                # scaffold smoke, tokens, diagram-spec, present-mode, style-lib, critique
npm run style-lib -- list
npm run critique -- --deck <deck-dir>
```

Tests scaffold decks into a temp directory and run `npm ci`, so they need network access or a warm npm cache plus Chromium for Playwright. GitHub Actions runs the suite on Node 20, 22, and 24. See [docs/verification.md](docs/verification.md) and [CHANGELOG.md](CHANGELOG.md).

<details>
<summary><strong>Repository layout</strong></summary>

```text
package.json                     npm & pi package manifest ("pi": { "skills": ["./skills"] })
skills/web-slides/               deck builder skill
  SKILL.md                       entry point (frontmatter, workflow, standard)
  references/
    design-guide.md              story, layout, type scale, color, icons, motion, data
    content-and-notes.md         slide content vs speaker notes; draft both in the spec
    layout-guide.md              Flexbox + Grid recipes for the 1920×1080 stage
    deck-spec.md                 editable YAML design spec + approval / promote rules
    chart-guide.md               story → chart type rules and ECharts config
    diagram-guide.md             scenario → diagram type, beauty rules, anti-patterns
    slide-catalog.md             slide types, component props, file skeleton
    workflow.md                  step-by-step commands and approval gate
    style-import.md              URL / images / SVG → brand theme, font swaps, licensing
    media-guide.md               user logos/screenshots → public/media + <Figure>
    review-checklist.md          automated + visual + facts checklist
  fixtures/style-import/         generated CC0 sample images + SVGs for the importers
  scripts/new-deck.mjs           scaffold a deck from the template
  template/                      deck engine, example slides, and scripts
    src/deck/                    Deck (modes, keys, transitions), components, diagrams, CSS
    src/theme/tokens.css         design tokens + 6 themes (3 core + 3 inspiration presets)
    src/theme/brand.css          generated or custom brand theme
    src/slides/                  one file per slide + sources.ts bibliography
    content/deck.spec.yaml       editable design spec (approval artifact)
    content/deck.outline.md      optional light outline (titles/bullets)
    scripts/                     review, critique, live, spec, watch-outline, export-pdf, check-tokens
    scripts/style/               style:url, style:images, style:svg (+ color/k-means helpers)
skills/style-library/            named style packs (theme + component patterns)
  SKILL.md                       save / list / apply / update workflow
  references/                    pack schema, workflow, examples
  scripts/style-lib.mjs          CLI: save | list | apply | update | show
  styles/                        shipped example packs (title-hero-light, navy-pitch-snapshot)
skills/slide-reviewer/           screenshot critique phase (no auto-rewrite)
  SKILL.md                       critique workflow after npm run review
  references/critique-rubric.md  blockers / warns / finding template
  scripts/critique.mjs           → review/critique.md
test/                            checks, diagram-spec, smoke, present-mode, style-lib, critique tests
docs/
  research.md                    stack comparison, decision, sources
  verification.md                verification runs and results
  template-inspiration.md        free-pack inspiration → presets (no vendored PPTX)
  diagram-evidence-plan.md       source-backed diagram IR, validation, and path walk plan
examples/                        demo GIFs, example-deck.pdf, review-report.md, screenshots/
```

</details>

## License

[MIT](LICENSE)
