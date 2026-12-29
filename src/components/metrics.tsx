"use client";
import { useId, useState, type PointerEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import type { Tone } from "../lib/run.js";
import { niceMax } from "../lib/series.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

/** An SVG path across a 100 by 100 box. A gap in the data is a gap in the line. */
function linePath(values: (number | null)[], max: number): string {
  let pen = "M";
  return values.map((value, index) => {
    if (value === null) {
      pen = "M";
      return "";
    }
    const point = `${pen}${(values.length < 2 ? 50 : (index / (values.length - 1)) * 100).toFixed(2)} ${(100 - (Math.max(0, value) / max) * 100).toFixed(2)}`;
    pen = "L";
    return point;
  }).join("");
}

export interface StatCardProps {
  label: string;
  value: ReactNode;
  /** The change and whether it is welcome: fewer errors is good. */
  change?: { text: string; good?: boolean };
  /** What the change is measured against. */
  compare?: string;
  /** Recent values for a small line. */
  values?: number[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

export function StatCard({ label, value, change, compare, values, headingLevel = 3, className }: StatCardProps) {
  const Heading = `h${headingLevel}` as const;
  const tone: Tone = change?.good === undefined ? "neutral" : change.good ? "success" : "danger";
  return (
    <article className={cx("cf-card cf-stat", className)}>
      <Heading className="cf-muted">{label}</Heading>
      <p className="cf-stat-value">{value}</p>
      {values && values.length > 1 && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={linePath(values, Math.max(...values, 0) || 1)} /></svg>
      )}
      {change && <p className="cf-stat-change"><Badge tone={tone}>{change.text}</Badge>{compare && <span className="cf-muted">{compare}</span>}</p>}
    </article>
  );
}

export interface TrendSeries {
  id: string;
  label: string;
  /** One per label. Null where nothing was measured. */
  values: (number | null)[];
}

export interface TrendChartProps {
  title: string;
  /** Up to four. */
  series: TrendSeries[];
  /** Names of the points in time, oldest first. */
  labels: string[];
  format?: (value: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const seriesTones: Tone[] = ["accent", "warning", "success", "neutral"];
const seriesDashes = [undefined, "5 3", "2 3", "8 3 2 3"];

/** Lines over time. The same numbers are one press away as a table. */
export function TrendChart({ title, series, labels, format = (value) => value.toLocaleString(), headingLevel = 3, className }: TrendChartProps) {
  const [table, setTable] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const max = niceMax(Math.max(0, ...series.flatMap((line) => line.values.map((value) => value ?? 0))));
  const at = Math.min(hovered ?? labels.length - 1, labels.length - 1);
  const show = (value: number | null | undefined) => (value === null || value === undefined ? "No data" : format(value));
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) setHovered(Math.max(0, Math.min(labels.length - 1, Math.round(((event.clientX - box.left) / box.width) * (labels.length - 1)))));
  };
  return (
    <section className={cx("cf-card cf-trend", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
      </header>
      {labels.length === 0 || series.length === 0 ? <p className="cf-card-body cf-muted">No data yet</p> : table ? (
        <div className="cf-table-scroll" tabIndex={0} role="region" aria-label={`${title}, table`}>
          <table className="cf-table">
            <thead><tr><th scope="col">Time</th>{series.map((line) => <th key={line.id} scope="col" data-align="end">{line.label}</th>)}</tr></thead>
            <tbody>
              {labels.map((label, index) => (
                <tr key={index}><th scope="row">{label}</th>{series.map((line) => <td key={line.id} data-align="end">{show(line.values[index])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cf-card-body">
          <ul className="cf-legend">
            <li className="cf-muted">{labels[at]}</li>
            {series.map((line, index) => (
              <li key={line.id} data-tone={seriesTones[index % 4]}>
                <svg viewBox="0 0 16 4" width="16" height="4" aria-hidden="true"><path d="M0 2H16" strokeDasharray={seriesDashes[index % 4]} /></svg>
                {line.label} <strong>{show(line.values[at])}</strong>
              </li>
            ))}
          </ul>
          <div className="cf-trend-plot">
            <span className="cf-time">{format(max)}</span>
            <span className="cf-time">{format(0)}</span>
            <div onPointerMove={onPointerMove} onPointerLeave={() => setHovered(null)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${title}, ${labels[0]} to ${labels[labels.length - 1]}. ${series.map((line) => `${line.label}: latest ${show(line.values[labels.length - 1])}`).join(". ")}`}>
                {[0, 50, 100].map((y) => <path key={y} className="cf-trend-grid" d={`M0 ${y}H100`} />)}
                {hovered !== null && labels.length > 1 && <path className="cf-trend-cursor" d={`M${(at / (labels.length - 1)) * 100} 0V100`} />}
                {series.map((line, index) => <path key={line.id} data-tone={seriesTones[index % 4]} strokeDasharray={seriesDashes[index % 4]} d={linePath(line.values, max)} />)}
              </svg>
            </div>
          </div>
          <div className="cf-trend-ends cf-time" aria-hidden="true"><span>{labels[0]}</span><span>{labels[labels.length - 1]}</span></div>
        </div>
      )}
    </section>
  );
}

export interface UsageMeterProps {
  label: string;
  used: number;
  limit: number;
  format?: (value: number) => string;
  /** For example when the quota starts again. */
  note?: ReactNode;
  /** Share of the limit from which it warns. */
  warnAt?: number;
  className?: string;
}

export function UsageMeter({ label, used, limit, format = (value) => value.toLocaleString(), note, warnAt = 0.8, className }: UsageMeterProps) {
  const id = useId();
  const share = limit > 0 ? used / limit : 1;
  const tone: Tone = share >= 1 ? "danger" : share >= warnAt ? "warning" : "accent";
  return (
    <div className={cx("cf-usage", className)} data-tone={tone}>
      <div className="cf-usage-line">
        <span id={id}>{label}</span>
        <span className="cf-time">{format(used)} of {format(limit)}</span>
      </div>
      <span
        className="cf-bar" role="meter" aria-labelledby={id} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)}
        aria-valuetext={`${format(used)} of ${format(limit)}`}
      >
        <span style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
      </span>
      {(share >= warnAt || note) && (
        <p className="cf-muted">{share >= warnAt && <strong>{share >= 1 ? "Limit reached. " : "Close to the limit. "}</strong>}{note}</p>
      )}
    </div>
  );
}
