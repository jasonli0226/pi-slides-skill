# Choreography Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add direction-aware slide transitions, a masked headline reveal, and draw-in for C4 edges and sequence messages.

**Architecture:** New reveals are extra `Appear` variants in `components.tsx`; C4 edges add an animated SVG mask in `diagrams.tsx`. `Deck.tsx` tracks direction in its position state and passes it through `AnimatePresence custom`.

**Tech Stack:** React 19, Motion 14, Playwright, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-29-choreography-polish-design.md`

## Global Constraints

- No new dependencies.
- New reveals multiply duration and delay by `motionScale()`.
- Static, print, overview and reduced motion: final state immediately, no clip-path or mask on the element.
- Template source is under `skills/web-slides/template/src/deck/`. Tests go in `test/present.test.mjs`.
- Run tests with `node --test test/present.test.mjs` from the repo root. The file scaffolds, installs and builds its own deck.
- Keep `AnimatePresence mode="wait"`.

## Review Focus

- Reversing mid-transition: the deck settles on the original slide, fully visible (Task 1).
- Loading or reloading directly on a slide: title, edges and messages are all visible (Tasks 2 and 3).
- Long titles that wrap, with descenders: nothing is clipped once settled (Task 2).
- Clicking through a path walk while edges are drawing: the draw does not restart (Task 3).
- Stepping back in a `reveal` sequence: the message hides again (Task 4).

---

### Task 1: Direction-aware `slide` transition

**Files:**
- Modify: `skills/web-slides/template/src/deck/Deck.tsx`
- Test: `test/present.test.mjs`

**Interfaces:**
- Produces (test helper): `sampleFrames(page, action, measure, ms = 1800)`. Starts a `requestAnimationFrame` loop in the page that records `measure()` each frame, runs `action()`, and returns the array of samples after `ms`.
- Produces (fixtures): slides `slide-a` and `slide-b`, adjacent, both `transition: "slide"`, exported from `90-fixtures.tsx` and registered after `uncitedChart`.

- [ ] **Step 1: Add the helper, the fixtures and the failing tests**

Measure `{ id, x }` for `.viewport .stage`, where `x` is `new DOMMatrix(getComputedStyle(el).transform).m41`.

- `"slide transition mirrors when going back"`. Forward from `slide-a`: `slide-a` reaches `x < -5` and never `x > 5`; `slide-b` starts at `x > 5` and never goes below `-5`. ArrowLeft from `slide-b`: `slide-b` reaches `x > 5` and never `x < -5`; `slide-a` starts at `x < -5`.
- `"a backward hash jump uses the backward direction"`. Set the hash from `slide-b` to `slide-a`: `slide-b` reaches `x > 5`.
- `"reversing mid-transition settles on the original slide"`. From `slide-a`, press ArrowRight, wait 150ms, press ArrowLeft, wait 1800ms: one stage, id `slide-a`, `x === 0`, computed opacity `"1"`.

- [ ] **Step 2: Run the tests**

Expected: the two direction tests FAIL. The reversal test may already pass; it guards the change.

- [ ] **Step 3: Implement in `Deck.tsx`**

- Position state becomes `{ index: number; step: number; dir: 1 | -1 }`, with initial `dir` 1.
- Add `moveTo(p: Pos, index: number, step: number): Pos`. `dir` is 1 for a higher index, -1 for a lower one, and `p.dir` when the index is unchanged. Use it in `next`, `prev`, the hash handler, Home, End and the overview click.
- Convert `transitions` entries to Motion `variants` with keys `initial`, `animate`, `exit`. In `slide`, `initial` and `exit` are functions of `dir`: `x: 120 * dir` and `x: -120 * dir`.
- Pass `custom={dir}` to both `AnimatePresence` and the stage `motion.div`.

- [ ] **Step 4: Run the tests.** Expected: PASS, including the existing hash and clamp tests.

- [ ] **Step 5: Commit** `feat: make the slide transition follow navigation direction`

### Task 2: Masked headline

**Files:**
- Modify: `skills/web-slides/template/src/deck/components.tsx`
- Modify: `skills/web-slides/references/design-guide.md`, `skills/web-slides/references/slide-catalog.md`
- Test: `test/present.test.mjs`

**Interfaces:**
- Consumes: `sampleFrames` from Task 1.
- Produces: exported `motionScale(): number` and `useInstantMotion(): boolean` (true when `useIsStatic()` or Motion's `useReducedMotion()` is true).
- Produces: `AppearVariant` gains `"rise"`. Variants listed in `MASKED_VARIANTS: ReadonlySet<AppearVariant>` fall back to `"fade"` with zero duration and delay when `useInstantMotion()` is true. Existing variants keep their current reduced-motion behaviour.

- [ ] **Step 1: Write the failing tests**

- `"the headline rises from behind a mask"`. Load `#/1`, jump to `slide-a`, and sample the computed `clipPath` of the title's `Appear` wrapper: at least one frame has a positive bottom inset; the last frame has bottom inset `-20%`.
- `"the headline is not masked in static, print or reduced motion"`. For `?static&slide=N`, `?print`, and present mode with `reducedMotion: "reduce"` after a jump: `clipPath` is `"none"` and opacity is `"1"`. In the reduced-motion case this holds in every sampled frame of the entered slide after its first.
- `"loading directly on a slide shows its headline"`. Open the `slide-a` hash and wait 1000ms: opacity `"1"`, no positive inset, and the title's box is inside the stage.

