# Magic Move Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an element shared by two neighbouring slides glide and resize from one to the other.

**Architecture:** `Deck.tsx` runs a magic move inside `document.startViewTransition`, with a remounted `AnimatePresence`. A new `magic.tsx` holds the `Magic` component, id escaping and the browser call. `SlideContext` gains a `settled` flag so self-animating components show final values when the new slide is captured.

**Tech Stack:** React 19, Motion 14, View Transitions API, Playwright, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-29-magic-move-design.md`

## Global Constraints

- No new dependencies.
- Source paths are under `skills/web-slides/template/src/deck/` unless given in full. Browser tests go in `test/present.test.mjs`.
- `transition: "magic"` on a slide covers the move between it and the slide before it, both ways. Any other move, reduced motion, or a missing `document.startViewTransition` uses `fade`.
- Static, print and overview set no transition names and run no view transition.
- Durations before `--motion-scale`: move 0.6s, old title out 0.18s, new title in 0.3s after a 0.18s delay. Easing `cubic-bezier(.22,1,.36,1)`.
- Run independent test groups in parallel with `--test-name-pattern`; each run scaffolds its own deck. Check that the groups add up to every test.

## Review Focus

- Keys pressed faster than the move: every press counts, and the deck ends on the right slide (Task 2).
- Clicking on the open notes panel mid-move: the deck does not advance (Task 2).
- Ids such as `none`, `1`, `a b` and `a_b`: each works, and no two ids collide (Task 1).
- Leaving a magic slide by an ordinary `fade`, then coming back: normal entrance motion plays again (Task 2).
- Hidden `Magic` content behind a click step: it does not take part in a move, and appears on its click (Task 3).

---

### Task 1: `Magic` component, names and lint

**Files:**
- Create: `magic.tsx`
- Modify: `types.ts`, `components.tsx` (`Appear`, `SlideFrame`), `deck.css`
- Modify: `skills/web-slides/template/scripts/lint-in-page.js`
- Test: `test/present.test.mjs`

**Interfaces:**
- Produces: `TransitionName` includes `"magic"`.
- Produces: `magicName(id: string): string`. Returns `magic-` plus the id, with every character outside `[A-Za-z0-9-]` replaced by `_<hex code point>_`. Underscore is escaped too, so ids cannot collide.
- Produces: `Magic({ id, as = "div", className, style, children }: { id: string; as?: "div" | "span"; className?: string; style?: CSSProperties; children: ReactNode })`. Always renders `data-magic={id}`. A `span` is `inline-block`.
- Produces: `ShownContext: Context<boolean>` in `context.tsx`, default `true`. `Appear` provides `shown && parent`.

- [ ] **Step 1: Write the failing tests**

Add fixture slides `magic-a` and `magic-b`, adjacent, `magic-b` with `transition: "magic"` and `steps: 1`. Both have `<Magic id="kpi box">` around a coloured box (400x220 on A, 900x560 on B) with `<Magic as="span" id="kpi_num">98%</Magic>` inside. `magic-b` also has `<Appear at={1}><Magic id="late">…</Magic></Appear>`.

- `"Magic names are valid and distinct"`. Import `magicName` in a fixture slide and expose results for `none`, `1`, `a b`, `a_b`, `a_20_b`: all distinct, and `CSS.supports("view-transition-name", name)` is true for each.
- `"Magic sets names only in present mode and only when shown"`. On `magic-b` in present mode, `late` has computed `viewTransitionName` `none` at step 0 and a `magic-` name at step 1. In `?static` and `?print`, every `[data-magic]` and the title have `none`.
- `"magic-duplicate fails a slide that repeats an id"`. Clone a `[data-magic]` element on static `magic-a`: one `magic-duplicate` issue, level `error`. The unmodified slide has none.

- [ ] **Step 2: Run them.** Expected: FAIL.

- [ ] **Step 3: Implement**

- `Magic` sets `viewTransitionName` and `viewTransitionClass: "magic"` only when the mode is `present` and `ShownContext` is true.
- `SlideFrame` gives the `h1`/`h2` the name `deck-title` in present mode.
- In `deck.css`, set the group, `deck-title` and `.magic` image rules from Global Constraints, using `calc(<seconds> * var(--motion-scale, 1))`. `.magic` old and new images are `width: 100%; height: 100%`.
- Lint: one `magic-duplicate` error per repeated `data-magic` value. Add the rule to the header comment.

- [ ] **Step 4: Run them.** Expected: PASS.

- [ ] **Step 5: Commit** `feat: add Magic component for shared slide elements`

### Task 2: Run the move from `Deck`

**Files:**
- Modify: `Deck.tsx`, `magic.tsx`, `context.tsx`
- Test: `test/present.test.mjs`

**Interfaces:**
- Consumes: `Magic`, `magicName`, fixtures `magic-a` and `magic-b` (Task 1).
- Produces: `canMagicMove(): boolean`, true when the API exists and reduced motion is off.
- Produces: `runMagicMove(update: () => void): void`. Calls `startViewTransition(() => flushSync(update))`. Ignores an `AbortError` from `ready` and reports any other with `console.warn`.
- Produces: `SlideCtx` gains `settled: boolean`, true for a slide that arrived by a magic move, until the deck leaves it.

- [ ] **Step 1: Write the failing tests.** Wrap `document.startViewTransition` in the page to count calls.

- `"a magic move glides the shared element both ways"`. ArrowRight from `magic-a`: one call, and the group for `magicName("kpi box")` has a computed width strictly between 400 and 900 during the move. The deck settles on `magic-b` with one stage. ArrowLeft makes a second call and settles on `magic-a`.
- `"rapid keys during magic moves all count"`. Right, Left, Right, Left, Right, Right, Right, 40ms apart: ends on the slide after `magic-b`, with no page errors.
- `"clicks during a magic move still navigate"`. A click right of centre 100ms into the move ends on `magic-b` step 1. With notes open, a click on the notes panel mid-move ends on `magic-b` step 0.
- `"magic falls back to fade"`. No calls, and the deck settles on the target, for: reduced motion; `document.startViewTransition` deleted before load; a jump from two slides away; choosing a neighbour in the overview.
- `"returning by fade plays the entrance again"`. Magic move to `magic-b`, forward to the next slide, then back: the title wrapper's clip-path has a positive bottom inset in at least one frame.

- [ ] **Step 2: Run them.** Expected: the glide test FAILS. Some fallback cases may already pass; they guard the change.

- [ ] **Step 3: Implement**

- `transitions.magic` reuses the `fade` variants.
- Position state gains `swap: number` and `settled: boolean`. Keep the latest position in a ref that is written before React state.
- A move is magic when the indexes differ by exactly 1, `(slides[Math.max(from, to)].transition ?? config.transition) === "magic"`, the overview is closed, and `canMagicMove()`.
- For a magic move, increment `swap`, set `settled`, and call `runMagicMove(() => setState(ref.current))`. Reading the ref inside the callback is what keeps rapid keys. Other slide changes clear `settled`; step changes keep it.
- `AnimatePresence` gets `key={swap}`.
- A `window` click listener handles events whose target is `document.documentElement`: the same left-third rule as `.viewport`, ignoring points inside the `.notes` rectangle.

- [ ] **Step 4: Run them, plus the existing direction and reversal tests.** Expected: PASS.

- [ ] **Step 5: Commit** `feat: move shared elements between slides with view transitions`

### Task 3: Settle entrance motion at capture, docs and full check

**Files:**
- Modify: `context.tsx`, `components.tsx` (`Stat`, `BarChart`), `echart.tsx`
- Modify: `skills/web-slides/references/slide-catalog.md`, `design-guide.md` and `review-checklist.md` in the same folder, `CHANGELOG.md`
- Test: `test/present.test.mjs`

**Interfaces:**
- Consumes: `SlideCtx.settled` (Task 2).
- Produces: `useSkipEntrance(): boolean` in `context.tsx`, true when the mode is not `present` or `settled` is true.

- [ ] **Step 1: Write the failing tests**

Add fixture slide `magic-c` after `magic-b`, with `transition: "magic"`: a `Stat` of 98 inside `<Magic id="kpi box">`, a two-bar `BarChart` in a 500px column, a two-node `C4Container` with one relation, a two-actor `Sequence`, and an `Appear at={1}`. Set `steps: 1`. In the rapid-keys test, update the expected end slide's id to `magic-c`.

- `"entrance motion is settled when a magic move captures the slide"`. Wrap `startViewTransition` to read the page right after the callback returns, then again after 1800ms. The Stat text, bar widths, title clip-path, C4 mask dash and sequence clip-paths are equal in both reads. The Stat reads `98`. The `at={1}` content has opacity `0` in both, then `1` after a click.
- `"a normal arrival still animates Stat and BarChart"`. Hash jump from `title` to `magic-c`: the Stat shows a value below 98 in at least one frame.

- [ ] **Step 2: Run them.** Expected: the capture test FAILS with Stat at 0 and bars too wide.

- [ ] **Step 3: Implement**

- `Stat` starts at `value` and skips the count-up when `useSkipEntrance()` is true.
- `BarChart` renders plain `rect` bars at their measured width when it is true. A zero-duration `motion.rect` is not enough: it first draws at the fallback width.
- `EChart` turns off its animation when it is true.
- `Appear` and the diagram masks already settle through `AnimatePresence initial={false}`. Change them only if the capture test shows otherwise.

- [ ] **Step 4: Run them.** Expected: PASS.

- [ ] **Step 5: Check by eye.** Freeze the A to B move at 60, 140 and 260ms. The box moves as one piece, `98%` is not doubled, and the two titles never overlap.

- [ ] **Step 6: Update docs**

- Slide catalog: `Magic` props, a two-slide example, the separate id for text, and "don't wrap `EChart` or `Mermaid`; they load late".
- Design guide: use `magic` only when the audience should follow one thing between two slides. It counts as one of the 2 or 3 transition kinds.
- Review checklist: the `magic-duplicate` rule.
- Changelog: an entry under `Unreleased`, creating the section if it is missing.

- [ ] **Step 7: Full check.** Every test file, in parallel groups, then `npm run verify` in the template on its own. Expected: all pass, and `git status` shows only intended files. The example deck is unchanged, so its screenshots, PDF and GIFs are not regenerated.

- [ ] **Step 8: Commit** `feat: settle entrance motion when a magic move arrives`
