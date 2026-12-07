# Critique rubric

Use with `review/contact-sheet.png` and each `review/slide-NN.png` open. For speaker notes, also read `content/deck.spec.yaml` or each slide's `notes` (they are not in the PNGs).

## Blockers (must fix before export)

- Box / footer overlap; content off-stage or outside safe margins; clipped text (including lane/rail labels)
- Hollow stretched cards / columns (lint `sparse-layout` error: tall chrome with ink only in the top portion)
- Title not a takeaway sentence (or lint `title-sentence` error)
- Unreadable type (contrast fail, tiny text, light text on light scrim without checking)
- Missing sources on figure slides (including `EChart`); leftovers (lorem / TODO)
- Title opener centered on a busy photo without left scrim

## Warnings

- Dense copy (>~40 words on stage)
- Uneven card gaps / heights in a row
- Floating or nearly-empty body (lint `sparse-layout` warn; hollow cards are blockers above)
- Absolute-spam layout instead of `.layout-*`
- Accent color used on more than one focal
- More than one hero effect on a slide (lint `hero-effects`: count-up `Stat` group, `aurora`/`spotlight` background, gradient text outside a `Stat`)
- Chart off `chart-guide.md` (lint `chart-type`, `chart-legibility`, `chart-baseline`, `chart-dual-axis`): pie/3D, too many series, no highlighted series, truncated bar axis, dual axes
- Spec type/kind mismatch vs approved YAML

## Delivery / speaker notes (non-blocker)

Check the spec or `defineSlide` `notes`, not the PNGs. See `content-and-notes.md` in the web-slides skill (`skills/web-slides/references/`, in this repo). Title and section slides may be light or empty.

- Body slides missing speaker notes
- Notes that only repeat the title
- Notes that are a word-for-word script, unless the user asked for a script or a notes-page handout
- Missing transition or timing cue where it would help
- Illustrative figures not explained in the notes

## Notes

- Motion / step order (check with `npm run review -- --steps`)
- Illustrative figures not labelled
- Theme feels off-brand vs `style-pack` / brand.css
- Untouched template look: still `midnight` with stock tokens and an empty `brand.css`, and the user never chose it

## Finding template

```markdown
### F-003 — warn — slide 04 (architecture)
- **Issue:** Swimlane labels crowd the right edge.
- **Evidence:** `slide-04.png` — last column text within ~40px of stage edge.
- **Suggestion:** Drop to 4 columns or shorten labels; keep `.layout-*` gutters.
```
