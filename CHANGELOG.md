# Changelog

All notable changes to this project are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/); versions follow
[Semantic Versioning](https://semver.org/).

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