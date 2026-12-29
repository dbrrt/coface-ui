"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";

export interface ContentSwapProps {
  /** Changing it swaps the content. */
  contentKey: string | number;
  children: ReactNode;
  durationMs?: number;
  className?: string;
}

/** Fades from one piece of content to the next while the box moves to the new height. */
export function ContentSwap({ contentKey, children, durationMs = 320, className }: ContentSwapProps) {
  const [current, setCurrent] = useState(contentKey);
  const [leaving, setLeaving] = useState<{ key: string | number; node: ReactNode } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const shownKey = useRef(contentKey);
  const last = useRef(children);
  if (current !== contentKey) {
    setLeaving({ key: current, node: last.current });
    setCurrent(contentKey);
  }
  useLayoutEffect(() => {
    last.current = children;
    const node = box.current!;
    const next = node.offsetHeight;
    const from = height.current;
    const swapped = shownKey.current !== contentKey;
    height.current = next;
    shownKey.current = contentKey;
    if (!swapped || from === null || from === next || !node.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.animate([{ height: `${from}px` }, { height: `${next}px` }], { duration: durationMs, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setLeaving(null), durationMs);
    return () => clearTimeout(id);
  }, [leaving, durationMs]);
  return (
    <div ref={box} className={cx("cf-swap", className)} style={{ "--cf-swap-time": `${durationMs}ms` } as CSSProperties}>
      {leaving && <div key={`out-${leaving.key}`} className="cf-swap-out" aria-hidden="true" inert>{leaving.node}</div>}
      <div key={`in-${current}`} className={leaving ? "cf-swap-in" : undefined}>{children}</div>
    </div>
  );
}

export type GradientPalette = "ember" | "violet" | "tide";

interface GradientColors {
  palette?: GradientPalette;
  /** Replaces the palette. */
  colors?: [string, string, string];
}

const colorVars = (colors?: [string, string, string]) =>
  colors && ({ "--cf-glow-1": colors[0], "--cf-glow-2": colors[1], "--cf-glow-3": colors[2] } as CSSProperties);

export interface GradientBackdropProps extends GradientColors {
  /** Colour over the whole area, or rising from the bottom edge. */
  shape?: "field" | "floor";
  /** Seconds per loop. 0 stands still. */
  loopSeconds?: number;
  className?: string;
  children?: ReactNode;
}

/** A slow colour backdrop for a hero or a prompt. Keep small text off the brightest part. */
export function GradientBackdrop({ palette = "ember", colors, shape = "field", loopSeconds = 24, className, children }: GradientBackdropProps) {
  return (
    <div
      className={cx("cf-glow", className)} data-palette={palette} data-shape={shape} data-still={loopSeconds <= 0 || undefined}
      style={{ ...colorVars(colors), "--cf-glow-time": `${loopSeconds}s` } as CSSProperties}
    >
      <div className="cf-glow-layers" aria-hidden="true"><span /><span /><span /></div>
      <div className="cf-glow-content">{children}</div>
    </div>
  );
}

export interface GradientTextProps extends GradientColors {
  as?: "span" | "h1" | "h2" | "h3" | "p";
  loopSeconds?: number;
  className?: string;
  children: ReactNode;
}

/** A word or short phrase filled with a moving gradient. */
export function GradientText({ as: Element = "span", palette = "violet", colors, loopSeconds = 10, className, children }: GradientTextProps) {
  return (
    <Element
      className={cx("cf-glow-text", className)} data-palette={palette} data-still={loopSeconds <= 0 || undefined}
      style={{ ...colorVars(colors), "--cf-glow-time": `${loopSeconds}s` } as CSSProperties}
    >
      {children}
    </Element>
  );
}
