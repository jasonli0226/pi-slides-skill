# Magic Move: design

Status: approved 2026-12-29.

## Intent

When the same thing appears on two neighbouring slides, let it glide and resize into its new place instead of fading out and in. The audience keeps their eye on the number, card or box the talk is about.

## How a deck uses it

```tsx
// slide 4
<Magic id="kpi"><Card title="Accuracy" /></Magic>

// slide 5
defineSlide({ id: "accuracy", transition: "magic", /* ... */ })
<Magic id="kpi"><Card title="Accuracy" /></Magic>
```

- `transition: "magic"` on a slide covers the move between it and the slide before it, in both directions.
- Elements with the same `Magic` id on both slides move. Everything else cross-fades.
- Text inside a box that changes shape gets its own `Magic` id, so it scales evenly instead of stretching.

## Behaviour

| Situation | Result |
|---|---|
| Titles | Handled by `SlideFrame`: the old title fades out, then the new one fades in |
| Entrance motion on the arriving slide (`Appear`, `Stat`, `BarChart`, `EChart`, diagrams) | Already settled; later click steps still wait for their click |
| `Magic` inside an `Appear` that is still hidden | Has no transition name, so it does not take part |
| Id on only one of the two slides | Cross-fades with the rest of the slide |
| Jump to a slide that is not a neighbour | `fade` |
| Reduced motion, or a browser without View Transitions | `fade` |
| Static, print, overview | No effect, and no transition names set |
| Going back mid-move | Snaps to the end, then plays back |
| Same id twice on one slide | `npm run review` reports a `magic-duplicate` error; in present mode the slide changes without the move |

Moves take 0.6s with the deck's usual easing, scaled by `--motion-scale`. The title fades out in 0.18s, then in over 0.3s.

## Approaches

1. **Browser View Transitions (chosen).** No dependency. In the spike, boxes and text moved cleanly under the scaled stage.
2. **Motion `layoutId`.** Rejected. In the spike the card split in two, text drifted out of it, and it dimmed during the slide cross-fade. A scale-aware wrapper fixed only the split.
3. **Hand-written FLIP animation.** Not tried. It would mean owning measurement, overlap and text scaling that the browser already handles.

## Constraints learned from the spike

- The view transition callback runs late. It must read the latest position, or it overwrites newer key presses.
- Clicks during a move land on `<html>`, not `.viewport`, even with `pointer-events: none` on `::view-transition`. The deck must handle them there, with the same left-third rule for going back, and ignore clicks over the open notes panel.
- Remount `AnimatePresence` for a magic move, so its own exit animation does not run as well.
- Wrap the state update in `flushSync`, so the browser captures the new slide.
- The new slide is captured straight after it mounts. Remounting `AnimatePresence` with `initial={false}` settles `Appear` and the diagram masks, but measured captures showed `Stat` at 0 (settles at 98) and `BarChart` 606px wide (settles at 80px), because it first draws at a fallback size. `SlideContext` therefore carries a `settled` flag, separate from `static`, for the components that animate on their own.
- `view-transition-name` must be a valid CSS identifier. `Magic` ids are prefixed and escaped, so `none`, `1` and ids with spaces work.
- Handle the rejected `ready` promise when a move is interrupted or skipped.

## Not included

Moves within one slide between click steps, automatic matching without ids, `transition` in `deck.spec.yaml`, and video export.

## Verification

- **Browser tests:** forward and back, rapid keys, a click mid-move, a non-neighbour jump, reduced motion, a missing View Transitions API, static and print.
- **Lint test:** `magic-duplicate`.
- **Capture test:** `Stat`, `BarChart`, title, C4 edges and sequence messages have their final values at the moment of capture.
- **By eye:** mid-move frames of a box, its text and the title.
- **Not covered:** Safari and Firefox. The spike and the tests use Chromium only.

## Left to the builder

File layout and internal names. No example pair is added: no two neighbouring template slides share an element, so the slide catalog documents `Magic` and test fixtures exercise it. Charts and diagrams that load late (`EChart`, `Mermaid`) should not be wrapped in `Magic`; the catalog says so.
