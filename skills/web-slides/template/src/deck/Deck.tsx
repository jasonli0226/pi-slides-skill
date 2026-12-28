import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SlideContext, markReadyCheck, type Mode } from "./context";
import { canMagicMove, runMagicMove } from "./magic";
import type { DeckConfig, TransitionName } from "./types";

export const STAGE_W = 1920;
export const STAGE_H = 1080;

const params = new URLSearchParams(location.search);
const MODE: Mode = params.has("print") ? "print" : params.has("static") ? "static" : "present";

/** 1 = moving forward through the deck, -1 = moving back. */
type Direction = 1 | -1;
const SLIDE_SHIFT = 120;

const FADE: Variants = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

const transitions: Record<TransitionName, Variants> = {
  fade: FADE,
  slide: {
    initial: (dir: Direction) => ({ opacity: 0, x: SLIDE_SHIFT * dir }),
    animate: { opacity: 1, x: 0 },
    exit: (dir: Direction) => ({ opacity: 0, x: -SLIDE_SHIFT * dir }),
  },
  zoom: { initial: { opacity: 0, scale: 0.94 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 1.04 } },
  blur: {
    initial: { opacity: 0, filter: "blur(18px)" },
    animate: { opacity: 1, filter: "blur(0px)" },
    exit: { opacity: 0, filter: "blur(18px)" },
  },
  none: { initial: {}, animate: {}, exit: {} },
  // Fallback when a magic move cannot run: not a neighbour, reduced motion, or no browser support.
  magic: FADE,
};

/** `#/slide/step` → position, clamped to the deck and to the slide's steps. */
function parseHash(slides: DeckConfig["slides"]) {
  const m = location.hash.match(/^#\/(\d+)(?:\/(\d+))?/);
  const index = m ? Math.min(Math.max(parseInt(m[1], 10) - 1, 0), slides.length - 1) : 0;
  const step = m && m[2] ? Math.min(parseInt(m[2], 10), slides[index].steps ?? 0) : 0;
  return { index, step };
}

type Pos = { index: number; step: number; dir: Direction };

/** The left third of the window goes back, the rest goes forward. */
const isForwardClick = (x: number) => x > innerWidth / 3;

/** Position after a move. Staying on the same slide keeps the last direction. */
function moveTo(p: Pos, index: number, step: number): Pos {
  return { index, step, dir: index === p.index ? p.dir : index > p.index ? 1 : -1 };
}

/** `swap` counts magic moves; `settled` is true on a slide that arrived by one, until the deck leaves it. */
type View = Pos & { swap: number; settled: boolean };

/** `transition: "magic"` covers the move between that slide and the one before it, in both directions. */
function isMagicPair(config: DeckConfig, from: number, to: number): boolean {
  if (Math.abs(from - to) !== 1) return false;
  return (config.slides[Math.max(from, to)].transition ?? config.transition) === "magic";
}

function useStageScale(enabled: boolean) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    if (!enabled) return;
    const fit = () => setScale(Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [enabled]);
  return scale;
}

export function Deck({ config }: { config: DeckConfig }) {
  const { slides } = config;
  const total = slides.length;

  useEffect(() => {
    document.title = config.title;
    document.documentElement.dataset.theme = config.theme;
    document.documentElement.dataset.mode = MODE;
    (window as unknown as { __DECK__: unknown }).__DECK__ = {
      title: config.title,
      theme: config.theme,
      slides: slides.map((s) => ({ id: s.id, steps: s.steps ?? 0, notes: s.notes ?? "" })),
    };
    markReadyCheck();
  }, [config, slides]);

  if (MODE === "print") return <PrintDeck config={config} />;
  if (MODE === "static") return <StaticSlide config={config} />;
  return <PresentDeck config={config} />;
}

/* ---------- print: every slide stacked, final state, no motion ---------- */
function PrintDeck({ config }: { config: DeckConfig }) {
  return (
    <MotionConfig transition={{ duration: 0 }} reducedMotion="always">
      {config.slides.map((s, i) => (
        <div className="print-page" key={s.id}>
          <SlideContext.Provider value={{ step: Infinity, mode: "print", index: i, total: config.slides.length, settled: false }}>
            <div className="stage" data-slide-id={s.id}>
              <s.Component />
            </div>
          </SlideContext.Provider>
        </div>
      ))}
    </MotionConfig>
  );
}

/* ---------- static: one slide at a given step, for screenshots ---------- */
function StaticSlide({ config }: { config: DeckConfig }) {
  const index = Math.max(0, Math.min(parseInt(params.get("slide") ?? "1", 10) - 1, config.slides.length - 1));
  const s = config.slides[index];
  const stepParam = params.get("step");
  const step = stepParam === null || stepParam === "final" ? Infinity : parseInt(stepParam, 10);
  return (
    <MotionConfig transition={{ duration: 0 }} reducedMotion="always">
      <SlideContext.Provider value={{ step, mode: "static", index, total: config.slides.length, settled: false }}>
        <div className="stage" data-slide-id={s.id}>
          <s.Component />
        </div>
      </SlideContext.Provider>
    </MotionConfig>
  );
}

