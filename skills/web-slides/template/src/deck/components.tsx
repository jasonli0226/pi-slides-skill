import { animate, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ShownContext, reportError, useAsyncTask, useIsStatic, useSkipEntrance, useSlide } from "./context";
import { Magic } from "./magic";
import type { SlideKind, SourceRef } from "./types";

/* ============================ motion primitives ============================ */

export type AppearVariant = "up" | "fade" | "scale" | "blur" | "left" | "right" | "rise" | "wipe" | "wipe-rev";
const WIPE_OPEN = "inset(-50% -1920px -50% -1920px)";
const variants: Record<AppearVariant, Variants> = {
  up: { hidden: { opacity: 0, y: 32 }, shown: { opacity: 1, y: 0 } },
  fade: { hidden: { opacity: 0 }, shown: { opacity: 1 } },
  scale: { hidden: { opacity: 0, scale: 0.92 }, shown: { opacity: 1, scale: 1 } },
  blur: { hidden: { opacity: 0, filter: "blur(12px)" }, shown: { opacity: 1, filter: "blur(0px)" } },
  left: { hidden: { opacity: 0, x: -48 }, shown: { opacity: 1, x: 0 } },
  right: { hidden: { opacity: 0, x: 48 }, shown: { opacity: 1, x: 0 } },
  // clip-path moves with the element, so the shift and the bottom inset change together to keep the mask
  // edge still. `transform` (not `y`) so both run on the same browser animation clock. The 24px bleed
  // leaves room for descenders without reaching the subtitle; the sides stay open for long words.
  rise: {
    hidden: { transform: "translateY(calc(100% + 24px))", clipPath: "inset(-24px -1920px 100% -1920px)" },
    shown: { transform: "translateY(calc(0% + 0px))", clipPath: "inset(-24px -1920px -24px -1920px)" },
  },
  // The 20% side bleed covers arrowheads and most labels while wiping. Hidden closes past it (120%), and
  // transitionEnd opens the sides fully so an extra-long label is never cut once settled. No opacity here,
  // so state classes such as .is-dim still apply.
  wipe: {
    hidden: { clipPath: "inset(-50% 120% -50% -20%)" },
    shown: { clipPath: "inset(-50% -20% -50% -20%)", transitionEnd: { clipPath: WIPE_OPEN } },
  },
  "wipe-rev": {
    hidden: { clipPath: "inset(-50% -20% -50% 120%)" },
    shown: { clipPath: "inset(-50% -20% -50% -20%)", transitionEnd: { clipPath: WIPE_OPEN } },
  },
};
/** Variants that reveal with clip-path, which `reducedMotion="user"` does not switch off. */
const MASKED_VARIANTS: ReadonlySet<AppearVariant> = new Set<AppearVariant>(["rise", "wipe", "wipe-rev"]);

/** Motion restraint from the theme (`--motion-scale`, 0.4–1.4). Read once per page. */
let _motionScale: number | undefined;
export function motionScale(): number {
  if (_motionScale !== undefined) return _motionScale;
  const v = typeof document === "undefined" ? NaN : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--motion-scale"));
  _motionScale = Number.isFinite(v) ? Math.min(1.4, Math.max(0.4, v)) : 1;
  return _motionScale;
}

/** True when masked reveals and line drawing must show their final state at once. */
export function useInstantMotion(): boolean {
  const isStatic = useIsStatic();
  const reduced = useReducedMotion();
  return isStatic || Boolean(reduced);
}

/** Reveal children. `at` = click step that shows it (0 = on slide enter). */
export function Appear({ at = 0, variant = "up", delay = 0, className, style, children }: {
  at?: number; variant?: AppearVariant; delay?: number; className?: string; style?: CSSProperties; children: ReactNode;
}) {
  const { step } = useSlide();
  const isStatic = useIsStatic();
  const skipMask = useInstantMotion() && MASKED_VARIANTS.has(variant);
  const instant = isStatic || skipMask;
  const shown = step >= at;
  const parentShown = useContext(ShownContext);
  return (
    <motion.div className={className} style={style} variants={variants[skipMask ? "fade" : variant]}
      initial={instant ? (shown ? "shown" : "hidden") : "hidden"} animate={shown ? "shown" : "hidden"}
      transition={{ duration: instant ? 0 : 0.6 * motionScale(), delay: instant ? 0 : delay * motionScale(), ease: [0.22, 1, 0.36, 1] }}>
      <ShownContext.Provider value={shown && parentShown}>{children}</ShownContext.Provider>
    </motion.div>
  );
}

