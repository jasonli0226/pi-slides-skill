# Content and notes

How to write what the audience sees and what the presenter says. Read this when writing `content/deck.spec.yaml`. Draft takeaway titles, on-stage evidence, and speaker notes together, **before** choosing a layout.

Existing story rules in `design-guide.md` still apply: pyramid structure, full-sentence takeaway titles, one idea per slide, sourced figures, and about 40 words of body text on the stage. This guide is about splitting that story between the projected slide and the presenter's notes. It does not change the type scale, the 18px floor, or the YAML schema: per-slide `notes` stays optional there.

## Three kinds of "notes"

"Notes" already means three different things in this skill. Keep them distinct.

| Kind | Where | What it is | What it is not |
|---|---|---|---|
| Research notes | `research/notes.md` | The source log: ids, titles, publishers, dates, URLs, verbatim figures and quotes, access dates, and file:line pins for a real repo | Not spoken. Do not paste this file onto a slide or into speaker notes wholesale |
| Deck-level working notes | Root `notes` in `content/deck.spec.yaml` | Planning for the agent and the user: intent, constraints, open questions | Not presenter prompts. Not shown currently when the speaker presses **N** |
| Per-slide speaker notes | `notes` on each slide in the YAML, and `notes` on `defineSlide` | What the presenter says: explanation, examples, transitions, timing, exact wording, likely questions | Not a second copy of the title. Not the research log |

When this guide says "notes" after this table, it means **per-slide speaker notes**.

## Principles (with sources)

1. **Assertion, then evidence.** Each body slide opens with a sentence headline that states the takeaway, supported by visual evidence — a chart, diagram, photograph, or words arranged visually — not a topic phrase over a bullet list of the talk [1].
2. **One idea, at a glance.** Audiences cannot read a dense slide and listen at the same time. The projected slide is glance media: the takeaway should be graspable in a few seconds, then attention returns to the speaker [3]. If a slide needs two takeaways, make it two slides [3].
3. **Don't make a "slideument".** The projected deck is not also the handout. Filling the stage so the PDF can stand alone produces a document that is weak as a talk and weak as a leave-behind [4]. If the user needs a written leave-behind, say so and plan a separate document (or, later, a notes-page handout). Do not fatten the slides to compensate. Today's `npm run export:pdf` exports the visual slides only [2][4].
4. **Notes jog memory; they are not a script.** Prefer scannable prompts — keywords, exact figures, a transition — over paragraphs the speaker will read [5][6]. A full script is appropriate when the user asked for a scripted briefing or a notes-page handout, or when the occasion requires fixed wording (a formal statement, a legal or comms-approved text). Otherwise, don't write one [5].
5. **Put on the slide only what the room should see.** Put in the notes what the speaker must say, including secondary detail, caveats, and citations that would pull the slide down [2].

## On the slide (audience)

The slide carries the takeaway and the evidence:

- A full-sentence title (already required). Keep it to one idea, ideally with the number in the title.
- Supporting evidence: a chart, architecture or flow diagram, short comparison table, quote, or a tight set of cards or stats. Pick the component from `slide-catalog.md`, `chart-guide.md`, or `diagram-guide.md`.
- Sourced figures, or an honest `illustrative` label. Units and timeframes stay on the figure, as `design-guide.md` already requires.
- Enough whitespace to read from the room. Stay under about 40 words of body text; at most 5 bullets or 6 cards.

Don't use the slide as a teleprompter, a meeting handout, or a dump of `research/notes.md`. Don't repeat the spoken argument as bullets under the title.

## In the speaker notes (presenter)

The notes carry the spoken argument:

- The explanation of the evidence — what to point at, and what it means.
- An example or short anecdote, if it helps.
- Exact figures, quotes, or names that must be said precisely [5].
- A likely question, and the answer or caveat.
- A transition to the next slide, or a timing cue, where useful ("~90 seconds"; "next is the control that kept the gain").
- Why a figure is `illustrative`, when it is.

