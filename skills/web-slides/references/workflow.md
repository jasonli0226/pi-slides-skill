# Workflow (detailed)

## Fast path (5 slides or fewer)

For a short deck with no new brand to import, when the user wants it quickly. Same quality bar, fewer round trips:

1. **Brief** in one message. Assume a built-in theme and state your other assumptions instead of asking about each one.
2. **Spec and approval.** Scaffold, write a compact `content/deck.spec.yaml` (takeaway titles, evidence, sources, notes) and ask for approval once. Keep the spec even if the user waives approval: it drives the stubs and the review checks.
3. **Build** every slide, then set each to `status: locked`.
4. **Review once.** Run `npm run review`, open the contact sheet and then every PNG, and fix what you find. Re-run only if you changed something, until there are 0 errors.
5. **Export and hand off** (sections 8 and 9).

Skip `npm run critique` unless the user asks for a design critique. Never skip sourcing, the approval request (unless the user waives it) or the screenshot review. Switch to the full workflow if the deck grows past 5 slides, needs a style import, or the user wants critique rounds.

## 1. Brief: ask once, briefly

- Who is the audience, and what do they decide or do after the talk?
- What is the duration or slide count? Will it be presented live, sent as a PDF, or both?
- What must be in it, and what must not?
- What are the brand palette, fonts and logo? If there's no brand yet, pick a built-in theme and say the brand can be swapped later in `brand.css`.
- Which sources should be used: user documents, internal data, or public research?

## 2. Research

- Keep `research/notes.md` in the deck directory. For each source, record the id, title, publisher, date, URL, and the exact figures and quotes (copied verbatim) with page or section.
- Prefer primary sources. Write down the date you accessed each one.
- If a needed number does not exist, say so in the outline. Do not estimate silently.
- When the brief is a **real repository**, record the commit (when practical) and the file:line excerpts you used for architecture diagrams, the same way you already record verbatim figures and quotes. Those pins go into the diagram IR; do not invent paths.

## 3. Design spec and approval gate

From the user's raw notes (no layout required), write **`content/deck.spec.yaml`**. Schema and promote/merge rules: `deck-spec.md`. Example: `template/content/deck.spec.yaml`. Read **`content-and-notes.md`** when writing titles, on-stage evidence, and speaker notes.

Draft each slide's takeaway title, on-stage evidence, and speaker notes together, then pick the layout. Body slides should have speaker notes; title and section slides can stay light. The YAML `notes` field stays optional in the schema, but missing notes on a body slide is a review miss.

Minimum per slide: `n`, `id`, `type`, `title` (full-sentence takeaway), `layout`, `status` (`stub` until polished), plus components / body / media / chart data / sources / notes as needed.

```yaml
title: "…"
theme: midnight
approved: false          # set true ONLY after the user approves this file
slides:
  - n: 1
    id: title
    type: title
    title: "Research-backed decks that look like a design team built them."
    layout: layout-stack
    status: stub
    background: aurora
```

Send the YAML (or a clear summary) to the user: approve, or what to change. Include a **short notes summary** in that ask: which body slides have speaker notes, any still empty, whether the notes are prompts or a requested script, and any illustrative caveats. They may edit the file directly. **Do not set `approved: true` or build production slides until they approve.** Optional: a one-line `outline.md` brainstorm first; optional light `content/deck.outline.md` for `npm run live` (`npm run spec -- --sync-outline`).

## 4. Scaffold

```bash
node <skill>/scripts/new-deck.mjs ./decks/<slug> --title "<title-slide takeaway>." --theme midnight   # or aurora|paper|tech-dark|bento-minimal|navy-pitch
cd ./decks/<slug> && npm install && npx playwright install chromium
```

- If Chromium download is blocked, set `CHROME_PATH=/path/to/chrome`; the scripts fall back to `/usr/bin/google-chrome` or `/usr/bin/chromium`.
- `--keep-examples` copies the 17 example slides; delete the ones you don't use, and their sources.

## 4b. Style import (optional)

If the user gives a site to match, brand images or SVG artwork, run this before building:

```bash
npm run style:url -- https://brand.example.com --apply   # or
npm run style:images -- ./refs --apply                   # or
npm run style:svg -- ./art --apply
```

Check `style-import/style-spec.json`, then preview with `npm run dev` → `/?theme=brand`. The rules are in `style-import.md`.