- [ ] **Step 2: Run the tests.** Expected: the first FAILS; the others may pass.

- [ ] **Step 3: Implement**

```ts
rise: {
  hidden: { y: "120%", clipPath: "inset(-20% -5% 100% -5%)" },
  shown: { y: "0%", clipPath: "inset(-20% -5% -20% -5%)" },
},
```

`SlideFrame` uses `variant="rise"` for the title, still with `delay={0.05}`.

- [ ] **Step 4: Update the docs.** In the design guide, replace "Animate opacity and transform only." with a rule that also allows the built-in masked reveals and still forbids hand-written ones. Add `"rise"` to the variant list in the slide catalog, noting that `SlideFrame` titles already use it.

- [ ] **Step 5: Run the tests.** Expected: PASS.

- [ ] **Step 6: Check by eye.** Screenshot the title slide and a slide with a wrapped title containing "gypq", about 150ms after entry and once settled. The mask edge stays still and no descender is cut.

- [ ] **Step 7: Commit** `feat: reveal slide headlines from behind a mask`

### Task 3: C4 edge draw-in

**Files:**
- Modify: `skills/web-slides/template/src/deck/diagrams.tsx` (`C4Container`)
- Modify: `skills/web-slides/references/slide-catalog.md`
- Test: `test/present.test.mjs`

**Interfaces:**
- Consumes: `motionScale`, `useInstantMotion` (Task 2), `sampleFrames` (Task 1).

- [ ] **Step 1: Write the failing tests**, using the `c4-context` example

- `"C4 edges draw in through a mask"`. Jump in from `#/1`. There are 4 `mask` elements, each with `maskUnits="userSpaceOnUse"` and positive width and height. Each mask path has the same `d` as its edge. Its computed stroke dash values change across frames, then stop. Edges with `rel.dashed` keep `stroke-dasharray` `9 6`.
- `"C4 edges are unmasked in static, print and reduced motion"`. No `mask` elements, and no edge has a `mask` attribute.
- `"a path walk does not restart the edge draw"`. Jump in, press ArrowRight after 300ms, and sample the mask paths: drawn length never decreases. Afterwards a dimmed edge label has computed opacity `"0.65"`.
- `"loading directly on a C4 slide shows every edge"`. Open its hash and wait 1500ms: every mask path is fully drawn.

- [ ] **Step 2: Run the tests.** Expected: the mask tests FAIL.

