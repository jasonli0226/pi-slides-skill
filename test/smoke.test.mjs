// Scaffold smoke test: new-deck.mjs + watch-outline.mjs must produce a deck that
// type-checks and builds, even when titles and bullets contain JSX/JS-special characters.
// Runs plain Node (no pi needed). Needs network or an npm cache for `npm ci`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { npm, run, scaffold, template, tryRun } from "./helpers.mjs";

const TRICKY = `Our "pilot" cut {cost} by $5M <fast> & \`tidy\` \\ done.`;

test("scaffolded deck with tricky title and outline type-checks and builds", { timeout: 300_000 }, (t) => {
  const deck = scaffold(t, ["--title", TRICKY, "--theme", "paper"], { install: true });
  writeFileSync(join(deck, "content/deck.outline.md"),
    `# Smoke\nTheme: paper\n\n## intro | Kicker "quoted" {x}\nTakeaway: ${TRICKY}\n- costs < $2M and {braces}\n- a "quote" \`tick\` \\ slash\n`);
  run(process.execPath, ["scripts/watch-outline.mjs"], deck);

  // Wire the outline stubs in the way SKILL.md tells agents to: uncomment the two lines.
  const idx = join(deck, "src/slides/index.ts");
  writeFileSync(idx, readFileSync(idx, "utf8").replace("// import { outlineSlides }", "import { outlineSlides }").replace("// ...outlineSlides,", "...outlineSlides,"));

  run(npm, ["run", "typecheck"], deck);
  run(npm, ["run", "build"], deck);

  // Text must survive verbatim (no stray backslashes) in the built bundle.
  const js = run("sh", ["-c", "cat dist/assets/*.js"], deck);
  for (const s of [`by $5M`, `costs < $2M`, `{braces}`]) assert.ok(js.includes(s), `bundle is missing ${JSON.stringify(s)}`);
  assert.ok(!js.includes("\\\\$5M"), "bundle contains an escaped \\$");
});

test("verify script type-checks before building", () => {
  const pkg = JSON.parse(readFileSync(join(template, "package.json"), "utf8"));
  assert.match(pkg.scripts.verify, /npm run typecheck/);
});

test("spec stubs reach the deck without editing index.ts, and review fails until they are locked", { timeout: 300_000 }, (t) => {
  const deck = scaffold(t, ["--title", "Our pilot cut triage time in half."], { install: true });
  const specPath = join(deck, "content/deck.spec.yaml");
  const writeSpec = (approved, status) => writeFileSync(specPath, `title: Pilot
theme: midnight
approved: ${approved}
version: 1
slides:
  - { n: 1, id: title, type: title, title: "Our pilot cut triage time in half.", layout: layout-stack, status: locked }
  - { n: 2, id: rollout, type: content, title: "We should roll out to every region.", layout: layout-stack, status: ${status}, body: [Start with two regions] }
`);
  const review = (...args) => {
    const r = tryRun(process.execPath, ["scripts/review.mjs", ...args], deck);
    const report = JSON.parse(readFileSync(join(deck, "review/report.json"), "utf8"));
    return { ...r, ids: report.slides.map((s) => s.id), stubs: report.deckIssues.filter((x) => x.rule === "stub-slide") };
  };

  // A stub that never reached the build (`npm run spec` not run) must fail too.
  writeSpec(false, "stub");
  const missing = review();
  assert.deepEqual(missing.ids, ["title"], missing.out);
  assert.deepEqual(missing.stubs.map((x) => [x.slide, x.id, x.level]), [[0, "rollout", "error"]], missing.out);
  assert.equal(missing.status, 1, missing.out);

  // Unapproved (the user waived the gate) must not hide an unfinished stub either.
  for (const approved of [true, false]) {
    writeSpec(approved, "stub");
    run(process.execPath, ["scripts/spec.mjs"], deck);
    const r = review();
    assert.deepEqual(r.ids, ["title", "rollout"], r.out);
    assert.deepEqual(r.stubs.map((x) => [x.slide, x.id, x.level]), [[2, "rollout", "error"]], r.out);
    assert.equal(r.status, 1, r.out);
  }

  // Promote: move the stub into its own file, register it, lock it.
  const generated = readFileSync(join(deck, "src/slides/generated/from-spec.tsx"), "utf8");
  writeFileSync(join(deck, "src/slides/02-rollout.tsx"), generated
    .replaceAll("../../deck/", "../deck/")
    .replace(/export const specSlides[\s\S]*$/, "export default s0;\n"));
  const idx = join(deck, "src/slides/index.ts");
  writeFileSync(idx, readFileSync(idx, "utf8")
    .replace('import title from "./01-title";', 'import title from "./01-title";\nimport rollout from "./02-rollout";')
    .replace("    title,\n", "    title,\n    rollout,\n"));
  writeSpec(true, "locked");
  run(process.execPath, ["scripts/spec.mjs"], deck);
  run(npm, ["run", "typecheck"], deck);
  const r = review();
  assert.deepEqual(r.ids, ["title", "rollout"], r.out);
  assert.deepEqual(r.stubs, [], r.out);
});