## 5. Build from the approved spec

- After approval, set `approved: true` and run `npm run spec` (validate + write `from-spec.tsx` for `status: stub` only).
- Promote stubs → `src/slides/NN-id.tsx`, set `status: locked`, register in `index.ts` above `...specSlides`, in spec order. Review fails with `stub-slide` until none are left. **Never overwrite locked files** when regenerating (`deck-spec.md`).
- Lay out with Grid/Flex recipes in `layout-guide.md` (`.layout-*`) — not absolute positioning.
- **Live preview (HMR):** `npm run dev` → http://127.0.0.1:5173.
- **Spec watch / light outline:** `npm run spec -- --watch` or `npm run live` (outline). Spec stubs are already wired into `index.ts`; for the outline, uncomment the two `outlineSlides` lines while iterating.
- Run `npm run typecheck` to catch prop mistakes early.

## 5b. User-provided media (agent does this)

If the user attaches or pastes an image, logo, screenshot or says "use this asset":

1. Write the bytes to `public/media/<kebab-name>.<ext>` (create the folder if needed).
2. On the slide, import `Figure` and render `<Figure src="/media/…" alt="…" cite|illustrative maxHeight={…} />`.
3. Prefer Lucide for abstract UI icons; use Figure for brand/photo/screenshot evidence.
4. Do **not** invent logos or download unlicensed stock. If the asset is missing, ask.
5. Re-run `npm run review` so screenshots and `img-alt` / `img-broken` lint cover the new media.

Details and sizing: `media-guide.md`.

## 5c. Charts

Pick the chart from the story with `chart-guide.md`: `BarChart` for 3–7 bar comparisons, `EChart` for trends, stacked part-to-whole, distributions, scatter, sankey and heatmaps. Put the data in the spec's `EChart` entry, cite it, name the accented series in `highlight`, and let the theme tokens color it.

## 6 and 7. Review loop

```bash
npm run review              # build + screenshot + lint → review/
npm run review -- --steps   # also every click step
npm run critique            # aggregate lint → review/critique.md (no auto-rewrite)
```

- Read `review/report.md`, open `review/contact-sheet.png`, then open every `review/slide-*.png`. The lint can't judge taste, so look at each image.
- Run **`npm run critique`** (slide-reviewer skill). Fill **Visual findings** in `review/critique.md` (overlap, density, weak titles, safe margins). Show the critique to the user; **do not auto-rewrite** unless they ask.
- Go through `review-checklist.md`, fix the problems they approved, and run review + critique again. Repeat until there are 0 lint errors and the critique is accepted.

## 8. Export

```bash
npm run export:pdf                 # export/deck.pdf (vector text, one 1920×1080 page per slide)
npm run export:pdf -- --raster     # export/deck-raster.pdf (pixel-identical to screenshots)
npm run export:png                 # export/png/slide-NN-id.png
npm run verify                     # tokens + typecheck + build + review + pdf in one go (CI-friendly)
```

- `npm run build` writes `dist/`, a static site (relative paths) that opens from any static host.

## 8b. Optional Archify leave-behind (not a dependency)

If the user wants a **leave-behind** the audience can explore after the talk, you *may* produce a standalone [Archify](https://github.com/tt-a1i/archify) HTML file (user-installed skill, Apache-2.0 terms, not vendored in this repo) and cite it. The meeting deck still rebuilds a **frozen** view as our React + CSS diagram, or a `<Figure>` screenshot of that view with `cite` / `illustrative`. Do not nest their viewer in the slide app.

`npm run build`, `npm run review`, and `npm run export:pdf` must succeed **without** Archify installed. The companion is never required to author or ship a deck.

## 9. Hand-off message

Include:
- The PDF path and contact sheet.
- How to present: `npm run dev`, or serve `dist/`; press F for fullscreen and N for notes.
- The sources list.
- Open issues: anything unsourced, illustrative, or still waiting for the brand.

## Live editing tips

- Prefer editing the polished `src/slides/NN-id.tsx` files under `npm run dev` — that is the beauty path.
- Use the outline file for titles/bullets scaffolding only; it will not recreate LayeredArchitecture / C4 / Motion for you.
- After outline changes, if stubs are wired into `index.ts`, Vite HMR picks up the regenerated TSX automatically.