/** Reveal a list of items: on enter with a stagger, or one per click when `stepwise`. */
export function Stagger({ items, stepwise = false, startAt = 1, gap = 0.08, variant = "up", className, style }: {
  items: ReactNode[]; stepwise?: boolean; startAt?: number; gap?: number; variant?: AppearVariant;
  className?: string; style?: CSSProperties;
}) {
  return (
    <div className={className} style={style}>
      {items.map((item, i) => (
        <Appear key={i} at={stepwise ? startAt + i : 0} delay={stepwise ? 0 : 0.15 + i * gap} variant={variant}>
          {item}
        </Appear>
      ))}
    </div>
  );
}

/* ================================ citations ================================ */

const SourcesContext = createContext<SourceRef[]>([]);

/** Inline citation marker. `id` must be one of the slide's `sources`. */
export function Cite({ id }: { id: string }) {
  const sources = useContext(SourcesContext);
  const n = sources.findIndex((s) => s.id === id);
  return (
    <sup className="cite" data-cite={id} data-cite-missing={n < 0 ? "true" : undefined}>
      [{n < 0 ? "?" : n + 1}]
    </sup>
  );
}

/** Wrap any figure (number, chart, claim) that needs a source. Lint fails if `cite` is missing. */
export function FigureMark({ cite, illustrative }: { cite?: string; illustrative?: boolean }) {
  if (illustrative) return <span className="illustrative">Illustrative</span>;
  if (!cite) return <span data-uncited="true" />;
  return <Cite id={cite} />;
}

/* ================================ backgrounds ============================= */

export type BackgroundName = "aurora" | "grid" | "spotlight" | "plain";

export function Background({ name = "grid" }: { name?: BackgroundName }) {
  const isStatic = useIsStatic();
  if (name === "plain") return null;
  return (
    <div className={`bg bg-${name}`} aria-hidden>
      {name === "aurora" && (
        <>
          <motion.div className="blob blob-1" animate={isStatic ? undefined : { x: [0, 80, -40, 0], y: [0, -60, 40, 0] }}
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }} />
          <motion.div className="blob blob-2" animate={isStatic ? undefined : { x: [0, -90, 50, 0], y: [0, 50, -30, 0] }}
            transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }} />
          <motion.div className="blob blob-3" animate={isStatic ? undefined : { x: [0, 40, -60, 0], y: [0, 30, 60, 0] }}
            transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }} />
        </>
      )}
      <div className="bg-grain" />
    </div>
  );
}

/* ================================ slide frame ============================= */

export type TitleBackdrop = {
  src: string;
  /** required unless decorative */
  alt?: string;
  /** ornamental full-bleed plate: empty alt, no cite */
  decorative?: boolean;
  fit?: "cover" | "contain";
};

/** Scrim over a title hero plate: light (white/soft) for photos; dark for aurora-only dark themes. */
export type TitleScrim = "light" | "dark" | "auto";

