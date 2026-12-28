# Layout guide (presentation Flexbox + Grid)

Short playbook for arranging content on the **1920×1080** stage. Prefer the named utilities in `deck.css` over one-off positioning.

External references (read as needed; do **not** paste them into the deck or this skill):

- [CSS Tricks — A Complete Guide to Flexbox](https://css-tricks.com/snippets/css/a-guide-to-flexbox/)
- [CSS Tricks — A Complete Guide to CSS Grid](https://css-tricks.com/snippets/css/complete-guide-grid/)

CSS Tricks’ own framing: **Grid for the page/stage structure, Flexbox for rows and component alignment.** On a fixed slide that maps cleanly: Grid for the body columns; Flex for KPI strips, icon rows and stacking inside a cell.

## Stage structure vs rows

| Use | When | Deck default |
|---|---|---|
| **CSS Grid** | Dividing the `.frame-body` into columns/rows with known tracks (`1fr 1fr`, `0.55fr 1.45fr`) | `.grid-2/3/4`, `.layout-compare`, `.layout-hero`, `.layout-bento`, `.layout-bento-4` |
| **Flexbox** | One-dimensional rows or columns: KPI strip, title→body stack, media→caption, icon lists | `.row`, `.layout-stack`, `.layout-kpi`, `.layout-media`, `.layout-section`, `.layout-timeline-strip`, `.card` |

`SlideFrame` already owns the outer chrome (padding, title, footer). Your job is only the body.

Content slides **hang from the title**: `.frame-body` is top-aligned (`justify-content: flex-start`), and the main body child stretches to the leftover height. Use a named `.layout-*` so cards, tables and charts fill that column. Do not vertically center everyday body content — that leaves equal empty bands under the title and above the footer. Title, closing, section and quote heroes keep their own alignment (`center` / `.frame-title-hero`).

## Recipes

### Title hero (full-bleed photo + left light scrim)

Prefer this for opening `kind="title"` slides. Match the airport-style pattern: **photo full-bleed**, **soft white scrim on the left (~45–55%)**, **dark type**, **not centered**. Do not use a heavy colored orb plate when a photo is available.

```tsx
<SlideFrame
  kind="title"
  hero
  footer={false}
  background="plain"
  scrim="light"
  backdrop={{ src: "/media/hero-photo.jpg", alt: "…" /* or decorative: true for plates */ }}
  kicker="Data analytics team · 12-month work plan"
  title="A 12-month plan to turn trusted data into sustainable business value."
  subtitle={"AI & Innovation Department\nAirport Authority Hong Kong"}
  heroLabel="Proposal for discussion"
/>
```

- **`backdrop`**: full-bleed photographic background (`object-fit: cover`). Put **rights-cleared** user photos in `public/media/` — do not invent or hotlink stock. The template ships a synthetic placeholder (`title-hero-photo-placeholder.jpg`) only.
- **`scrim`**: `light` (default when `backdrop` is set) = soft white left gradient, dark text; `dark` = ink from `--bg` for aurora-only dark openers; `auto` picks light if backdrop else dark.
- **`kicker`**: small uppercase eyebrow. **`subtitle`**: org / dept (use `\n` for two lines). **`heroLabel`**: small uppercase footer label, bottom-left.
- **Left column**: header stays ≤ ~52% / 920px; the right of the photo stays vivid past the scrim fade.
- Kind `title` without `center` opts into the hero layout. Pass `center` only for rare centered openers or `kind="section"` / quote slides.

### Title + body (stack)

```tsx
<div className="layout-stack">
  <Appear><p className="lede">…</p></Appear>
  <div className="layout-kpi">…</div>
</div>
```

Column flex, `gap` from the scale, `min-height: 0` so children can shrink without blowing the footer.

### KPI strip

```tsx
<div className="layout-kpi">
  <Stat … /><Stat … /><Stat … />
</div>
```

Equal-width children via `flex: 1 1 0` + `min-width: 0`. Prefer this over `justify-content: space-between` with fixed-width boxes (uneven side gaps).

### Two-column compare

```tsx
<div className="layout-compare">
  <Card …>Before</Card>
  <Card …>After</Card>
</div>
```

Equal tracks, `align-items: stretch` so card heights match. For three/four peers use `.grid-3` / `.grid-4`.

### Media + caption

```tsx
<div className="layout-media">
  <Figure src="/media/…" alt="…" cite="…" />
</div>
```

`.layout-media` is a column stack; `<Figure>` already owns the caption row. Put the figure in a grid cell when it shares the stage with copy.

### Hero + chart (asymmetric `fr`)

```tsx
<div className="layout-hero">
  <Stat size="xl" … />
  <BarChart … />
</div>
```

`0.55fr 1.45fr` (or `.layout-hero-flip` for the reverse). Same idea as an inline `style={{ gridTemplateColumns: "0.55fr 1.45fr" }}` on `.grid-2`, but named so agents reuse one pattern. The recipe stretches both columns (`align-items: stretch`); `BarChart` and `EChart` then fill the remaining height, with bar thickness and row gaps capped, so two or three bars read as one group at the top of the column.


### Bento grid (asymmetric feature tiles)

```tsx
<div className="layout-bento">
  <Card highlight title="Hero tile">…</Card>
  <Card title="Tile">…</Card>
  <Card title="Tile">…</Card>
  <Card title="Tile">…</Card>
  <Card title="Tile">…</Card>
</div>
```

`layout-bento` is a 3×2 Grid with the first child spanning both rows (product / hardware decks). `layout-bento-4` is a 2×2 Grid with the first child spanning both rows (four tiles total). Prefer these over hand-tuned `gridTemplateAreas`.

### Section divider (chapter break)

```tsx
<div className="layout-section">
  <div className="section-kicker">02 — Roadmap</div>
  <div className="section-rule" />
  <h2 className="section-title">We ship the pilot in twelve weeks.</h2>
  <p className="section-lede">Optional one-line bridge into the next arc.</p>
</div>
```

Use for mid-deck chapter breaks (`type: section`). Big display type + accent hairline; keep body copy short.

### Timeline strip (compact milestones)

```tsx
<div className="layout-timeline-strip">
  {items.map((it) => (
    <div key={it.when} className="timeline-strip-item">
      <div className="timeline-strip-when">{it.when}</div>
      <div className="timeline-strip-title">{it.title}</div>
      <div className="timeline-strip-body">{it.body}</div>
    </div>
  ))}
</div>
```

Equal flex columns with a colored top edge. For the fuller dotted-line roadmap, keep using the `<Timeline>` component (`.timeline`). Use the strip when you need 3–5 short milestones in one row without the tall marker stack.

## Safe patterns

- **`gap`** for gutters (Grid and Flex). Do not fake gutters with margin on every child.
- **`min-width: 0` / `min-height: 0`** on flex/grid children that hold text, charts or figures — otherwise the default `min-size: auto` refuses to shrink and overflows the stage. Utilities: `.u-min0`, and every `.layout-*` / `.grid-*` child should inherit this habit.
- **`flex: 1 1 0`** (not bare `flex: 1` alone when you need equal columns) so basis is zero and free space splits evenly. `.u-grow` and `.layout-kpi > *` do this.
- **`align-items: stretch`** (default for Grid; set explicitly on Flex rows of cards) so peer cards share a height.
- **`justify-content`**: `flex-start` on content slides (hang from the title) or rely on `gap` for strips; use `center` only for sparse hero / title / quote / section / closing slides; avoid `space-between` when item count varies (last row looks ragged).
- **Stretch charts and dense cards** to the leftover body height. Prefer `.layout-hero` / `.layout-compare` / `.layout-kpi` when the column has a chart or enough copy to fill it. `BarChart` sizes itself from the container (not a width-only aspect ratio). Omit `EChart` `height` when the chart should fill the column; pass an explicit pixel height only when you need a fixed size.
- **Short-copy card rows stay snug.** A one-line title plus a sentence must not be stretched into a tall empty tower. Use `.grid-2.grid-snug` / `.grid-3.grid-snug` / `.grid-4.grid-snug` (or an equivalent compact row) so cards size to their content and hang from the title. Peer cards in the snug row still share height. Fill leftover body with a callout, lede or second block — do not inflate card chrome.

## Anti-patterns

- **Absolute spam.** `position: absolute` belongs to SlideFrame chrome, backgrounds (`.bg`, `.title-backdrop`, `.title-scrim`) and rare diagram overlays — not everyday content. Prefer Grid/Flex. Lint **warns** above 2 absolute nodes in the body and **errors** above 5.
- **Box overlap.** Content units (cards, stats, figures, pills, diagram roots) must not stack on top of each other. Use `gap` / named `.layout-*`. Lint rule `box-overlap` fails the review.
- **Safe-margin breach.** Leaf copy must stay inside the SlideFrame padding band (~120×72 / 88). Lint rule `safe-margin` fails the review.
- **Footer collision.** Body content must stop above the sources band. Never extend padding into the footer; lint rule `footer-overlap` fails the review.
- **Centered title openers.** Prefer the left hero + scrim recipe over `center` for `kind="title"`.
- **Uneven cards / gaps.** Sibling cards in one row should share height; gutters between peers should match. Prefer `.layout-compare` / `.layout-kpi` over hand-tuned margins. Lint warns on `uneven-gaps` when measured gutters in a row diverge.
- **Sparse / underfilled body.** A stub card or vertically centered stack floating in a large empty body fails first-round density. Hang content from the title. Lint **warns** on `sparse-layout` when content does not hang from the title or the body is nearly empty (title, closing, section, quote, and `.frame-center` / `.frame-title-hero` are exempt).
- **Hollow stretched cards.** Tall `.card` / flow / cell chrome whose text and icons only occupy the top portion (large empty band below) **fails** review (`sparse-layout` error). Stretch-to-fill stays correct for charts and dense content; short copy must use a snug / compact row instead of empty towers.
- **Fixed pixel columns** that ignore the 1920 stage padding. Use `fr`, `%` of the body, or the named layouts.

## 1920×1080 overflow rules

1. Stage is exactly **1920×1080** with `overflow: hidden`. Anything past the edge is an `off-stage` error.
2. Safe padding is owned by SlideFrame (~120px x, 72px top, 88px bottom). Do not fight it with negative margins. The sources footer is `position: absolute; bottom: 32px` — body content must still clear that band (`footer-overlap`).
3. `.frame-body` is `flex: 1; min-height: 0; overflow: hidden` and top-aligned. The main child stretches to the leftover height so charts can fill the column. Children that need scroll never belong on a slide — shorten copy or split the slide.
4. Text clipped inside an `overflow: hidden` box — vertically or horizontally — is a `clipped` error. Narrow lane/rail labels that overflow their column also fail. Shrink type, shorten labels, reduce nodes, or give the column more `fr`.
5. Long words / URLs: keep them in `notes` or break with shorter labels; do not rely on tiny type.
6. After layout changes, run `npm run review` and open the PNGs — automated geometry catches spills; you still judge balance.

## Checklist before leaving a slide

- [ ] Body uses a `.layout-*` / `.grid-*` / `.row`, not a pile of absolutes. Content hangs from the title; charts and dense cards stretch to the remaining body; short-copy rows use `.grid-snug`.
- [ ] Peer cards share height; KPI gutters look even. No hollow stretched cards (empty towers) and no large empty band under the title or a short, chunky bar chart.
- [ ] No content in the footer band; contact sheet shows breathing room.
- [ ] Review report has no `off-stage`, `footer-overlap`, `box-overlap`, `safe-margin`, `clipped`, `uneven-gaps`, or `sparse-layout` hits for this slide.
