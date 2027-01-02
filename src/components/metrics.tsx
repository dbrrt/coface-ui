"use client";
import {
  useId,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import type { Tone } from "../lib/run.js";
import { niceMax } from "../lib/series.js";
import { Button } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Badge, Skeleton } from "./status.js";

/** An SVG path across a 100 by 100 box. A gap in the data is a gap in the line. */
function linePath(values: (number | null)[], min: number, max: number): string {
  const span = Math.max(1e-9, max - min);
  let pen = "M";
  return values
    .map((value, index) => {
      if (value === null) {
        pen = "M";
        return "";
      }
      const x = values.length < 2 ? 50 : (index / (values.length - 1)) * 100;
      const y = 100 - (Math.max(0, value - min) / span) * 100;
      const point = `${pen}${x.toFixed(2)} ${y.toFixed(2)}`;
      pen = "L";
      return point;
    })
    .join("");
}

function areaPath(values: (number | null)[], min: number, max: number): string {
  const valid = values.map((v, i) => (v !== null ? i : -1)).filter((i) => i >= 0);
  if (valid.length === 0) return "";
  const firstX = values.length < 2 ? 50 : (valid[0]! / (values.length - 1)) * 100;
  const lastX = values.length < 2 ? 50 : (valid.at(-1)! / (values.length - 1)) * 100;
  return `${linePath(values, min, max)}L${lastX.toFixed(2)} 100L${firstX.toFixed(2)} 100Z`;
}

export interface StatCardProps {
  label: string;
  value: ReactNode;
  previousValue?: ReactNode;
  /** The change and whether it is welcome: fewer errors is good. */
  change?: { text: string; good?: boolean };
  /** What the change is measured against. */
  compare?: string;
  /** Recent values for a small line. */
  values?: number[];
  /** Alias of `values`. */
  sparkline?: number[];
  icon?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  href?: string;
  onClick?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

export function StatCard({
  label,
  value,
  previousValue,
  change,
  compare,
  values,
  sparkline,
  icon,
  footer,
  loading = false,
  href,
  onClick,
  headingLevel = 3,
  className,
}: StatCardProps) {
  const Heading = `h${headingLevel}` as const;
  const tone: Tone = change?.good === undefined ? "neutral" : change.good ? "success" : "danger";
  const pts = sparkline ?? values;
  const interactive = Boolean(href || onClick);

  const labelContent = href ? (
    <a href={href} className="cf-stat-link" onClick={onClick}>{label}</a>
  ) : onClick ? (
    <button type="button" className="cf-stat-link" onClick={onClick}>{label}</button>
  ) : (
    label
  );

  return (
    <article
      className={cx("cf-card cf-stat", className)}
      data-interactive={interactive || undefined}
      aria-busy={loading || undefined}
    >
      <div className="cf-int-head">
        {icon && <span className="cf-card-icon" aria-hidden="true">{icon}</span>}
        <Heading className="cf-muted">{labelContent}</Heading>
      </div>
      {loading ? (
        <Skeleton width="60%" height={28} />
      ) : (
        <p className="cf-stat-value">
          {value}
          {previousValue !== undefined && <span className="cf-muted cf-stat-prev"> vs {previousValue}</span>}
        </p>
      )}
      {!loading && pts && pts.length > 1 && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={linePath(pts, 0, Math.max(...pts, 0) || 1)} />
        </svg>
      )}
      {!loading && change && (
        <p className="cf-stat-change">
          <Badge tone={tone}>{change.text}</Badge>
          {compare && <span className="cf-muted">{compare}</span>}
        </p>
      )}
      {footer && <footer className="cf-muted cf-stat-foot">{footer}</footer>}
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
  title?: string;
  /**Accessible name when `title` is omitted. */
  label?: string;
  /** Up to six series. */
  series: TrendSeries[];
  compareSeries?: TrendSeries[];
  /** Names of the points in time, oldest first. */
  labels: string[];
  tooltipLabels?: string[];
  variant?: "line" | "area" | "bar" | "sparkline";
  format?: (value: number) => string;
  axisFormat?: (value: number) => string;
  height?: number;
  axis?: boolean | "x";
  tooltip?: boolean;
  zero?: boolean;
  index?: number | null;
  defaultIndex?: number;
  onIndexChange?: (index: number | null) => void;
  emptyText?: string;
  fill?: { opacity?: number; fade?: number };
  showGrid?: boolean;
  showLegend?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const seriesTones: Tone[] = ["accent", "warning", "success", "neutral"];
const seriesDashes = [undefined, "5 3", "2 3", "8 3 2 3"];

/** Lines, areas, bars or sparklines over time. The same numbers are one press away as a table. */
export function TrendChart({
  title,
  label = "Chart",
  series,
  compareSeries,
  labels,
  tooltipLabels,
  variant = "line",
  format = (value) => value.toLocaleString(),
  axisFormat,
  height,
  axis,
  tooltip = true,
  zero = true,
  index: indexProp,
  defaultIndex,
  onIndexChange,
  emptyText = "No data yet",
  fill,
  showGrid = true,
  showLegend = true,
  headingLevel = 3,
  className,
}: TrendChartProps) {
  const [table, setTable] = useState(false);
  const [hovered, setHovered] = useControlled<number | null>(
    indexProp,
    defaultIndex ?? null,
    onIndexChange,
  );
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const isSparkline = variant === "sparkline";
  const resolvedAxis = axis ?? !isSparkline;
  const resolvedHeight = height ?? (isSparkline ? 40 : undefined);
  const fmtAxis = axisFormat ?? format;

  const allValues = [
    ...series.flatMap((l) => l.values),
    ...(compareSeries?.flatMap((l) => l.values) ?? []),
  ].filter((v): v is number => v !== null);

  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 0;
  const rawMin = allValues.length > 0 ? Math.min(...allValues) : 0;
  const min = zero || variant === "bar" ? 0 : Math.floor(rawMin * 0.95);
  const max = niceMax(Math.max(min + 1, rawMax));
  const at = Math.max(0, Math.min(hovered ?? labels.length - 1, labels.length - 1));
  const show = (value: number | null | undefined) => (value === null || value === undefined ? "No data" : format(value));
  const chartName = title ?? label;

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0 && labels.length > 0) {
      setHovered(
        Math.max(0, Math.min(labels.length - 1, Math.round(((event.clientX - box.left) / box.width) * Math.max(1, labels.length - 1)))),
      );
    }
  };

