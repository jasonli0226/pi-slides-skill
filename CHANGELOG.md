# Changelog

All notable changes to this project are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/); versions follow
[Semantic Versioning](https://semver.org/).

## [0.13.0] — 2026-12-29
### Added
- Magic Move: wrap an element in `<Magic id>` on two neighbouring slides and set `transition: "magic"` on the later one, and it glides and resizes between them. Falls back to `fade` with reduced motion or without browser support.
- `Stat` takes `magic="id"` to move its number alone between slides.
- `npm run review` fails with `magic-duplicate` when a slide repeats a `Magic` id.
- `Appear` variants `rise`, `wipe` and `wipe-rev`. Static, print and reduced motion show their final state at once.

### Changed
- `SlideFrame` titles rise from behind a mask instead of fading up.
- `C4Container`: edges draw from source to target, then their labels fade in.
- `Sequence`: messages wipe in from sender to receiver.

### Fixed
- The `slide` transition mirrors when going back instead of always moving left.
- `Sequence`: messages off the current hop now dim during a path walk, as documented (not yet under reduced motion).

## [0.12.1] — 2026-12-29
### Fixed
- `.grid-snug` cards in a row share the tallest card's height again.
- The sources and page-number footer sits on the slide margins at the bottom of the stage instead of being shifted right and up.
- `LayeredArchitecture`: the lane label column is wider, rails widen to fit their label and end level with the lanes, lanes fill the diagram height, and cell icons are badges to the left of the text. Stacks of up to 4 lanes and 4 cells per lane use larger cell type.
- `IconList`: rows are cards with a fixed gap instead of text stretched down the slide; full-width lists of 4 items or fewer use larger type.
- `BarChart`: the gap between bars is capped, charts with up to 4 bars get thicker bars, and the citation sits under the last bar.
- `Stat`: the label sits closer to the number, and stacked stats size to their content.
- `C4Container`: edges are thick enough to see, attach to the box borders, and their labels sit in the gaps instead of on the boxes.
- `Sequence`: dashed return messages stay dashed on the primary path, and labels no longer touch the lines.
- `Mermaid`: authored label lines no longer re-wrap, edges are thicker, and edge labels no longer look like nodes.

## [0.12.0] — 2026-12-29
### Added
- Fast path for decks of 5 slides or fewer: one approval, one review pass, optional critique.
- `npm run review` fails with `stub-slide` while any slide in the spec is still `status: stub`.

### Changed
- Install docs cover any Agent Skills agent (`npx skills add`), jas and pi. Skill commands no longer assume a repo checkout.
- New decks wire `specSlides` into `src/slides/index.ts` by default, so spec stubs no longer need uncommenting.

### Fixed
- `npm run review` fails on tall, mostly empty cards (`sparse-layout`) and on lane or rail labels that are cut off (`clipped`). Use `.grid-snug` for grids of short copy.

## [0.11.2] — 2026-12-04
### Added
- Content-and-notes guide: how to write slide content and speaker notes.

### Fixed
- Corrected cross-skill guide link and future-proofed the N-key wording in the docs.

## [0.11.1] — earlier
- Catalog search terms and housekeeping.

## [0.11.0]
- Source-backed diagram IR, validation, and path walk.