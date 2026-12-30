"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { SegmentedControl } from "./navigation.js";
import { Badge } from "./status.js";

export interface BreakdownItem {
  /** Needed when labels can change. Without it, the label is the id. */
  id?: string;
  label: string;
  value: number;
  /** Any CSS color. Without it, shades of the accent color are used. */
  color?: string;
}

export interface CompactBreakdownProps {
  title: string;
  /** The parts of the shown period, in any order. They are ranked by value. */
  items: BreakdownItem[];
  /** Options of the period switch. Without them there is no switch. */
  periods?: { id: string; label: string }[];
  period?: string;
  defaultPeriod?: string;
  /** Pass the matching items and delta back in. */
  onPeriodChange?: (id: string) => void;
  /** Change against the previous period, in percent. */
  delta?: number;
  /** Shows a decrease as good, for costs and errors. */
  lowerIsBetter?: boolean;
  /** Below the big number while no part is pointed at. */
  totalLabel?: string;
  /** Replaces "Largest: …". Null hides it. */
  footer?: ReactNode;
  format?: (n: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const BIG = "total";
const DURATION = 420;
const idOf = (item: BreakdownItem) => item.id ?? item.label;
const partKey = (id: string) => `part:${id}`;
const places = (n: number) => (String(n).split(".")[1] ?? "").length;
const prefersReduced = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Rolls all numbers to their targets together. A number without a target rolls to 0 and is dropped. */
function useRolling(targets: Map<string, number>): Map<string, number> {
  const [shown, setShown] = useState(targets);
  const current = useRef(targets);
  const key = JSON.stringify([...targets]);

  useEffect(() => {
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
      const t = (now - start) / DURATION;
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

/** One total split into ranked parts. Numbers, bar and rows move together when the period changes. */
export function CompactBreakdown({
  title, items, periods = [], period, defaultPeriod, onPeriodChange, delta, lowerIsBetter = false, totalLabel = "Total",
  footer, format = (n) => n.toLocaleString(), headingLevel = 3, className,
}: CompactBreakdownProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [selected, setSelected] = useControlled(period, defaultPeriod ?? periods[0]?.id ?? "", onPeriodChange);
  const [pointed, setPointed] = useState<string | null>(null);

  const ranked = [...items].sort((a, b) => b.value - a.value);
  // Every part seen so far, so that a part keeps its place in the bar and its color.
  const [seen, setSeen] = useState(items);
  const [known, setKnown] = useState(ranked);
  if (seen !== items) {
    setSeen(items);
    setKnown([
      ...known.map((item) => items.find((other) => idOf(other) === idOf(item)) ?? item),
      ...ranked.filter((item) => !known.some((other) => idOf(other) === idOf(item))),
    ]);
  }

  const total = items.reduce((sum, item) => sum + item.value, 0);
  const active = items.find((item) => idOf(item) === pointed);
  const shown = useRolling(new Map([
    [BIG, active?.value ?? total],
    ...items.map((item): [string, number] => [partKey(idOf(item)), item.value]),
  ]));
  const rolling = (item: BreakdownItem) => Math.max(0, shown.get(partKey(idOf(item))) ?? 0);
  const shownTotal = known.reduce((sum, item) => sum + rolling(item), 0);
  const share = (item: BreakdownItem) => (shownTotal > 0 ? (rolling(item) / shownTotal) * 100 : 0);
  const color = (item: BreakdownItem): CSSProperties => {
    const place = known.findIndex((other) => idOf(other) === idOf(item));
    return item.color ? { background: item.color } : ({ "--cf-shade": `${Math.max(24, 100 - Math.max(0, place) * 18)}%` } as CSSProperties);
  };
  const current = new Set(items.map(idOf));
  const leaving = known.filter((item) => !current.has(idOf(item)) && rolling(item) > 0);

  // Rows slide from the place they had to the place they have now.
  const rows = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());
  const ranking = JSON.stringify(ranked.map(idOf));
  useLayoutEffect(() => {
    const before = tops.current;
    tops.current = new Map([...rows.current].map(([id, node]) => [id, node.offsetTop]));
    if (before.size === 0 || prefersReduced()) return;
    for (const [id, node] of rows.current) {
      const moved = (before.get(id) ?? node.offsetTop) - node.offsetTop;
      if (moved !== 0) node.animate?.([{ transform: `translateY(${moved}px)` }, { transform: "none" }], { duration: DURATION, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
  }, [ranking]);

  const good = delta === undefined || delta === 0 ? undefined : delta > 0 !== lowerIsBetter;
  const deltaText = delta === undefined ? "" : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${Math.abs(delta).toLocaleString()}%`;
  const change = delta === undefined ? "" : delta === 0 ? ", unchanged" : `, ${delta > 0 ? "up" : "down"} ${Math.abs(delta).toLocaleString()}%`;
  const note = footer === undefined ? ranked[0] && `Largest: ${ranked[0].label}` : footer;

  return (
    <section className={cx("cf-card cf-cb", className)} aria-labelledby={titleId}>
      <header className="cf-card-head cf-cb-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {periods.length > 0 && (
          <SegmentedControl
            aria-label={`${title}, period`}
            value={selected}
            onChange={setSelected}
            options={periods.map(({ id, label }) => ({ value: id, label }))}
          />
        )}
      </header>

      <div className="cf-cb-body">
        <p className="cf-sr-only" role="status">{`${totalLabel} ${format(total)}${change}`}</p>
        <div className="cf-cb-total" aria-hidden="true">
          <strong className="cf-stat-value">{format(shown.get(BIG) ?? 0)}</strong>
          {delta !== undefined && (
            <Badge key={delta} className="cf-cb-delta" tone={good === undefined ? "neutral" : good ? "success" : "danger"}>{deltaText}</Badge>
          )}
          <span className="cf-muted">{active?.label ?? totalLabel}</span>
        </div>

        {items.length === 0 && leaving.length === 0 ? (
          <p className="cf-muted">Nothing in this period.</p>
        ) : (
          <>
            <div className="cf-cb-bar" aria-hidden="true">
              {known.filter((item) => rolling(item) > 0).map((item) => (
                <span
                  key={idOf(item)}
                  className="cf-swatch"
                  data-dim={(active && active !== item) || undefined}
                  data-lit={active === item || undefined}
                  style={{ ...color(item), width: `${share(item)}%` }}
                />
              ))}
            </div>
            <ul className="cf-cb-list">
              {[...ranked, ...leaving].map((item) => {
                const id = idOf(item);
                const gone = !current.has(id);
                return (
                  <li
                    key={id}
                    ref={(node) => { if (node) rows.current.set(id, node); else rows.current.delete(id); }}
                    tabIndex={gone ? undefined : 0}
                    aria-hidden={gone || undefined}
                    data-leaving={gone || undefined}
                    data-dim={(active && active !== item) || undefined}
                    onMouseEnter={() => setPointed(id)}
                    onMouseLeave={() => setPointed(null)}
                    onFocus={() => setPointed(id)}
                    onBlur={() => setPointed(null)}
                  >
                    <span className="cf-sr-only">
                      {`${item.label}: ${format(item.value)}, ${total > 0 ? Math.round((item.value / total) * 100) : 0}%`}
                    </span>
                    <span className="cf-swatch" style={color(item)} aria-hidden="true" />
                    <span className="cf-cb-label" aria-hidden="true">{item.label}</span>
                    <span className="cf-cb-value" aria-hidden="true">{format(rolling(item))}</span>
                    <span className="cf-cb-share" aria-hidden="true">{Math.round(share(item))}%</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {note && <footer className="cf-muted cf-cb-foot">{note}</footer>}
    </section>
  );
}