- [ ] **Step 3: Implement**

- When not instant, render one `<mask id={`dg-draw-${uid}-${i}`} maskUnits="userSpaceOnUse" x={0} y={0} width={layout.w} height={layout.h}>` per edge inside `<defs>`. It holds a `motion.path` with the edge's `d`, `fill="none"`, `stroke="white"`, `strokeWidth={20}`, animating `pathLength` from 0 to 1.
- Edges stay direct children of the `svg` (an existing test relies on it) and get `mask={`url(#…)`}`.
- Edge timing before scaling: delay `0.3 + 0.06 * i`, duration 0.5, ease `[0.22, 1, 0.36, 1]`.
- Wrap each label in `<Appear variant="fade" delay={0.6 + 0.06 * i}>`. The label element and its classes do not change.

- [ ] **Step 4: Run the tests.** Expected: PASS, including the existing "C4 edges are visible" test.

- [ ] **Step 5: Check by eye.** Screenshot `c4-context` at about 500ms and once settled. Compare the settled frame with `?static&step=0`: arrowheads are whole and straight edges are present.

- [ ] **Step 6: Update the `C4Container` entry in the slide catalog, then commit** `feat: draw C4 edges from source to target`

### Task 4: Sequence message wipe, changelog and full check

**Files:**
- Modify: `skills/web-slides/template/src/deck/components.tsx`, `skills/web-slides/template/src/deck/diagrams.tsx` (`Sequence`)
- Modify: `skills/web-slides/references/slide-catalog.md`, `CHANGELOG.md`
- Test: `test/present.test.mjs`

**Interfaces:**
- Consumes: `MASKED_VARIANTS` (Task 2), `sampleFrames` (Task 1).
- Produces: `AppearVariant` gains `"wipe"` (left to right) and `"wipe-rev"` (right to left), both in `MASKED_VARIANTS`.

- [ ] **Step 1: Write the failing tests**

Add a fixture slide `seq-reveal`: a two-actor `Sequence` with `stepwise="reveal"`, `steps: 2`, one forward message and one dashed reverse message.

- `"sequence messages wipe from sender to receiver"`. Jump to `chat-sequence` and sample `clipPath` on each `.dg-seq-msg`: forward rows have a positive right inset mid-wipe, reverse rows a positive left inset. Settled insets are all negative. Each line's bounding width is the same in every frame.
- `"sequence messages are unclipped in static, print and reduced motion"`. `clipPath` is `"none"` and opacity is `"1"`.
- `"stepping back hides a revealed message"`. On `seq-reveal`, press ArrowRight twice, then ArrowLeft, and wait 1000ms: the first row is shown and the second is fully clipped.

- [ ] **Step 2: Run the tests.** Expected: the wipe test FAILS.

- [ ] **Step 3: Implement**

```ts
wipe: {
  hidden: { clipPath: "inset(-50% 100% -50% -20%)" },
  shown: { clipPath: "inset(-50% -20% -50% -20%)" },
},
"wipe-rev": {
  hidden: { clipPath: "inset(-50% -20% -50% 100%)" },
  shown: { clipPath: "inset(-50% -20% -50% -20%)" },
},
```

`Sequence` passes `variant={reverse ? "wipe-rev" : "wipe"}`. Delays do not change.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Check by eye.** Screenshot `chat-sequence` mid-wipe, settled, and on click-step 2. Labels, notes and arrowheads are whole, and dimmed rows stay readable.

- [ ] **Step 6: Update docs.** Add both variants to the slide catalog. Add an `Unreleased` section to `CHANGELOG.md` covering the four changes and the sequence dimming fix.

- [ ] **Step 7: Full check.** Run `npm ci` in the template, then `npm test` at the repo root and `npm run verify` in the template. Expected: all pass. Confirm `git status` shows no generated files.

- [ ] **Step 8: Commit** `feat: wipe sequence messages from sender to receiver`
