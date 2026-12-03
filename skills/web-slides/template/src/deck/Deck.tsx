import { AnimatePresence, MotionConfig, motion, type TargetAndTransition } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SlideContext, markReadyCheck, type Mode } from "./context";
import type { DeckConfig, TransitionName } from "./types";

export const STAGE_W = 1920;
export const STAGE_H = 1080;

const params = new URLSearchParams(location.search);
/** The deck's URL mode. "presenter" is Deck-only: the slide previews inside it render with SlideContext mode "static". */
type DeckMode = Mode | "presenter";
const MODE: DeckMode = params.has("print") ? "print" : params.has("static") ? "static" : params.has("presenter") ? "presenter" : "present";
const PRESENTER_WINDOW = "pi-slides-presenter";

const transitions: Record<TransitionName, { initial: TargetAndTransition; animate: TargetAndTransition; exit: TargetAndTransition }> = {
  fade: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } },
  slide: { initial: { opacity: 0, x: 120 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -120 } },
  zoom: { initial: { opacity: 0, scale: 0.94 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 1.04 } },
  blur: {
    initial: { opacity: 0, filter: "blur(18px)" },
    animate: { opacity: 1, filter: "blur(0px)" },
    exit: { opacity: 0, filter: "blur(18px)" },
  },
  none: { initial: {}, animate: {}, exit: {} },
};

/** `#/slide/step` → position, clamped to the deck and to the slide's steps. */
function parseHash(slides: DeckConfig["slides"]) {
  const m = location.hash.match(/^#\/(\d+)(?:\/(\d+))?/);
  const index = m ? Math.min(Math.max(parseInt(m[1], 10) - 1, 0), slides.length - 1) : 0;
  const step = m && m[2] ? Math.min(parseInt(m[2], 10), slides[index].steps ?? 0) : 0;
  return { index, step };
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
  if (MODE === "presenter") return <PresenterDeck config={config} />;
  return <PresentDeck config={config} />;
}

/* ---------- print: every slide stacked, final state, no motion ---------- */
function PrintDeck({ config }: { config: DeckConfig }) {
  return (
    <MotionConfig transition={{ duration: 0 }} reducedMotion="always">
      {config.slides.map((s, i) => (
        <div className="print-page" key={s.id}>
          <SlideContext.Provider value={{ step: Infinity, mode: "print", index: i, total: config.slides.length }}>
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
      <SlideContext.Provider value={{ step, mode: "static", index, total: config.slides.length }}>
        <div className="stage" data-slide-id={s.id}>
          <s.Component />
        </div>
      </SlideContext.Provider>
    </MotionConfig>
  );
}

/* ---------- shared position: #/slide/step hash + BroadcastChannel sync between windows ---------- */
type SyncMsg = { type: "pos"; index: number; step: number } | { type: "hello" };

/** Opens (or focuses) the named presenter window. Must run inside a key/click handler so popup blockers allow it. */
function openPresenter() {
  const url = `${location.pathname}?presenter${location.hash}`;
  const w = window.open(url, PRESENTER_WINDOW, "popup,width=1360,height=860");
  w?.focus();
}

function useDeckPosition(slides: DeckConfig["slides"]) {
  const total = slides.length;
  const [pos, setPos] = useState(() => parseHash(slides));
  const posRef = useRef(pos);
  posRef.current = pos;
  const chan = useRef<BroadcastChannel | null>(null);
  const fromRemote = useRef<{ index: number; step: number } | null>(null);

  useEffect(() => {
    history.replaceState(null, "", `#/${pos.index + 1}${pos.step ? `/${pos.step}` : ""}`);
    // echo guard: a position that just arrived from the other window is not sent back
    const r = fromRemote.current;
    fromRemote.current = null;
    if (r && r.index === pos.index && r.step === pos.step) return;
    chan.current?.postMessage({ type: "pos", index: pos.index, step: pos.step } satisfies SyncMsg);
  }, [pos]);

  // a hand-edited URL (or back/forward) moves the deck; replaceState above does not fire this
  useEffect(() => {
    const onHash = () => setPos(parseHash(slides));
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, [slides]);

  // same-origin sync, scoped to this deck's path so two decks on one origin do not cross-talk
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const c = new BroadcastChannel(`pi-slides:${location.pathname}`);
    chan.current = c;
    c.onmessage = (e: MessageEvent<SyncMsg>) => {
      const m = e.data;
      if (m.type === "hello") {
        c.postMessage({ type: "pos", ...posRef.current } satisfies SyncMsg);
      } else if (m.type === "pos") {
        const index = Math.min(Math.max(m.index | 0, 0), total - 1);
        const step = Math.min(Math.max(m.step | 0, 0), slides[index].steps ?? 0);
        const cur = posRef.current;
        if (cur.index === index && cur.step === step) return;
        fromRemote.current = { index, step };
        setPos({ index, step });
      }
    };
    c.postMessage({ type: "hello" } satisfies SyncMsg); // a window opened late learns where the other one is
    return () => { c.close(); chan.current = null; };
  }, [slides, total]);

  const next = useCallback(() => {
    setPos((p) => {
      const max = slides[p.index].steps ?? 0;
      if (p.step < max) return { index: p.index, step: p.step + 1 };
      if (p.index < total - 1) return { index: p.index + 1, step: 0 };
      return p;
    });
  }, [slides, total]);

  const prev = useCallback(() => {
    setPos((p) => {
      if (p.step > 0) return { index: p.index, step: p.step - 1 };
      if (p.index > 0) return { index: p.index - 1, step: slides[p.index - 1].steps ?? 0 };
      return p;
    });
  }, [slides]);

  return { pos, setPos, next, prev };
}

/* ---------- present: keyboard/click navigation, transitions, notes, overview ---------- */
function PresentDeck({ config }: { config: DeckConfig }) {
  const { slides } = config;
  const total = slides.length;
  const [showNotes, setShowNotes] = useState(false);
  const [overview, setOverview] = useState(false);
  const scale = useStageScale(true);
  const { pos: { index, step }, setPos, next, prev } = useDeckPosition(slides);
  const slide = slides[index];
  const maxStep = slide.steps ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts (Ctrl+F, Cmd+N, …) alone
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === "Home") setPos({ index: 0, step: 0 });
      else if (e.key === "End") setPos({ index: total - 1, step: 0 });
      else if (e.key.toLowerCase() === "n") setShowNotes((v) => !v);
      else if (e.key.toLowerCase() === "p") openPresenter();
      else if (e.key.toLowerCase() === "o" || e.key === "Escape") setOverview((v) => !v);
      else if (e.key.toLowerCase() === "f") document.documentElement.requestFullscreen?.();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [next, prev, total]);

  const t = transitions[slide.transition ?? config.transition ?? "fade"];
  const ctx = useMemo(() => ({ step, mode: "present" as const, index, total }), [step, index, total]);

  if (overview) {
    return (
      <div className="overview">
        {slides.map((s, i) => (
          <button key={s.id} className={`overview-item ${i === index ? "is-current" : ""}`}
            onClick={() => { setPos({ index: i, step: 0 }); setOverview(false); }}>
            <div className="overview-thumb">
              <MotionConfig transition={{ duration: 0 }}>
                <SlideContext.Provider value={{ step: Infinity, mode: "static", index: i, total }}>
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
      <div className="viewport" onClick={(e) => (e.clientX > innerWidth / 3 ? next() : prev())}>
        <div className="stage-scaler" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={slide.id} className="stage" data-slide-id={slide.id}
              initial={t.initial} animate={t.animate} exit={t.exit}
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
            <p className="notes-text">{slide.notes || "No notes."}</p>
            <small>←/→ navigate · O overview · N notes · P presenter · F fullscreen</small>
          </aside>
        )}
      </div>
    </MotionConfig>
  );
}

/* ---------- presenter: speaker-only window (?presenter), kept in step with the audience window ---------- */
function Preview({ config, index, step }: { config: DeckConfig; index: number; step: number }) {
  const s = config.slides[index];
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => setScale(Math.min(el.clientWidth / STAGE_W, el.clientHeight / STAGE_H) || 0);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="pv-frame" ref={box}>
      <div className="pv-scaler" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
        <MotionConfig transition={{ duration: 0 }} reducedMotion="always">
          <SlideContext.Provider value={{ step, mode: "static", index, total: config.slides.length }}>
            <div className="stage" data-slide-id={s.id} style={{ transform: `scale(${scale})`, transformOrigin: "0 0" }}>
              <s.Component />
            </div>
          </SlideContext.Provider>
        </MotionConfig>
      </div>
    </div>
  );
}

const fmt = (ms: number) => {
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
};

function PresenterTimer() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const t0 = useRef(Date.now());
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed(Date.now() - t0.current), 250);
    return () => clearInterval(id);
  }, [running]);
  return (
    <div className="pv-timer" aria-label="Elapsed time">
      <span className="pv-time" data-running={running}>{fmt(elapsed)}</span>
      <button onClick={() => setRunning((r) => {
        if (!r) t0.current = Date.now() - elapsedRef.current; // resume from the displayed elapsed
        return !r;
      })}>{running ? "Pause" : "Resume"}</button>
      <button onClick={() => { t0.current = Date.now(); setElapsed(0); }}>Reset</button>
    </div>
  );
}