Write them as short, scannable lines the speaker can glance at during a natural pause (for example after a click step), not as prose to read aloud [5][6]. Title and `section` slides can stay light — a one-line cue is enough. Every other slide (agenda, results, architecture, closing, and the rest) should have notes.

If the user asked for a scripted briefing or a notes-page handout, richer notes are appropriate. Still don't move that prose onto the stage. A notes-page PDF leave-behind is later work; it is not what `export:pdf` produces today [2].

## Draft them together

Before you pick a layout recipe:

1. Write the takeaway title (the assertion).
2. Choose the on-stage evidence that proves it.
3. Write the speaker notes: what you will say that the slide does not show, plus exact figures, a likely question, and a transition or timing cue where useful.
4. Only then choose `layout` and the catalog components.

When you ask the user to approve `content/deck.spec.yaml`, include a **short notes summary**:

- Which body slides have speaker notes, and which (if any) are still empty.
- Whether the notes are scannable prompts, or a script because the user asked for one.
- Any illustrative caveats called out in the notes.
- Rough timing if the brief named a duration.

## Do / don't (technical talk)

Pitch these at a professional technical level (an IT or AI team briefing, not a general-audience keynote).

**Don't** — results slide as a slideument, with notes that add nothing:

```yaml
title: "Pilot Results"
body:
  - "We ran a six-week triage pilot across three regions."
  - "Median time fell from 40 minutes to 21 minutes (n=1,240)."
  - "The mean fell less because of a long tail."
  - "Two teams had not finished onboarding."
  - "We should roll out in Q1."
notes: "Talk about the pilot results."
```

The title is a label, the bullets are the talk, and the notes only restate the title.

**Do** — same claim, split correctly:

```yaml
title: "Ticket triage time fell 48% after the pilot."
# On stage: a cited before/after bar chart of median minutes;
# caption names units, timeframe, and n. Highlight the after bar.
notes: |
  Speak to the median, not the mean; the tail still exists.
  Say it precisely: forty minutes down to twenty-one; 48% is (40−21)/40.
  Expect "did the late teams drag the mean?" — yes; then return to the median.
  ~90 seconds. Next: the review gate that kept the gain from drifting.
```

**Don't** — architecture wall, notes empty or decorative:

```yaml
title: "System Architecture"
notes: "This is the architecture."
```

**Do** — one path, notes that explain honesty and the walk:

```yaml
title: "A single request walks the web app, gateway, orchestrator, and vector index."
# On stage: a path-walk diagram, not every box narrated.
notes: |
  Illustrative generic stack — not this repo; no file:line pins.
  Walk the happy path only; do not narrate every box.
  If asked about auth: it sits on the left rail; ownership is the next slide.
  Transition: once the path is clear, the question is who can change it.
```

## Review misses

Flag these in self-review (`review-checklist.md`) and as non-blockers in critique (`skills/slide-reviewer/references/critique-rubric.md`):

- Body slides with missing notes (title and section may be light or empty).
- Notes that add nothing beyond the title.
- Notes that are a word-for-word script, unless the user asked for a script or a notes-page handout.
- A missing transition or timing cue where it would help.
- Illustrative figures not explained in the notes.

## Sources

1. Michael Alley, Rethinking the Design of Presentation Slides: The Assertion-Evidence Structure — http://writing.engr.psu.edu/eye_presenting.pdf
2. Michael Alley, Creating Assertion-Evidence Handouts — https://www.assertion-evidence.com/handouts.html
3. Duarte, 4 tips and 1 tool that will help you perfect your slide design — https://www.duarte.com/blog/perfect-your-slide-design/
4. Garr Reynolds, Presentation Zen design tips (including “slideument”) — https://www.garrreynolds.com/design-tips
5. Andrew Dlugan, How to Use Notes in a Speech — https://sixminutes.dlugan.com/notes-speech/
6. Abertay University, Using Speaker Notes and Handouts — https://intranet.abertay.ac.uk/students/skills-hub/digital-skills/slide-design-academic-presentations/speaker-notes-handouts/