  const onPlotKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (labels.length === 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setHovered(Math.min(labels.length - 1, (hovered ?? 0) + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setHovered(Math.max(0, (hovered ?? labels.length - 1) - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setHovered(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setHovered(labels.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setHovered(null);
    }
  };

  const activeHeader = (tooltipLabels ?? labels)[at];
  const fillOpacity = fill?.opacity ?? 0.18;

  return (
    <section
      className={cx("cf-card cf-trend", className)}
      data-variant={variant}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : chartName}
    >
      {title && !isSparkline && (
        <header className="cf-card-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
        </header>
      )}
      {labels.length === 0 || series.length === 0 ? (
        <p className="cf-card-body cf-muted">{emptyText}</p>
      ) : table ? (
        <div className="cf-table-scroll" tabIndex={0} role="region" aria-label={`${chartName}, table`}>
          <table className="cf-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                {series.map((line) => <th key={line.id} scope="col" data-align="end">{line.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {labels.map((lbl, idx) => (
                <tr key={idx}>
                  <th scope="row">{lbl}</th>
                  {series.map((line) => <td key={line.id} data-align="end">{show(line.values[idx])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cf-card-body">
          {showLegend && !isSparkline && tooltip && (
            <ul className="cf-legend" aria-live="polite">
              <li className="cf-muted">{activeHeader}</li>
              {series.map((line, idx) => (
                <li key={line.id} data-tone={seriesTones[idx % 4]}>
                  <svg viewBox="0 0 16 4" width="16" height="4" aria-hidden="true"><path d="M0 2H16" strokeDasharray={seriesDashes[idx % 4]} /></svg>
                  {line.label} <strong>{show(line.values[at])}</strong>
                </li>
              ))}
            </ul>
          )}
          <div className="cf-trend-plot" style={resolvedHeight ? ({ "--cf-trend-h": `${resolvedHeight}px` } as CSSProperties) : undefined}>
            {resolvedAxis === true && (
              <>
                <span className="cf-time">{fmtAxis(max)}</span>
                <span className="cf-time">{fmtAxis(min)}</span>
              </>
            )}
            <div
              tabIndex={0}
              onKeyDown={onPlotKeyDown}
              onPointerMove={onPointerMove}
              onPointerLeave={() => setHovered(defaultIndex ?? null)}
              style={resolvedHeight ? { height: resolvedHeight } : undefined}
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${chartName}, ${labels[0]} to ${labels[labels.length - 1]}. ${series.map((line) => `${line.label}: latest ${show(line.values[labels.length - 1])}`).join(". ")}`}
              >
                {showGrid && !isSparkline && [0, 50, 100].map((y) => <path key={y} className="cf-trend-grid" d={`M0 ${y}H100`} />)}
                {hovered !== null && labels.length > 1 && (
                  <path className="cf-trend-cursor" d={`M${(at / (labels.length - 1)) * 100} 0V100`} />
                )}
                {variant === "bar" ? (
                  labels.map((_, ptIdx) => {
                    const slotW = 100 / Math.max(1, labels.length);
                    const barW = (slotW * 0.72) / Math.max(1, series.length);
                    return series.map((line, sIdx) => {
                      const val = line.values[ptIdx];
                      if (val === null || val === undefined) return null;
                      const h = (Math.max(0, val - min) / Math.max(1, max - min)) * 100;
                      const x = ptIdx * slotW + slotW * 0.14 + sIdx * barW;
                      return (
                        <rect
                          key={`${line.id}-${ptIdx}`}
                          x={x}
                          y={100 - h}
                          width={Math.max(1, barW - 0.6)}
                          height={h}
                          data-tone={seriesTones[sIdx % 4]}
                          className="cf-trend-bar"
                        />
                      );
                    });
                  })
                ) : (
                  <>
                    {variant === "area" && series.map((line, idx) => (
                      <path
                        key={`${line.id}-area`}
                        data-tone={seriesTones[idx % 4]}
                        className="cf-trend-area"
                        style={{ fillOpacity }}
                        d={areaPath(line.values, min, max)}
                      />
                    ))}
                    {compareSeries?.map((line) => (
                      <path
                        key={`cmp-${line.id}`}
                        data-tone="neutral"
                        strokeDasharray="3 3"
                        opacity={0.55}
                        d={linePath(line.values, min, max)}
                      />
                    ))}
                    {series.map((line, idx) => (
                      <path
                        key={line.id}
                        data-tone={seriesTones[idx % 4]}
                        strokeDasharray={seriesDashes[idx % 4]}
                        d={linePath(line.values, min, max)}
                      />
                    ))}
                  </>
                )}
              </svg>
            </div>
          </div>
          {(resolvedAxis === true || resolvedAxis === "x") && (
            <div className="cf-trend-ends cf-time" aria-hidden="true">
              <span>{labels[0]}</span>
              <span>{labels[labels.length - 1]}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export interface UsageSubLimit {
  label: string;
  used: number;
  total?: number | null;
  unit?: string;
  decimals?: number;
}

export interface UsageMeterProps {
  label?: string;
  title?: string;
  used?: number;
  value?: number;
  limit?: number;
  total?: number;
  max?: number;
  unit?: string;
  plan?: string;
  size?: "sm" | "md" | "lg";
  tone?: Tone;
  indeterminate?: boolean;
  showValue?: boolean;
  format?: (value: number) => string;
  formatValue?: (value: number, max: number) => string;
  /** For example when the quota starts again. */
  note?: ReactNode;
  resetAt?: Date | string | number;
  /** Share of the limit from which it warns. */
  warnAt?: number;
  limits?: UsageSubLimit[];
  periods?: { id: string; label: string }[];
  period?: string;
  defaultPeriod?: string;
  onPeriodChange?: (id: string) => void;
  daily?: { label: string; value: number | null }[];
  onUpgrade?: (state: "ok" | "warn" | "limit") => void;
  upgradeLabel?: string;
  topUpLabel?: string;
  className?: string;
}

function formatResetAt(resetAt: Date | string | number): string {
  const date = resetAt instanceof Date ? resetAt : new Date(resetAt);
  if (Number.isNaN(date.getTime())) return String(resetAt);
  const diffDays = Math.ceil((date.getTime() - Date.now()) / 86_400_000);
  if (diffDays > 0 && diffDays <= 60) return `Resets in ${diffDays} day${diffDays === 1 ? "" : "s"}`;
  return `Resets ${date.toLocaleDateString()}`;
}

export function UsageMeter({
  label,
  title,
  used: usedProp,
  value,
  limit: limitProp,
  total,
  max,
  unit,
  plan,
  size = "md",
  tone: toneProp,
  indeterminate = false,
  showValue = true,
  format = (v) => v.toLocaleString(),
  formatValue,
  note,
  resetAt,
  warnAt = 0.8,
  limits,
  periods,
  period: periodProp,
  defaultPeriod,
  onPeriodChange,
  daily,
  onUpgrade,
  upgradeLabel = "Upgrade",
  topUpLabel = "Add credits",
  className,
}: UsageMeterProps) {
  const id = useId();
  const [period, setPeriod] = useControlled(
    periodProp,
    defaultPeriod ?? periods?.[0]?.id ?? "",
    onPeriodChange,
  );
  const used = usedProp ?? value ?? 0;
  const limit = limitProp ?? total ?? max ?? 100;
  const share = limit > 0 ? used / limit : 1;
  const state: "ok" | "warn" | "limit" = share >= 1 ? "limit" : share >= warnAt ? "warn" : "ok";
  const tone: Tone = toneProp ?? (state === "limit" ? "danger" : state === "warn" ? "warning" : "accent");
  const headingText = label ?? title ?? "Usage";
  const unitSuffix = unit ? ` ${unit}` : "";
  const readout = formatValue
    ? formatValue(used, limit)
    : `${format(used)} of ${format(limit)}${unitSuffix}`;
  const resetText = resetAt !== undefined ? formatResetAt(resetAt) : undefined;

  return (
    <div
      className={cx("cf-usage", className)}
      data-tone={tone}
      data-size={size}
      data-indeterminate={indeterminate || undefined}
    >
      <div className="cf-usage-line">
        <span id={id}>{headingText}</span>
        {periods && periods.length > 0 && (
          <SegmentedControl
            size="sm"
            aria-label={`${headingText} period`}
            value={period}
            onChange={setPeriod}
            options={periods.map((p) => ({ value: p.id, label: p.label }))}
          />
        )}
        {showValue && !indeterminate && <span className="cf-time">{readout}</span>}
      </div>
      <span
        className="cf-bar"
        role={indeterminate ? "progressbar" : "meter"}
        aria-labelledby={id}
        aria-valuemin={indeterminate ? undefined : 0}
        aria-valuemax={indeterminate ? undefined : limit}
        aria-valuenow={indeterminate ? undefined : Math.min(used, limit)}
        aria-valuetext={indeterminate ? "Loading" : readout}
      >
        <span style={{ width: indeterminate ? "40%" : `${Math.max(0, Math.min(1, share)) * 100}%` }} />
      </span>

      {daily && daily.length > 0 && (
        <div className="cf-usage-daily" role="img" aria-label={`Daily usage (${daily.length} days)`}>
          {(() => {
            const dMax = Math.max(1, ...daily.map((d) => d.value ?? 0));
            return daily.map((d, i) => (
              <span
                key={`${d.label}-${i}`}
                className="cf-usage-day"
                data-future={d.value === null || undefined}
                style={{ height: d.value === null ? "12%" : `${Math.max(10, (d.value / dMax) * 100)}%` }}
                title={d.value === null ? `${d.label}: upcoming` : `${d.label}: ${format(d.value)}`}
              />
            ));
          })()}
        </div>
      )}

      {limits && limits.length > 0 && (
        <ul className="cf-usage-limits">
          {limits.map((item) => {
            const subPct = item.total && item.total > 0 ? Math.min(100, (item.used / item.total) * 100) : 100;
            const subUnit = item.unit ? ` ${item.unit}` : "";
            const usedStr = item.decimals !== undefined ? item.used.toFixed(item.decimals) : format(item.used);
            const totalStr = item.total === null || item.total === undefined
              ? "∞"
              : (item.decimals !== undefined ? item.total.toFixed(item.decimals) : format(item.total));
            return (
              <li key={item.label} className="cf-usage-sub">
                <div className="cf-usage-line">
                  <span className="cf-muted">{item.label}</span>
                  <span className="cf-time">{usedStr} of {totalStr}{subUnit}</span>
                </div>
                <span
                  className="cf-bar"
                  role="meter"
                  aria-label={item.label}
                  aria-valuemin={0}
                  aria-valuemax={item.total ?? Math.max(1, item.used)}
                  aria-valuenow={item.used}
                >
                  <span style={{ width: `${subPct}%`, background: "var(--cf-accent)" }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {(share >= warnAt || note || plan || resetText || onUpgrade) && (
        <div className="cf-usage-line">
          <p className="cf-muted" aria-live="polite">
            {share >= warnAt && !indeterminate && (
              <strong>{share >= 1 ? "Limit reached. " : "Close to the limit. "}</strong>
            )}
            {plan && <span>{plan}{resetText || note ? " · " : ""}</span>}
            {resetText && <span>{resetText}{note ? " · " : ""}</span>}
            {note}
          </p>
          {onUpgrade && (
            <Button
              size="sm"
              variant={state === "ok" ? "secondary" : "primary"}
              onClick={() => onUpgrade(state)}
            >
              {state === "ok" ? upgradeLabel : topUpLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** ProgressBar alias of `UsageMeter` supporting `value`, `max`, `indeterminate`, `tone`, and `size`. */
export const ProgressBar = UsageMeter;
