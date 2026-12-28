import { useContext, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ShownContext, useIsStatic } from "./context";

/** A valid, collision-free `view-transition-name` for any id: "none", "1" and "a b" are not valid names as they are. */
export function magicName(id: string): string {
  return `magic-${id.replace(/[^A-Za-z0-9-]/gu, (c) => `_${c.codePointAt(0)!.toString(16)}_`)}`;
}

/**
 * Marks an element shared with a neighbouring slide. With `transition: "magic"` on the later slide, elements
 * with the same id glide and resize into each other. Ids must be unique within a slide. Give text inside a box
 * that changes shape its own id (`as="span"`), so it scales evenly instead of stretching with the box.
 */
export function Magic({ id, as: Tag = "div", className, style, children }: {
  id: string; as?: "div" | "span"; className?: string; style?: CSSProperties; children: ReactNode;
}) {
  const shown = useContext(ShownContext);
  const active = !useIsStatic() && shown;
  return (
    <Tag data-magic={id} className={className} style={{
      ...(Tag === "span" ? { display: "inline-block" } : undefined),
      ...style,
      ...(active ? { viewTransitionName: magicName(id), viewTransitionClass: "magic" } : undefined),
    }}>
      {children}
    </Tag>
  );
}

/** False with reduced motion or in a browser without view transitions; the deck then fades instead. */
export function canMagicMove(): boolean {
  return typeof document.startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Apply a slide change inside a view transition. The browser runs `update` a little later, not right away. */
export function runMagicMove(update: () => void): void {
  const move = document.startViewTransition(() => flushSync(update));
  move.ready.catch((e: unknown) => {
    // AbortError: the next key press replaced this move. Anything else means the slides cannot be matched.
    if (!(e instanceof DOMException && e.name === "AbortError")) console.warn("magic move skipped:", e);
  });
}