/* ---------- present: keyboard/click navigation, transitions, notes, overview ---------- */
function PresentDeck({ config }: { config: DeckConfig }) {
  const { slides } = config;
  const total = slides.length;
  const [view, setView] = useState<View>(() => ({ ...parseHash(slides), dir: 1, swap: 0, settled: false }));
  const { index, step, dir, swap, settled } = view;
  const latest = useRef(view);
  const [showNotes, setShowNotes] = useState(false);
  const [overview, setOverview] = useState(false);
  const scale = useStageScale(true);
  const slide = slides[index];
  const maxStep = slide.steps ?? 0;

  const setPos = useCallback((move: (p: Pos) => Pos) => {
    const from = latest.current;
    const to = move(from);
    const magic = !overview && isMagicPair(config, from.index, to.index) && canMagicMove();
    latest.current = {
      ...to,
      swap: magic ? from.swap + 1 : from.swap,
      settled: to.index === from.index ? from.settled : magic,
    };
    // Read the ref, not a captured value: keys pressed before the browser runs this must not be overwritten.
    const commit = () => setView(latest.current);
    if (magic) runMagicMove(commit);
    else commit();
  }, [config, overview]);

  useEffect(() => {
    history.replaceState(null, "", `#/${index + 1}${step ? `/${step}` : ""}`);
  }, [index, step]);

  // a hand-edited URL (or back/forward) moves the deck; replaceState above does not fire this
  useEffect(() => {
    const onHash = () => {
      const target = parseHash(slides);
      setPos((p) => moveTo(p, target.index, target.step));
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, [slides, setPos]);

  const next = useCallback(() => {
    setPos((p) => {
      const max = slides[p.index].steps ?? 0;
      if (p.step < max) return moveTo(p, p.index, p.step + 1);
      if (p.index < total - 1) return moveTo(p, p.index + 1, 0);
      return p;
    });
  }, [slides, total, setPos]);

  const prev = useCallback(() => {
    setPos((p) => {
      if (p.step > 0) return moveTo(p, p.index, p.step - 1);
      if (p.index > 0) return moveTo(p, p.index - 1, slides[p.index - 1].steps ?? 0);
      return p;
    });
  }, [slides, setPos]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts (Ctrl+F, Cmd+N, …) alone
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === "Home") setPos((p) => moveTo(p, 0, 0));
      else if (e.key === "End") setPos((p) => moveTo(p, total - 1, 0));
      else if (e.key.toLowerCase() === "n") setShowNotes((v) => !v);
      else if (e.key.toLowerCase() === "o" || e.key === "Escape") setOverview((v) => !v);
      else if (e.key.toLowerCase() === "f") document.documentElement.requestFullscreen?.();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [next, prev, total, setPos]);

  // During a magic move the browser sends clicks to <html> instead of the slide or the notes panel.
  useEffect(() => {
    const onRootClick = (e: MouseEvent) => {
      if (e.target !== document.documentElement) return;
      const notes = document.querySelector(".notes")?.getBoundingClientRect();
      if (notes && e.clientX >= notes.left && e.clientX <= notes.right && e.clientY >= notes.top && e.clientY <= notes.bottom) return;
      if (isForwardClick(e.clientX)) next(); else prev();
    };
    addEventListener("click", onRootClick);
    return () => removeEventListener("click", onRootClick);
  }, [next, prev]);

  const t = transitions[slide.transition ?? config.transition ?? "fade"];
  const ctx = useMemo(() => ({ step, mode: "present" as const, index, total, settled }), [step, index, total, settled]);

  if (overview) {
    return (
      <div className="overview">
        {slides.map((s, i) => (
          <button key={s.id} className={`overview-item ${i === index ? "is-current" : ""}`}
            onClick={() => { setPos((p) => moveTo(p, i, 0)); setOverview(false); }}>
            <div className="overview-thumb">
              <MotionConfig transition={{ duration: 0 }}>
                <SlideContext.Provider value={{ step: Infinity, mode: "static", index: i, total, settled: false }}>
                  <div className="stage"><s.Component /></div>
                </SlideContext.Provider>
              </MotionConfig>
            </div>
            <span>{i + 1}. {s.id}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="viewport" onClick={(e) => (isForwardClick(e.clientX) ? next() : prev())}>
        <div className="stage-scaler" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
          {/* A new key per magic move swaps the slide at once, with entrance motion already finished. */}
          {/* custom goes on both: an exiting slide keeps its old props and only sees AnimatePresence's value */}
          <AnimatePresence key={swap} mode="wait" initial={false} custom={dir}>
            <motion.div key={slide.id} className="stage" data-slide-id={slide.id}
              custom={dir} variants={t} initial="initial" animate="animate" exit="exit"
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
              <SlideContext.Provider value={ctx}>
                <slide.Component />
              </SlideContext.Provider>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="progress" style={{ width: `${((index + (maxStep ? step / (maxStep + 1) : 0) + 1) / total) * 100}%` }} />
        {showNotes && (
          <aside className="notes" onClick={(e) => e.stopPropagation()}>
            <strong>{index + 1}/{total} · {slide.id}{maxStep ? ` · step ${step}/${maxStep}` : ""}</strong>
            <p>{slide.notes || "No notes."}</p>
            <small>←/→ navigate · O overview · N notes · F fullscreen</small>
          </aside>
        )}
      </div>
    </MotionConfig>
  );
}
