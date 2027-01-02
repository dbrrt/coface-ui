import type { CSSProperties } from "react";
import { cx } from "./cx.js";

function hash(text: string): number {
  let value = 2166136261;
  for (const ch of text) {
    value ^= ch.codePointAt(0)!;
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value;
}

export interface PixelMarkProps {
  /** Deterministic seed for the 3x3 symmetric pixel pattern. */
  seed: string;
  /** Twinkles in a diagonal wave while the agent is working. */
  working?: boolean;
  size?: number;
  color?: string;
  className?: string;
}

/** Deterministic 3×3 agent pixel mark with diagonal-wave twinkle while working. */
export function PixelMark({ seed, working = false, size = 16, color, className }: PixelMarkProps) {
  const bits = hash(seed);
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 2; x++) {
      const bit = (bits >>> (y * 2 + x)) & 1;
      if (bit || (x === 1 && y === 1)) {
        cells.push({ x, y });
        if (x === 0) cells.push({ x: 2, y });
      }
    }
  }
  if (cells.length < 3) {
    cells.push({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 2 });
  }
  return (
    <span
      className={cx("cf-mark", className)}
      data-working={working || undefined}
      style={color ? ({ color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      <svg viewBox="0 0 3 3" width={size} height={size} fill="currentColor" shapeRendering="crispEdges">
        {cells.map(({ x, y }) => (
          <rect
            key={`${x}-${y}`}
            x={x + 0.08}
            y={y + 0.08}
            width="0.84"
            height="0.84"
            rx="0.14"
            style={{ "--cf-delay": `${(x + y) * 120}ms` } as CSSProperties}
          />
        ))}
      </svg>
    </span>
  );
}