/** Full-bleed title recipe: left copy column, optional photo plate, soft left scrim (not centered). */
export function SlideFrame({ kind = "content", kicker, title, subtitle, sources = [], background = "grid",
  footer = true, center = false, hero = false, backdrop, scrim = "auto", heroLabel, children }: {
  kind?: SlideKind; kicker?: string; title: string; subtitle?: ReactNode; sources?: SourceRef[];
  background?: BackgroundName; footer?: boolean; center?: boolean;
  /** Left-aligned title hero (auto for kind=title when not center). */
  hero?: boolean;
  /** Full-bleed image behind the title; implies hero layout + scrim. Prefer real photos in public/media. */
  backdrop?: TitleBackdrop;
  /** Left gradient for readability. auto = light when backdrop set, else dark. */
  scrim?: TitleScrim;
  /** Small uppercase label pinned bottom-left on title heroes (e.g. "PROPOSAL FOR DISCUSSION"). */
  heroLabel?: string;
  children?: ReactNode;
}) {
  const { index, total } = useSlide();
  // Lets a magic move swap the two titles one after the other instead of cross-fading them (see deck.css).
  const titleStyle = useIsStatic() ? undefined : { viewTransitionName: "deck-title" };
  const isHero = Boolean(hero || backdrop || (kind === "title" && !center));
  const fit = backdrop?.fit ?? "cover";
  const scrimMode: "light" | "dark" =
    scrim === "auto" ? (backdrop ? "light" : "dark") : scrim;
  return (
    <SourcesContext.Provider value={sources}>
      <section
        className={`frame frame-${kind} ${center ? "frame-center" : ""} ${isHero ? "frame-title-hero" : ""}`}
        data-kind={kind}
        data-title={title}
        data-hero={isHero ? "true" : undefined}
        data-scrim={isHero ? scrimMode : undefined}
      >
        <Background name={background} />
        {backdrop && (
          <div className="title-backdrop" aria-hidden={backdrop.decorative ? true : undefined}>
            {backdrop.decorative
              ? <img src={backdrop.src} alt="" data-decorative="true" className={`fit-${fit}`} loading="eager" decoding="async" />
              : <img src={backdrop.src} alt={backdrop.alt ?? ""} className={`fit-${fit}`} loading="eager" decoding="async" />}
          </div>
        )}
        {isHero && <div className={`title-scrim title-scrim-${scrimMode}`} aria-hidden />}
        <header className="frame-header">
          {kicker && <Appear variant="fade"><div className="kicker">{kicker}</div></Appear>}
          <Appear variant="rise" delay={0.05}>
            {kind === "title" ? <h1 className="hero-title" style={titleStyle}>{title}</h1> : <h2 className="slide-title" style={titleStyle}>{title}</h2>}
          </Appear>
          {subtitle && <Appear variant="up" delay={0.15}><p className="subtitle">{subtitle}</p></Appear>}
        </header>
        <div className="frame-body">{children}</div>
        {heroLabel && (
          <div className="title-hero-label" aria-hidden={false}>
            <Appear variant="fade" delay={0.2}><span>{heroLabel}</span></Appear>
          </div>
        )}
        {footer && (
          <footer className="frame-footer">
            <div className="sources">
              {sources.length > 0 && (
                <>
                  <span className="sources-label">Sources</span>
                  {sources.map((s, i) => (
                    <span key={s.id} className="source">[{i + 1}] {s.label}</span>
                  ))}
                </>
              )}
            </div>
            <div className="page-no">{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</div>
          </footer>
        )}
      </section>
    </SourcesContext.Provider>
  );
}

/* ================================ building blocks ========================= */

/** The only way to place an icon: one icon set (lucide), one stroke, sizes from a fixed scale. */
export function Icon({ icon: I, size = "md", tone = "accent" }: {
  icon: LucideIcon; size?: "sm" | "md" | "lg" | "xl"; tone?: "accent" | "accent-2" | "accent-3" | "muted" | "text";
}) {
  const px = { sm: 28, md: 40, lg: 56, xl: 88 }[size];
  return (
    <span className={`icon icon-${size} tone-${tone}`}>
      <I size={px} strokeWidth={1.75} absoluteStrokeWidth />
    </span>
  );
}

export function Card({ icon, title, children, tone = "accent", highlight = false, className = "" }: {
  icon?: LucideIcon; title: ReactNode; children?: ReactNode; tone?: "accent" | "accent-2" | "accent-3";
  highlight?: boolean; className?: string;
}) {
  return (
    <div className={`card ${highlight ? "card-highlight" : ""} ${className}`}>
      {icon && <Icon icon={icon} tone={tone} />}
      <div className="card-title">{title}</div>
      {children && <div className="card-body">{children}</div>}
    </div>
  );
}

export function Pill({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "accent-2" | "accent-3" | "warning" | "danger" }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

/** Big animated number. Must carry `cite` (or `illustrative`). */
export function Stat({ value, decimals = 0, prefix = "", suffix = "", label, cite, illustrative, size = "lg", magic }: {
  value: number; decimals?: number; prefix?: string; suffix?: string; label: ReactNode;
  cite?: string; illustrative?: boolean; size?: "md" | "lg" | "xl";
  /** `Magic` id for the number alone. Wrapping a whole Stat in `Magic` stretches it, because it fills its container. */
  magic?: string;
}) {
  const skip = useSkipEntrance();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(skip ? value : 0);
  useEffect(() => {
    if (skip || !inView) { if (skip) setShown(value); return; }
    const c = animate(0, value, { duration: 1.4, ease: [0.22, 1, 0.36, 1], onUpdate: setShown });
    return () => c.stop();
  }, [inView, skip, value]);
  const number = `${prefix}${shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  return (
    <div className={`stat stat-${size}`} ref={ref} data-figure="stat">
      <div className="stat-value">
        {magic ? <Magic as="span" id={magic} className="stat-number">{number}</Magic> : number}
        <FigureMark cite={cite} illustrative={illustrative} />
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

/** Cap bar thickness and row gaps so bars read as one group; leftover height stays below the last bar. */
export function barChartRowLayout(height: number, n: number) {
  const count = Math.max(1, n);
  const MAX_BAR = count <= 4 ? 84 : 64, MIN_BAR = 28, MIN_GAP = 20, MIN_PAD = 8;
  const MAX_GAP = Math.round(MAX_BAR * 0.85);
  if (height <= 0) {
    return { barH: MAX_BAR, gap: 36, pad: 12 };
  }
  if (count === 1) {
    const barH = Math.min(MAX_BAR, Math.max(MIN_BAR, height - 2 * MIN_PAD));
    return { barH, gap: 0, pad: Math.max(MIN_PAD, (height - barH) / 2) };
  }
  const extra = height - count * MAX_BAR;
  if (extra >= 2 * MIN_PAD + (count - 1) * MIN_GAP) {
    const pad = Math.max(MIN_PAD, Math.min(extra * 0.2, 96) / 2);
    return { barH: MAX_BAR, gap: Math.min(MAX_GAP, (extra - 2 * pad) / (count - 1)), pad };
  }
  const pad = MIN_PAD, gap = MIN_GAP;
  const barH = (height - 2 * pad - (count - 1) * gap) / count;
  if (barH >= MIN_BAR) return { barH, gap, pad };
  const tightPad = 4, tightGap = 8;
  return { barH: Math.max(MIN_BAR, (height - 2 * tightPad - (count - 1) * tightGap) / count), gap: tightGap, pad: tightPad };
}

/** Animated horizontal bar chart in plain SVG + motion, themed by tokens.
 *  Sized from the container box (not a width-only aspect ratio); bar thickness is capped. */
export function BarChart({ data, unit = "", cite, illustrative, max, highlight, decimals = 0 }: {
  data: { label: string; value: number }[]; unit?: string; cite?: string; illustrative?: boolean;
  max?: number; highlight?: number; decimals?: number;
}) {
  const skip = useSkipEntrance();
  const plotRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      setBox((prev) => (prev.w === w && prev.h === h) ? prev : { w, h });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const top = max ?? (Math.max(0, ...data.map((d) => d.value)) || 1);
  const n = data.length;
  const { barH, gap, pad } = barChartRowLayout(box.h, n);
  const fallbackH = pad * 2 + n * barH + Math.max(0, n - 1) * gap;
  const w = box.w || 1540;
  const h = box.h || fallbackH;
  // Lift the citation to sit under the last bar; relative offset, so the measured plot height is unaffected.
  const citeLift = Math.max(0, h - fallbackH);
  const labelW = Math.min(440, Math.max(200, w * 0.28));
  const valueW = Math.min(200, Math.max(120, w * 0.13));
  const barW = Math.max(120, w - labelW - valueW);
  const rx = Math.min(10, Math.max(4, barH * 0.16));
  return (
    <div className="chart" data-figure="chart">
      <div className="chart-plot" ref={plotRef}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img">
          {data.map((d, i) => {
            const bw = (d.value / top) * barW;
            const hi = highlight === i;
            const y = pad + i * (barH + gap);
            const bar = { x: labelW, y: 0, height: barH, rx, className: hi ? "chart-bar chart-bar-hi" : "chart-bar" };
            return (
              <g key={d.label} transform={`translate(0, ${y})`}>
                <text x={labelW - 24} y={barH / 2} dominantBaseline="middle" textAnchor="end" className="chart-label">{d.label}</text>
                <rect x={labelW} y={0} width={barW} height={barH} rx={rx} className="chart-track" />
                {/* Plain when settled: motion would first draw the fallback width, then animate to the measured one. */}
                {skip ? <rect {...bar} width={bw} /> : (
                  <motion.rect {...bar} initial={{ width: 0 }} animate={{ width: bw }}
                    transition={{ duration: 1.1, delay: 0.2 + i * 0.08, ease: [0.22, 1, 0.36, 1] }} />
                )}
                <text x={labelW + bw + 18} y={barH / 2} dominantBaseline="middle" className="chart-value">
                  {d.value.toFixed(decimals)}{unit}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="chart-cite" style={{ top: -citeLift }}><FigureMark cite={cite} illustrative={illustrative} /></div>
    </div>
  );
}

const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Mermaid diagram rendered with theme tokens. Keep Mermaid diagrams to ≤8 nodes; use LayeredArchitecture / C4Container / Sequence for denser pictures. */
export function Mermaid({ chart, height }: { chart: string; height?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svg, setSvg] = useState("");
  const done = useAsyncTask([chart]);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await document.fonts.ready;
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          securityLevel: "strict",
          fontFamily: cssVar("--font-body"),
          look: "classic", // the default look caps node labels at 120px, which breaks authored lines
          flowchart: { curve: "basis", padding: 20, nodeSpacing: 60, rankSpacing: 70, wrappingWidth: 320 },
          themeCSS: ".flowchart-link { stroke-width: 2.5px; } .node rect, .node polygon, .node circle, .node path { stroke-width: 2px; }",
          themeVariables: {
            fontSize: "28px",
            fontFamily: cssVar("--font-body"),
            background: "transparent",
            primaryColor: cssVar("--surface-2"),
            primaryTextColor: cssVar("--text"),
            primaryBorderColor: cssVar("--accent"),
            secondaryColor: cssVar("--surface"),
            tertiaryColor: cssVar("--bg-elev"),
            lineColor: cssVar("--text-muted"),
            textColor: cssVar("--text"),
            clusterBkg: cssVar("--bg-elev"),
            clusterBorder: cssVar("--border"),
            edgeLabelBackground: cssVar("--bg"),
          },
        });
        const out = await mermaid.render(`m${id}`, chart);
        if (alive) setSvg(out.svg);
      } catch (e) {
        reportError(`mermaid: ${String(e)}`);
      } finally {
        done();
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart]);
  return <div className={`mermaid-box${height == null ? " mermaid-fill" : ""}`} style={height != null ? { height } : undefined} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Syntax-highlighted code with per-step line focus.
 *  `focus` = list of line ranges per step, e.g. ["1-4", "6-9"]; shown from step `at`. */
export function Code({ code, lang = "ts", filename, focus = [], at = 1 }: {
  code: string; lang?: string; filename?: string; focus?: string[]; at?: number;
}) {
  const [html, setHtml] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const { step } = useSlide();
  const done = useAsyncTask([code, lang]);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { codeToHtml } = await import("shiki");
        const out = await codeToHtml(code.trim(), { lang, theme: cssVar("--code-theme") || "github-dark-default" });
        if (alive) setHtml(out);
      } catch (e) {
        reportError(`shiki: ${String(e)}`);
      } finally {
        done();
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, lang]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const k = Math.min(step - at, focus.length - 1);
    const spec = k >= 0 && Number.isFinite(step) ? focus[k] : undefined;
    const lines = new Set<number>();
    spec?.split(",").forEach((part) => {
      const [a, b] = part.split("-").map(Number);
      for (let n = a; n <= (b || a); n++) lines.add(n);
    });
    el.querySelectorAll<HTMLElement>(".line").forEach((ln, i) => {
      ln.classList.toggle("is-dim", lines.size > 0 && !lines.has(i + 1));
      ln.classList.toggle("is-focus", lines.has(i + 1));
    });
  }, [html, step, focus, at]);

  return (
    <div className="code-window">
      <div className="code-bar"><i /><i /><i />{filename && <span>{filename}</span>}</div>
      <div className="code-body" ref={ref} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

export function Timeline({ items, stepwise = true }: {
  items: { when: string; title: string; body?: ReactNode }[]; stepwise?: boolean;
}) {
  return (
    <div className="timeline" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      <div className="timeline-line" />
      {items.map((it, i) => (
        <Appear key={i} at={stepwise ? i + 1 : 0} delay={stepwise ? 0 : 0.15 + i * 0.1} className="timeline-item">
          <div className="timeline-dot" />
          <div className="timeline-when">{it.when}</div>
          <div className="timeline-title">{it.title}</div>
          {it.body && <div className="timeline-body">{it.body}</div>}
        </Appear>
      ))}
    </div>
  );
}

export function Quote({ children, by, role, cite }: { children: ReactNode; by: string; role?: string; cite?: string }) {
  return (
    <figure className="quote" data-figure="quote">
      <blockquote>“{children}”</blockquote>
      <figcaption>
        <strong>{by}</strong>{role && <span> · {role}</span>}
        <FigureMark cite={cite} />
      </figcaption>
    </figure>
  );
}

/** Lists up to this long get the larger icon, and the larger type when they span the slide. */
const SHORT_ICON_LIST = 4;

/** Row cards with lucide icons as markers (never emoji). */
export function IconList({ items, stepwise = false, startAt = 1 }: {
  items: { icon: LucideIcon; text: ReactNode; tone?: "accent" | "accent-2" | "accent-3" }[]; stepwise?: boolean; startAt?: number;
}) {
  const short = items.length <= SHORT_ICON_LIST;
  return (
    <Stagger className={`icon-list${short ? " icon-list-short" : ""}`} stepwise={stepwise} startAt={startAt}
      items={items.map((it, i) => (
        <div className="icon-list-item" key={i}><Icon icon={it.icon} tone={it.tone ?? "accent"} size={short ? "md" : "sm"} /><span>{it.text}</span></div>
      ))} />
  );
}

export function Gradient({ children }: { children: ReactNode }) {
  return <span className="text-gradient">{children}</span>;
}



/** Raster/SVG media from public/media or imported assets. Requires alt + cite|illustrative. */
export function Figure({
  src, alt, fit = "contain", caption, cite, illustrative, frame = true, shadow = true,
  maxHeight = 620, className = "", decorative = false,
}: {
  src: string;
  /** required unless `decorative` */
  alt?: string;
  /** purely ornamental (imported SVG background / corner shape): empty alt, hidden from AT, no cite needed */
  decorative?: boolean;
  fit?: "contain" | "cover";
  caption?: ReactNode;
  cite?: string;
  illustrative?: boolean;
  frame?: boolean;
  shadow?: boolean;
  maxHeight?: number | string;
  className?: string;
}) {
  const onError = () => reportError(`figure: failed to load ${src}`);
  const h = typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight;
  return (
    <figure
      className={`deck-figure ${frame ? "is-framed" : ""} ${shadow ? "is-shadow" : ""} ${className}`}
      data-figure="media"
      style={{ ["--figure-max-h" as string]: h }}
    >
      <div className={`deck-figure-stage fit-${fit}`}>
        {decorative
          ? <img src={src} alt="" aria-hidden="true" data-decorative="true" loading="lazy" decoding="async" onError={onError} />
          : <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" onError={onError} />}
      </div>
      {(caption || cite || illustrative) && (
        <figcaption className="deck-figure-cap">
          {caption && <span className="deck-figure-caption">{caption}</span>}
          <FigureMark cite={cite} illustrative={illustrative} />
        </figcaption>
      )}
      {!caption && !cite && !illustrative && !decorative && <span data-uncited="true" />}
    </figure>
  );
}

/* Diagram primitives (React + CSS). Prefer over Mermaid for >8 nodes / swimlanes. */
export {
  LayeredArchitecture, FlowSteps, Sequence, C4Container, DiagramLegend,
  type ArchitectureLayer, type LayerItem, type SideRail,
  type FlowStep, type SequenceActor, type SequenceMessage,
  type C4Node, type C4Relation, type C4Kind, type DiagramTone,
} from "./diagrams";

/* Charts beyond BarChart (lazy ECharts; see references/chart-guide.md). */
export { EChart, chartFacts, type ChartFacts } from "./echart";
