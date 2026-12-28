# Choreography polish: design

Status: approved 2026-12-29.

## Intent

Make decks move with more purpose when presented live, and give a later video export something worth recording. This is the first of three independent projects; deterministic MP4 export and Magic Move are separate and come later.

## What changes

| Part | Behaviour |
|---|---|
| Slide direction | The `slide` transition exits left and enters from the right going forward, and mirrors going back. Applies to keys, clicks and hash jumps. Other transitions are unchanged. |
| Headline | The `SlideFrame` title rises from behind a stationary mask. The whole title moves as one block, not per line. |
| C4 edges | Each edge draws from source to target, with its arrowhead appearing as the line arrives. Its label fades in after. |
| Sequence messages | Each message wipes in from sender to receiver, with label and arrowhead undistorted. |

## Constraints

- No new dependencies.
- New reveals scale with `--motion-scale`.
- Static, print, overview and reduced motion show the final state immediately, with no clip-path or mask left on the element.
- `reducedMotion="user"` only disables transforms and layout animation, so clip-path and path drawing need an explicit check.

## Details that are easy to get wrong

- **Exit direction:** an exiting slide keeps its old props. Direction must go through `AnimatePresence custom`.
- **Headline mask:** clip-path moves with the element. Animating `transform` from `100% + 24px` to 0 while the bottom inset goes from 100% to -24px with the same easing keeps the mask edge still. Use `transform`, not `y`, so both run on the same browser animation clock. The 24px bleed protects descenders without covering the subtitle, and the sides stay open for words wider than the title box.
- **C4 mask:** use `maskUnits="userSpaceOnUse"` sized to the measured layout. The default units give a straight edge a zero-height or zero-width mask, and it vanishes. The mask stroke is 20px, wider than the 15px arrowhead.
- **C4 labels:** fade a wrapper, not the label. Inline opacity on the label would override the `.is-dim` rule used by path walk.
- **Sequence wipe:** clip the whole `.dg-seq-msg` row, with bleed on every side. The line is 3px high, and its label and arrowhead overflow it. The hidden state closes past the bleed, and the sides open fully once settled so long labels are not cut.

`Appear` sets inline `opacity: 1`, which overrides `.is-dim` on sequence messages today. The wipe does not set opacity, so dimming starts working on those rows. That matches the documented intent.

## Approaches

1. **Mask and clip-path reveals (chosen).** One technique handles solid lines, dashed lines, labels and arrowheads.
2. **Animate `pathLength` on the edge and `scaleX` on the sequence line.** Rejected: `pathLength` overwrites dashes and shows the arrowhead before the line arrives, and `scaleX` stretches the label, arrowhead and dashes.
3. **Fades only.** Rejected: safe, but adds little over the current motion.

## Not included

Clip-wipe slide transition, word-by-word text, `FlowSteps`, `<Video>`, Magic Move, video export.

## Verification

Browser tests for direction, reduced motion, and the static and print final state. Mid-transition screenshots are checked by eye.