function PresenterDeck({ config }: { config: DeckConfig }) {
  const { slides } = config;
  const total = slides.length;
  const { pos: { index, step }, setPos, next, prev } = useDeckPosition(slides);
  const slide = slides[index];
  const maxStep = slide.steps ?? 0;
  // next step of this slide if there is one, otherwise the next slide at step 0; null at the very end
  const upcoming = step < maxStep ? { index, step: step + 1, kind: "step" as const }
    : index < total - 1 ? { index: index + 1, step: 0, kind: "slide" as const } : null;

  useEffect(() => {
    document.title = `Presenter · ${config.title}`;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.tagName === "BUTTON" && e.key === " ") return;
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === "Home") setPos({ index: 0, step: 0 });
      else if (e.key === "End") setPos({ index: total - 1, step: 0 });
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [next, prev, setPos, total, config.title]);

  return (
    <div className="presenter">
      <section className="pv-current">
        <header className="pv-head">
          <strong>{index + 1}/{total} · {slide.id}</strong>
          {maxStep > 0 && <span>step {step}/{maxStep}</span>}
        </header>
        <Preview config={config} index={index} step={step} />
      </section>
      <section className="pv-side">
        <PresenterTimer />
        <div className="pv-next">
          <header className="pv-head">
            <strong>{upcoming ? (upcoming.kind === "step" ? `Next step · ${upcoming.step}/${maxStep}` : `Next slide · ${upcoming.index + 1}/${total}`) : "Next"}</strong>
          </header>
          {upcoming ? <Preview config={config} index={upcoming.index} step={upcoming.step} />
            : <div className="pv-frame pv-end"><span>End of deck</span></div>}
        </div>
      </section>
      <section className="pv-notes">
        <header className="pv-head"><strong>Notes</strong></header>
        <p className="notes-text">{slide.notes || "No notes."}</p>
        <small className="pv-hint">←/→ navigate · Home/End · moves the audience window too</small>
      </section>
    </div>
  );
}
