"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { formatDate, monthWeeks, today, type IsoDate } from "../lib/dates.js";
import { useControlled } from "../lib/hooks.js";
import { formatDuration, statusTone, type RunStatus, type Tone } from "../lib/run.js";
import { niceMax } from "../lib/series.js";
import { Button } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Badge, Spinner } from "./status.js";

const chartTones: Tone[] = ["accent", "warning", "success", "neutral"];

export type PeriodOption = string | { id: string; label: string };

function normalizePeriods(periods?: PeriodOption[]): { value: string; label: string }[] {
  if (!periods) return [];
  return periods.map((p) => (typeof p === "string" ? { value: p, label: p } : { value: p.id, label: p.label }));
}

export interface KpiThreshold {
  value: number;
  label?: string;
  tone?: Tone;
}

export interface KpiChartProps {
  title: string;
  value: ReactNode;
  delta?: { text: string; good?: boolean };
  labels: string[];
  series: { id: string; label: string; values: number[] }[];
  target?: number;
  periods?: PeriodOption[];
  period?: string;
  defaultPeriod?: string;
  onPeriodChange?: (period: string) => void;
  variant?: "line" | "area" | "bar";
  thresholds?: KpiThreshold[];
  loading?: boolean;
  format?: (n: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Metric headline paired with a multi-series chart and an accessible table toggle. */
export function KpiChart({
  title, value, delta, labels, series, target, periods, period, defaultPeriod, onPeriodChange,
  variant = "line", thresholds = [], loading = false, format = (n) => n.toLocaleString(), headingLevel = 3, className,
}: KpiChartProps) {
  const [showTable, setShowTable] = useState(false);
  const periodOptions = normalizePeriods(periods);
  const [activePeriod, setActivePeriod] = useControlled(period, defaultPeriod ?? periodOptions[0]?.value ?? "", onPeriodChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const max = niceMax(Math.max(0, target ?? 0, ...thresholds.map((t) => t.value), ...series.flatMap((s) => s.values)));
  const deltaTone: Tone = delta?.good === undefined ? "neutral" : delta.good ? "success" : "danger";
  const yAt = (v: number) => 50 - (Math.max(0, v) / max) * 46;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId} aria-busy={loading || undefined}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-muted">{title}</Heading>
          <div className="cf-int-head">
            <strong className="cf-stat-value">{value}</strong>
            {delta && <Badge tone={deltaTone}>{delta.text}</Badge>}
            {target !== undefined && <span className="cf-time">Target {format(target)}</span>}
            {loading && <Spinner size={14} label="Loading chart" />}
          </div>
        </div>
        <div className="cf-fold-actions">
          {periodOptions.length > 0 && (
            <SegmentedControl
              aria-label={`${title} period`}
              value={activePeriod}
              onChange={setActivePeriod}
              options={periodOptions}
            />
          )}
          <Button size="sm" variant="ghost" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>Table</Button>
        </div>
      </header>
      <div className="cf-card-body">
        {showTable ? (
          <div className="cf-table-scroll" tabIndex={0} role="region" aria-label={`${title} table`}>
            <table className="cf-table">
              <thead><tr><th scope="col">Period</th>{series.map((s) => <th key={s.id} scope="col" data-align="end">{s.label}</th>)}</tr></thead>
              <tbody>{labels.map((l, i) => <tr key={l}><th scope="row">{l}</th>{series.map((s) => <td key={s.id} data-align="end">{format(s.values[i] ?? 0)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ) : (
          <>
            <ul className="cf-legend">
              {series.map((s, idx) => (
                <li key={s.id} data-tone={chartTones[idx % 4]}>
                  <span className="cf-swatch" />
                  <span>{s.label}</span>
                  <strong>{format(s.values.at(-1) ?? 0)}</strong>
                </li>
              ))}
            </ul>
            <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="cf-kpi-svg" data-variant={variant} role="img" aria-label={`${title}: ${value}`}>
              {target !== undefined && (
                <line x1="0" x2="100" y1={yAt(target)} y2={yAt(target)} className="cf-forecast-limit" vectorEffect="non-scaling-stroke" />
              )}
              {thresholds.map((th, tIdx) => (
                <line
                  key={tIdx}
                  x1="0"
                  x2="100"
                  y1={yAt(th.value)}
                  y2={yAt(th.value)}
                  data-tone={th.tone ?? "warning"}
                  className="cf-kpi-threshold"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {variant === "bar" ? (
                series.map((s, idx) =>
                  s.values.map((v, i) => {
                    const slotW = 100 / Math.max(1, s.values.length);
                    const barW = Math.max(1, (slotW * 0.72) / Math.max(1, series.length));
                    const x = i * slotW + slotW * 0.14 + idx * barW;
                    const y = yAt(v);
                    return (
                      <rect
                        key={`${s.id}-${i}`}
                        x={x}
                        y={y}
                        width={barW}
                        height={Math.max(0.5, 50 - y)}
                        data-tone={chartTones[idx % 4]}
                        className="cf-kpi-bar"
                      />
                    );
                  }))
              ) : (
                series.map((s, idx) => {
                  const coords = s.values.map((v, i) => ({
                    x: s.values.length < 2 ? 50 : (i / (s.values.length - 1)) * 100,
                    y: yAt(v),
                  }));
                  const pts = coords.map((c) => `${c.x},${c.y}`).join(" ");
                  const areaPath = variant === "area" && coords.length > 1
                    ? `M${coords[0]!.x},50 L${coords.map((c) => `${c.x},${c.y}`).join(" L")} L${coords.at(-1)!.x},50 Z`
                    : null;
                  return (
                    <g key={s.id}>
                      {areaPath && <path d={areaPath} data-tone={chartTones[idx % 4]} className="cf-kpi-area" />}
                      <polyline fill="none" strokeWidth="1.6" vectorEffect="non-scaling-stroke" data-tone={chartTones[idx % 4]} className="cf-kpi-line" points={pts} />
                    </g>
                  );
                })
              )}
            </svg>
            <div className="cf-trend-ends cf-time" aria-hidden="true"><span>{labels[0]}</span><span>{labels.at(-1)}</span></div>
          </>
        )}
      </div>
    </section>
  );
}

export interface BreakdownPart {
  id: string;
  label: string;
  value: number;
  note?: string;
}

export interface BreakdownDimension {
  id: string;
  label: string;
  parts: BreakdownPart[];
}

export interface BreakdownChartProps {
  title: string;
  dimensions?: BreakdownDimension[];
  parts?: BreakdownPart[];
  periods?: PeriodOption[];
  period?: string;
  defaultPeriod?: string;
  onPeriodChange?: (period: string) => void;
  totalLabel?: string;
  footer?: ReactNode;
  unit?: string;
  format?: (n: number) => string;
  compact?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Stacked proportional bar with dimension switcher and ranked breakdown table. */
export function BreakdownChart({
  title, dimensions, parts, periods, period, defaultPeriod, onPeriodChange,
  totalLabel = "Total", footer, unit = "", format = (n) => n.toLocaleString(), compact = false, headingLevel = 3, className,
}: BreakdownChartProps) {
  const resolvedDims: BreakdownDimension[] = dimensions ?? (parts ? [{ id: "default", label: title, parts }] : []);
  const [dimId, setDimId] = useState(resolvedDims[0]?.id ?? "");
  const periodOptions = normalizePeriods(periods);
  const [activePeriod, setActivePeriod] = useControlled(period, defaultPeriod ?? periodOptions[0]?.value ?? "", onPeriodChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = resolvedDims.find((d) => d.id === dimId) ?? resolvedDims[0];
  const sorted = [...(active?.parts ?? [])].sort((a, b) => b.value - a.value);
  const rawTotal = sorted.reduce((sum, p) => sum + p.value, 0);
  const total = rawTotal || 1;
  const fmt = (n: number) => `${format(n)}${unit}`;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-time">{totalLabel} {fmt(rawTotal)}</span>
        </div>
        <div className="cf-fold-actions">
          {periodOptions.length > 0 && (
            <SegmentedControl
              aria-label={`${title} period`}
              value={activePeriod}
              onChange={setActivePeriod}
              options={periodOptions}
            />
          )}
          {resolvedDims.length > 1 && (
            <SegmentedControl
              aria-label={`${title} grouping`}
              value={active?.id ?? ""}
              onChange={setDimId}
              options={resolvedDims.map((d) => ({ value: d.id, label: d.label }))}
            />
          )}
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-context-bar" role="img" aria-label={sorted.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}>
          {sorted.map((part, idx) => (
            <span key={part.id} style={{ width: `${(part.value / total) * 100}%`, "--cf-shade": `${Math.max(24, 100 - idx * 18)}%` } as React.CSSProperties} />
          ))}
        </div>
        <ul className="cf-breakdown-list">
          {sorted.map((part, idx) => (
            <li key={part.id}>
              <span className="cf-swatch" style={{ "--cf-shade": `${Math.max(24, 100 - idx * 18)}%` } as React.CSSProperties} />
              <span>{part.label}</span>
              {!compact && part.note && <span className="cf-muted">{part.note}</span>}
              <span className="cf-time">{fmt(part.value)} ({Math.round((part.value / total) * 100)}%)</span>
            </li>
          ))}
        </ul>
      </div>
      {footer && <footer className="cf-card-foot">{footer}</footer>}
    </section>
  );
}

export interface UsageDayBar {
  label: string;
  segments: { provider: string; value: number }[];
  live?: boolean;
}

export interface MeteringDataPoint {
  label: string;
  value?: number;
  breakdown?: Record<string, number>;
  live?: boolean;
}

export interface MeteringChartProps {
  title?: string;
  days?: UsageDayBar[];
  data?: MeteringDataPoint[];
  totals?: { label: string; value: ReactNode }[];
  period?: string;
  live?: boolean;
  badge?: ReactNode;
  unit?: string;
  format?: (n: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Daily stacked usage bars by model provider with a live current bar indicator. */
export function MeteringChart({
  title = "Daily usage", days, data, totals: summaryTotals, period, live = false, badge,
  unit = "", format = (n) => n.toLocaleString(), headingLevel = 3, className,
}: MeteringChartProps) {
  const [table, setTable] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const resolvedDays: UsageDayBar[] = days ?? (data ?? []).map((d, idx, arr) => ({
    label: d.label,
    live: d.live ?? (live && idx === arr.length - 1),
    segments: d.breakdown
      ? Object.entries(d.breakdown).map(([provider, val]) => ({ provider, value: val }))
      : [{ provider: "Usage", value: d.value ?? 0 }],
  }));
  const providers = Array.from(new Set(resolvedDays.flatMap((d) => d.segments.map((s) => s.provider))));
  const totals = resolvedDays.map((d) => d.segments.reduce((s, x) => s + x.value, 0));
  const max = niceMax(Math.max(0, ...totals));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <div className="cf-int-head">
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {live && <Badge tone="accent" dot="live">Live</Badge>}
            {badge}
          </div>
          {period && <span className="cf-time">{period}</span>}
        </div>
        <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
      </header>
      <div className="cf-card-body">
        {summaryTotals && summaryTotals.length > 0 && (
          <ul className="cf-legend">
            {summaryTotals.map((t) => (
              <li key={t.label}>
                <span className="cf-muted">{t.label}</span>
                <strong>{t.value}</strong>
              </li>
            ))}
          </ul>
        )}
        {table ? (
          <div className="cf-table-scroll" tabIndex={0} role="region" aria-label={`${title} table`}>
            <table className="cf-table">
              <thead><tr><th scope="col">Day</th>{providers.map((p) => <th key={p} scope="col" data-align="end">{p}</th>)}</tr></thead>
              <tbody>
                {resolvedDays.map((d) => (
                  <tr key={d.label}>
                    <th scope="row">{d.label}{d.live ? " (live)" : ""}</th>
                    {providers.map((p) => <td key={p} data-align="end">{format(d.segments.find((s) => s.provider === p)?.value ?? 0)}{unit}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <ul className="cf-legend">
              {providers.map((p, idx) => (
                <li key={p} data-tone={chartTones[idx % 4]}>
                  <span className="cf-swatch cf-swatch-tone" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <div className="cf-meter-bars" role="img" aria-label={`${title}, ${resolvedDays.length} periods`}>
              {resolvedDays.map((d) => {
                const total = d.segments.reduce((s, x) => s + x.value, 0);
                return (
                  <div key={d.label} className="cf-meter-col" data-live={d.live || undefined}>
                    <div className="cf-meter-stack" style={{ height: `${(total / max) * 100}%` }}>
                      {d.segments.map((seg) => {
                        const idx = providers.indexOf(seg.provider);
                        return (
                          <span
                            key={seg.provider}
                            data-tone={chartTones[idx % 4]}
                            style={{ height: `${total > 0 ? (seg.value / total) * 100 : 0}%` }}
                            title={`${d.label} · ${seg.provider}: ${format(seg.value)}${unit}`}
                          />
                        );
                      })}
                    </div>
                    <span className="cf-time">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export interface ForecastPoint {
  label: string;
  actual?: number;
  projected?: number;
  low?: number;
  high?: number;
}

export interface TokenForecastProps {
  title?: string;
  points: ForecastPoint[];
  limit?: number;
  format?: (n: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Historical usage extended with a projected line and uncertainty band. */
export function TokenForecast({ title = "Token forecast", points, limit, format = (n) => n.toLocaleString(), headingLevel = 3, className }: TokenForecastProps) {
  const [table, setTable] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const max = niceMax(Math.max(limit ?? 0, ...points.flatMap((p) => [p.actual ?? 0, p.high ?? p.projected ?? 0])));
  const xAt = (i: number) => (points.length < 2 ? 50 : (i / (points.length - 1)) * 100);
  const yAt = (v: number) => 100 - (Math.max(0, v) / max) * 94;

  const actualPts = points.map((p, i) => (p.actual !== undefined ? `${xAt(i)},${yAt(p.actual)}` : null)).filter(Boolean).join(" ");
  const projPts = points.map((p, i) => (p.projected !== undefined ? `${xAt(i)},${yAt(p.projected)}` : null)).filter(Boolean).join(" ");
  const bandIdx = points.map((p, i) => (p.low !== undefined && p.high !== undefined ? { i, low: p.low, high: p.high } : null)).filter((x): x is { i: number; low: number; high: number } => Boolean(x));
  const bandPath = bandIdx.length > 1
    ? `M${bandIdx.map((b) => `${xAt(b.i)} ${yAt(b.high)}`).join("L")}L${[...bandIdx].reverse().map((b) => `${xAt(b.i)} ${yAt(b.low)}`).join("L")}Z`
    : "";

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
      </header>
      <div className="cf-card-body">
        {table ? (
          <div className="cf-table-scroll" tabIndex={0} role="region" aria-label={`${title} table`}>
            <table className="cf-table">
              <thead><tr><th scope="col">Period</th><th scope="col" data-align="end">Actual</th><th scope="col" data-align="end">Forecast</th></tr></thead>
              <tbody>{points.map((p) => <tr key={p.label}><th scope="row">{p.label}</th><td data-align="end">{p.actual !== undefined ? format(p.actual) : "—"}</td><td data-align="end">{p.projected !== undefined ? format(p.projected) : "—"}</td></tr>)}</tbody>
            </table>
          </div>
        ) : (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="cf-forecast-svg" role="img" aria-label={`${title} from ${points[0]?.label ?? ""} to ${points.at(-1)?.label ?? ""}`}>
              {limit !== undefined && <line x1="0" x2="100" y1={yAt(limit)} y2={yAt(limit)} className="cf-forecast-limit" vectorEffect="non-scaling-stroke" />}
              {bandPath && <path d={bandPath} className="cf-forecast-band" />}
              {actualPts && <polyline fill="none" points={actualPts} className="cf-forecast-actual" vectorEffect="non-scaling-stroke" />}
              {projPts && <polyline fill="none" points={projPts} className="cf-forecast-proj" vectorEffect="non-scaling-stroke" />}
            </svg>
            <div className="cf-trend-ends cf-time" aria-hidden="true"><span>{points[0]?.label}</span><span>{points.at(-1)?.label}</span></div>
          </>
        )}
      </div>
    </section>
  );
}

export interface ExperimentVariant {
  id: string;
  name: string;
  samples: number;
  metrics: Record<string, { value: string; rate: number; delta?: string }>;
  winner?: boolean;
}

export interface ExperimentCardProps {
  title: string;
  status: string;
  metrics: { id: string; label: string }[];
  variants: ExperimentVariant[];
  confidence?: number | string;
  sampleSize?: number;
  winner?: string;
  onPromote?: (variantId: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A/B test summary card with metric switcher and winner highlight. */
export function ExperimentCard({
  title, status, metrics, variants, confidence, sampleSize, winner, onPromote, headingLevel = 3, className,
}: ExperimentCardProps) {
  const [metricId, setMetricId] = useState(metrics[0]?.id ?? "");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const confText = typeof confidence === "number"
    ? `${confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence)}% confidence`
    : confidence;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">
            {status}
            {confText ? ` · ${confText}` : ""}
            {sampleSize !== undefined ? ` · ${sampleSize.toLocaleString()} total samples` : ""}
          </span>
        </div>
        {metrics.length > 1 && (
          <SegmentedControl aria-label="Metric" value={metricId} onChange={setMetricId} options={metrics.map((m) => ({ value: m.id, label: m.label }))} />
        )}
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {variants.map((v) => {
          const m = v.metrics[metricId];
          const isWinner = Boolean(v.winner || (winner && (winner === v.id || winner === v.name)));
          return (
            <li key={v.id} className="cf-exp-row">
              <div className="cf-int-head">
                <strong>{v.name}</strong>
                {isWinner && <Badge tone="success">Winner</Badge>}
                <span className="cf-time">{v.samples.toLocaleString()} runs</span>
                {onPromote && isWinner && (
                  <Button size="sm" variant="secondary" onClick={() => onPromote(v.id)}>Promote</Button>
                )}
              </div>
              {m && (
                <div className="cf-exp-metric">
                  <div className="cf-bar"><span style={{ width: `${Math.min(100, Math.round(m.rate * 100))}%`, background: isWinner ? "var(--cf-success)" : "var(--cf-accent)" }} /></div>
                  <span className="cf-time">{m.value}{m.delta ? ` (${m.delta})` : ""}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export type CalendarView = "day" | "week" | "month" | "year" | "agenda";

export interface CalendarEventItem {
  id: string;
  date: IsoDate;
  title: string;
  time?: string;
  tone?: Tone;
  people?: string[];
  link?: string;
}

export interface EventCalendarProps {
  title?: string;
  events: CalendarEventItem[];
  date?: IsoDate;
  defaultDate?: IsoDate;
  onDateChange?: (date: IsoDate) => void;
  view?: CalendarView;
  defaultView?: CalendarView;
  onViewChange?: (view: CalendarView) => void;
  views?: CalendarView[];
  onSelectEvent?: (event: CalendarEventItem) => void;
  onAddEvent?: (date: IsoDate) => void;
  now?: IsoDate;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const viewLabels: Record<CalendarView, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  year: "Year",
  agenda: "Agenda",
};

/** Multi-view calendar showing scheduled agent runs and deadlines. */
export function EventCalendar({
  title = "Schedule", events, date, defaultDate = today(), onDateChange,
  view: viewProp, defaultView = "month", onViewChange, views,
  onSelectEvent, onAddEvent, now, headingLevel = 3, className,
}: EventCalendarProps) {
  const [view, setView] = useControlled<CalendarView>(viewProp, defaultView, onViewChange);
  const [selected, setSelected] = useControlled<IsoDate>(date, defaultDate, onDateChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const weeks = monthWeeks(selected);
  const activeWeek = weeks.find((w) => w.includes(selected)) ?? weeks[0] ?? [];
  const dayEvents = events.filter((e) => e.date === selected);
  const weekEvents = events.filter((e) => activeWeek.includes(e.date));
  const yearPrefix = selected.slice(0, 4);
  const yearEvents = events.filter((e) => e.date.startsWith(yearPrefix));
  const availableViews: CalendarView[] = views ?? (viewProp || onViewChange ? ["day", "week", "month", "year", "agenda"] : ["month", "agenda"]);

  const renderEventRow = (ev: CalendarEventItem, showDate = false) => (
    <li key={ev.id} className="cf-change-row" data-tone={ev.tone ?? "accent"}>
      <span className="cf-dot" aria-hidden="true" />
      <span>{ev.title}</span>
      {ev.people && ev.people.length > 0 && <span className="cf-muted">{ev.people.join(", ")}</span>}
      {showDate ? (
        <span className="cf-time">{formatDate(ev.date)}{ev.time ? ` · ${ev.time}` : ""}</span>
      ) : (
        ev.time && <span className="cf-time">{ev.time}</span>
      )}
      {ev.link && <a className="cf-link cf-time" href={ev.link}>Join</a>}
      {onSelectEvent && <Button size="sm" variant="ghost" onClick={() => onSelectEvent(ev)}>Open</Button>}
    </li>
  );

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">{formatDate(selected, { month: "long", year: "numeric" })}</span>
        </div>
        <div className="cf-fold-actions">
          {onAddEvent && <Button size="sm" variant="secondary" onClick={() => onAddEvent(selected)}>Add event</Button>}
          <SegmentedControl
            aria-label="Calendar view"
            value={view}
            onChange={(v) => setView(v as CalendarView)}
            options={availableViews.map((v) => ({ value: v, label: viewLabels[v] }))}
          />
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        {view === "month" || view === "week" ? (
          <>
            <table className="cf-month cf-cal-grid" role="grid" aria-label={formatDate(selected, { month: "long", year: "numeric" })}>
              <thead><tr>{weeks[0]!.map((d) => <th key={d} scope="col">{formatDate(d, { weekday: "narrow" })}</th>)}</tr></thead>
              <tbody>
                {(view === "week" ? [activeWeek] : weeks).map((week) => (
                  <tr key={week[0]}>
                    {week.map((d) => {
                      const count = events.filter((e) => e.date === d).length;
                      const isNow = now !== undefined && d === now;
                      return (
                        <td key={d} role="gridcell" aria-selected={d === selected} data-edge={d === selected || undefined} data-today={isNow || undefined}>
                          <button type="button" data-outside={d.slice(0, 7) !== selected.slice(0, 7) || undefined} onClick={() => setSelected(d)}>
                            {Number(d.slice(8))}
                            {count > 0 && <span className="cf-cal-dot" aria-label={`${count} events`} />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="cf-rows" aria-label={view === "week" ? "Events this week" : `Events on ${formatDate(selected)}`}>
              {(view === "week" ? weekEvents : dayEvents).length === 0
                ? <li className="cf-muted">Nothing scheduled for {formatDate(selected)}.</li>
                : (view === "week" ? weekEvents : dayEvents).map((ev) => renderEventRow(ev, view === "week"))}
            </ul>
          </>
        ) : view === "day" ? (
          <ul className="cf-rows" aria-label={`Events on ${formatDate(selected)}`}>
            {dayEvents.length === 0 ? <li className="cf-muted">Nothing scheduled for {formatDate(selected)}.</li> : dayEvents.map((ev) => renderEventRow(ev, false))}
          </ul>
        ) : view === "year" ? (
          <ul className="cf-rows" aria-label={`Events in ${yearPrefix}`}>
            {yearEvents.length === 0 ? <li className="cf-muted">Nothing scheduled in {yearPrefix}.</li> : yearEvents.map((ev) => renderEventRow(ev, true))}
          </ul>
        ) : (
          <ul className="cf-rows">
            {events.map((ev) => renderEventRow(ev, true))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Alias for `EventCalendar`. */
export const Calendar = EventCalendar;
export type CalendarProps = EventCalendarProps;

export interface LocalModelSpec {
  id: string;
  name: string;
  memoryGb: number;
  quantization?: string;
  pullLayers?: { name: string; doneMb: number; totalMb: number }[];
}

export interface ModelFitProps {
  title?: string;
  availableGb: number;
  models: LocalModelSpec[];
  machine?: string;
  quants?: string[];
  quant?: string;
  defaultQuant?: string;
  onQuantChange?: (quant: string) => void;
  onPull?: (model: LocalModelSpec) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Local model memory fit comparison and layered download progress. */
export function ModelFit({
  title = "Local models", availableGb, models, machine, quants, quant, defaultQuant, onQuantChange,
  onPull, headingLevel = 3, className,
}: ModelFitProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [activeQuant, setActiveQuant] = useControlled(quant, defaultQuant ?? quants?.[0] ?? "", onQuantChange);
  const shownModels = quants && activeQuant
    ? models.filter((m) => !m.quantization || m.quantization === activeQuant)
    : models;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {machine && <span className="cf-muted">{machine}</span>}
        </div>
        <div className="cf-fold-actions">
          {quants && quants.length > 0 && (
            <SegmentedControl
              aria-label="Quantization"
              value={activeQuant}
              onChange={setActiveQuant}
              options={quants.map((q) => ({ value: q, label: q }))}
            />
          )}
          <span className="cf-time">{availableGb} GB free</span>
        </div>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {shownModels.map((m) => {
          const fit = m.memoryGb <= availableGb * 0.8 ? { label: "Fits easily", tone: "success" as const }
            : m.memoryGb <= availableGb ? { label: "Tight fit", tone: "warning" as const }
            : { label: "Too large", tone: "danger" as const };
          return (
            <li key={m.id} className="cf-modelfit-row">
              <div className="cf-change-row">
                <span className="cf-fold-text">
                  <strong>{m.name}</strong>
                  <span className="cf-muted">{m.memoryGb} GB{m.quantization ? ` · ${m.quantization}` : ""}</span>
                </span>
                <Badge tone={fit.tone}>{fit.label}</Badge>
                {onPull && <Button size="sm" variant="secondary" disabled={m.memoryGb > availableGb} onClick={() => onPull(m)}>Pull</Button>}
              </div>
              {m.pullLayers && m.pullLayers.length > 0 && (
                <ul className="cf-layer-list">
                  {m.pullLayers.map((layer) => {
                    const pct = layer.totalMb > 0 ? Math.min(100, Math.round((layer.doneMb / layer.totalMb) * 100)) : 100;
                    return (
                      <li key={layer.name}>
                        <span className="cf-time">{layer.name}</span>
                        <span className="cf-bar"><span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} /></span>
                        <span className="cf-time">{pct}%</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export interface PullLayer {
  id: string;
  label: string;
  kind?: "manifest" | "weights" | "tokenizer" | "config";
  doneBytes: number;
  totalBytes: number;
  status?: RunStatus;
}

export interface ModelPullProps {
  model: string;
  tag?: string;
  status?: "queued" | "pulling" | "paused" | "done" | "failed";
  layers: PullLayer[];
  speedBytesPerSec?: number;
  onPauseToggle?: () => void;
  onRetry?: () => void;
  onCancel?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function formatSize(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes >= 1e3) return `${Math.round(bytes / 1e3)} KB`;
  return `${bytes} B`;
}

/** Layered local-model download progress with speed, ETA, and pause/retry controls. */
export function ModelPull({
  model, tag, status = "pulling", layers, speedBytesPerSec, onPauseToggle, onRetry, onCancel, headingLevel = 3, className,
}: ModelPullProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const totalBytes = layers.reduce((acc, l) => acc + Math.max(0, l.totalBytes), 0);
  const doneBytes = layers.reduce((acc, l) => acc + Math.min(Math.max(0, l.doneBytes), Math.max(0, l.totalBytes)), 0);
  const pct = totalBytes > 0 ? Math.min(100, Math.round((doneBytes / totalBytes) * 100)) : status === "done" ? 100 : 0;
  const remaining = Math.max(0, totalBytes - doneBytes);
  const etaMs = speedBytesPerSec && speedBytesPerSec > 0 && remaining > 0 ? (remaining / speedBytesPerSec) * 1000 : undefined;
  const tone: Tone = status === "done" ? "success" : status === "failed" ? "danger" : status === "paused" ? "warning" : status === "pulling" ? "accent" : "neutral";
  const statusText = { queued: "Queued", pulling: "Pulling", paused: "Paused", done: "Ready", failed: "Failed" }[status];

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-fold-text">
          <Heading id={titleId} className="cf-card-title">
            {model}{tag ? <span className="cf-muted"> :{tag}</span> : null}
          </Heading>
          <span className="cf-time">
            {formatSize(doneBytes)} / {formatSize(totalBytes)} ({pct}%)
            {speedBytesPerSec && status === "pulling" ? ` · ${formatSize(speedBytesPerSec)}/s` : ""}
            {etaMs !== undefined && status === "pulling" ? ` · ETA ${formatDuration(etaMs)}` : ""}
          </span>
        </div>
        <span role="status"><Badge tone={tone} dot={status === "pulling" ? "live" : true}>{statusText}</Badge></span>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-bar" role="progressbar" aria-label={`${model} download progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%`, background: `var(--cf-${tone === "neutral" ? "ink-muted" : tone})` }} />
        </div>
        <ul className="cf-layer-list" aria-label="Download layers">
          {layers.map((layer) => {
            const lPct = layer.totalBytes > 0 ? Math.min(100, Math.round((layer.doneBytes / layer.totalBytes) * 100)) : 100;
            const lStatus = layer.status ?? (lPct >= 100 ? "done" : status === "failed" ? "failed" : lPct > 0 ? "running" : "queued");
            return (
              <li key={layer.id}>
                <span className="cf-time">{layer.label}</span>
                <span className="cf-bar">
                  <span style={{ width: `${lPct}%`, background: `var(--cf-${statusTone[lStatus] === "neutral" ? "ink-muted" : statusTone[lStatus]})` }} />
                </span>
                <span className="cf-time">{lPct}%</span>
              </li>
            );
          })}
        </ul>
      </div>
      {(onPauseToggle || onRetry || onCancel) && status !== "done" && (
        <footer className="cf-card-foot">
          {onPauseToggle && (status === "pulling" || status === "paused") && (
            <Button size="sm" variant="secondary" onClick={onPauseToggle}>{status === "paused" ? "Resume" : "Pause"}</Button>
          )}
          {onRetry && status === "failed" && <Button size="sm" variant="primary" onClick={onRetry}>Retry</Button>}
          {onCancel && <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}
        </footer>
      )}
    </section>
  );
}
