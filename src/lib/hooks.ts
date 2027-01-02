"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** Current time, updated on an interval while `active`. Null until mounted, so it is safe to server-render. */
export function useNow(active: boolean, intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return now;
}

/** State that is controlled when `value` is defined and internal otherwise. */
export function useControlled<T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void,
): [T, (value: T) => void] {
  const [internal, setInternal] = useState(defaultValue);
  const set = useCallback(
    (next: T) => {
      if (value === undefined) setInternal(next);
      onChange?.(next);
    },
    [value, onChange],
  );
  return [value === undefined ? internal : value, set];
}

/** Runs an action that may be asynchronous. Keeps whether it is busy and whether the last run failed. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useCallback(async (action: () => unknown) => {
    setBusy(true);
    setFailed(false);
    try {
      await action();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }, []);
  return { busy, failed, run };
}

export const ROLL_MS = 420;
const places = (n: number) => (String(n).split(".")[1] ?? "").length;
const prefersReduced = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Rolls all numbers to their targets together. A number without a target rolls to 0 and is dropped. `countUp` starts from 0. */
export function useRolling(targets: Map<string, number>, countUp = false): Map<string, number> {
  const [shown, setShown] = useState<Map<string, number>>(() => (countUp ? new Map() : targets));
  const current = useRef(shown);
  const key = JSON.stringify([...targets]);

  useLayoutEffect(() => {
    const from = current.current;
    if (JSON.stringify([...from]) === key) return;
    const put = (next: Map<string, number>) => {
      current.current = next;
      setShown(next);
    };
    if (prefersReduced()) {
      put(targets);
      return;
    }
    // Timed from the first frame: performance.now() can run on another clock than the frames, as in jsdom.
    let start: number | undefined;
    let frame = requestAnimationFrame(function tick(now) {
      start ??= now;
      const t = (now - start) / ROLL_MS;
      if (t >= 1) {
        put(targets);
        return;
      }
      const eased = 1 - (1 - t) ** 3;
      const next = new Map<string, number>();
      for (const name of new Set([...targets.keys(), ...from.keys()])) {
        const a = from.get(name) ?? 0;
        const b = targets.get(name) ?? 0;
        // Whole numbers stay whole on the way.
        next.set(name, Number((a + (b - a) * eased).toFixed(Math.min(2, places(b)))));
      }
      put(next);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
    // The key stands for the targets, which are a new map on every render.
  }, [key]);

  return shown;
}
