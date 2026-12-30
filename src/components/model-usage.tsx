"use client";
import { useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ToggleGroup } from "./actions.js";

export type ModelUsageMetric = "tokens" | "cost" | "requests";

/** Cost is in dollars. */
export type ModelUsageAmounts = Partial<Record<ModelUsageMetric, number>>;

export interface ModelUsageModel {
  id: string;
  name: string;
  usage: ModelUsageAmounts;
  /** What the usage went into, by task kind. Adds the task list. */
  tasks?: Record<string, ModelUsageAmounts>;
}

export interface ModelUsageCompany {
  id: string;
  name: string;
  color?: string;
  logo?: ReactNode;
  models: ModelUsageModel[];
}

export interface ModelUsageKind {
  label: string;
  color: string;
  icon?: ReactNode;
}

export interface ModelUsageProps {
  /** One bar each. Up to five read best. */
  companies: ModelUsageCompany[];
  title?: string;
  /** Measures to switch between. One alone hides the switch. */
  metrics?: ModelUsageMetric[];
  metric?: ModelUsageMetric;
  defaultMetric?: ModelUsageMetric;
  onMetricChange?: (metric: ModelUsageMetric) => void;
  /** Totals of the period before, for the change. */
  previous?: ModelUsageAmounts;
  /** Names the period before, as in "+38% since last week". */
  since?: string;
  /** Adds task kinds, or changes the built-in ones. */
  kinds?: Record<string, ModelUsageKind>;
  emptyLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const METRIC_LABEL: Record<ModelUsageMetric, string> = { tokens: "Tokens", cost: "Cost", requests: "Requests" };
const ALL_METRICS: ModelUsageMetric[] = ["tokens", "cost", "requests"];

const COLORS = [
  "light-dark(#c2613a, #e08a63)",
  "light-dark(#17805f, #4fbf98)",
  "light-dark(#3a6fd0, #7aa6f5)",
  "light-dark(#7a55c7, #ab8df0)",
  "light-dark(#a36a00, #dba94a)",
];

const KINDS: Record<string, ModelUsageKind> = {
  coding: { label: "Coding", color: COLORS[2]! },
  research: { label: "Research", color: COLORS[3]! },
  writing: { label: "Writing", color: COLORS[0]! },
  support: { label: "Support", color: COLORS[1]! },
  data: { label: "Data", color: COLORS[4]! },
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 3 });
const money = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 3, style: "currency", currency: "USD" });

const amount = (value: number | undefined) => (value !== undefined && Number.isFinite(value) && value > 0 ? value : 0);
const short = (value: number, metric: ModelUsageMetric) => (metric === "cost" ? money : compact).format(value);
const withUnit = (value: number, metric: ModelUsageMetric) => (metric === "cost" ? money.format(value) : `${compact.format(value)} ${metric}`);

function share(part: number, whole: number): string {
  if (part <= 0 || whole <= 0) return "0%";
  const percent = (part / whole) * 100;
  return percent < 1 ? "<1%" : `${Math.round(percent)}%`;
}

/** How much each company's models were used, as one stacked bar per company. */
export function ModelUsage({
  companies,
  title = "Model usage",
  metrics = ALL_METRICS,
  metric: metricProp,
  defaultMetric,
  onMetricChange,
  previous,
  since = "last week",
  kinds,
  emptyLabel = "No usage yet",
  headingLevel = 3,
  className,
}: ModelUsageProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const first = metrics[0] ?? "tokens";
  const [metric, setMetric] = useControlled<ModelUsageMetric>(metricProp, defaultMetric ?? first, onMetricChange);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const bars = useRef(new Map<string, HTMLButtonElement>());

  // Sorted by the first measure only, so segments keep their place and shade when the measure changes.
  const rows = useMemo(
    () =>
      companies.map((company, index) => ({
        ...company,
        color: company.color ?? COLORS[index % COLORS.length]!,
        models: [...company.models].sort((a, b) => amount(b.usage[first]) - amount(a.usage[first])),
      })),
    [companies, first],
  );
  const totals = rows.map((row) => row.models.reduce((sum, m) => sum + amount(m.usage[metric]), 0));
  const total = totals.reduce((sum, value) => sum + value, 0);
  const highest = Math.max(0, ...totals);

  const activeIndex = rows.findIndex((row) => row.id === (hovered ?? focused));
  const active = rows[activeIndex];
  const tabStop = rows.some((row) => row.id === cursor) ? cursor : rows[0]?.id;

  const before = amount(previous?.[metric]);
  const change = before > 0 ? Math.round(((total - before) / before) * 100) : undefined;
  // More spend is not good news, so only tokens and requests are coloured.
  const changeTone = !change || metric === "cost" ? "neutral" : change > 0 ? "success" : "danger";

  const hasTasks = rows.some((row) => row.models.some((m) => m.tasks));
  const tasks = new Map<string, number>();
  for (const row of active ? [active] : rows) {
    for (const model of row.models) {
      for (const [kind, used] of Object.entries(model.tasks ?? {})) {
        tasks.set(kind, (tasks.get(kind) ?? 0) + amount(used[metric]));
      }
    }
  }
  const taskTotal = [...tasks.values()].reduce((sum, value) => sum + value, 0);
  const taskRows = [...tasks].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const kindOf = (kind: string): ModelUsageKind => kinds?.[kind] ?? (Object.hasOwn(KINDS, kind) ? KINDS[kind]! : { label: kind, color: "var(--cf-line-strong)" });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      if (!active) return;
      event.stopPropagation();
      setHovered(null);
      setFocused(null);
      return;
    }
    const from = rows.findIndex((row) => bars.current.get(row.id) === event.target);
    if (from < 0) return;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const targets: Record<string, number> = { ArrowRight: from + forward, ArrowLeft: from - forward, Home: 0, End: rows.length - 1 };
    const to = targets[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const row = rows[to];
    if (!row) return;
    setHovered(null);
    setFocused(row.id);
    bars.current.get(row.id)?.focus();
  };

  return (
    <section className={cx("cf-card cf-mu", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-mu-head">
        <div>
          <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
          <p className="cf-mu-total">
            <strong>{withUnit(total, metric)}</strong>
            {change !== undefined && (
              <span className="cf-mu-change" data-tone={changeTone}>{change > 0 ? "+" : ""}{change}% since {since}</span>
            )}
          </p>
        </div>
        {metrics.length > 1 && (
          <ToggleGroup
            aria-label="Measure"
            options={metrics.map((value) => ({ value, label: METRIC_LABEL[value] }))}
            value={[metric]}
            onChange={([next]) => { if (next) setMetric(next as ModelUsageMetric); }}
          />
        )}
      </header>

      {total === 0 && <p className="cf-mu-empty">{emptyLabel}</p>}
      {rows.length > 0 && (
        <div
          className="cf-mu-chart"
          role="group"
          aria-label={`${METRIC_LABEL[metric]} by company`}
          style={{ "--cf-mu-count": rows.length } as CSSProperties}
          onKeyDown={onKeyDown}
          onMouseLeave={() => setHovered(null)}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null); }}
        >
          {rows.map((row, index) => (
            <button
              key={row.id}
              ref={(node) => { if (node) bars.current.set(row.id, node); else bars.current.delete(row.id); }}
              type="button"
              className="cf-mu-company"
              data-dim={(active && active.id !== row.id) || undefined}
              style={{ "--cf-mu-color": row.color, "--cf-mu-order": index } as CSSProperties}
              tabIndex={row.id === tabStop ? 0 : -1}
              aria-label={`${row.name}, ${withUnit(totals[index]!, metric)}`}
              aria-describedby={active?.id === row.id ? `${id}-card` : undefined}
              onMouseEnter={() => setHovered(row.id)}
              onFocus={() => { setCursor(row.id); setFocused(row.id); }}
              onClick={() => setFocused(row.id)}
            >
              <span className="cf-mu-plot">
                <span className="cf-mu-value">{short(totals[index]!, metric)}</span>
                <span className="cf-mu-bar" style={{ height: `${highest > 0 ? (totals[index]! / highest) * 100 : 0}%` }}>
                  {row.models.map((model, shade) => (
                    <span
                      key={model.id}
                      style={{
                        height: `${totals[index]! > 0 ? (amount(model.usage[metric]) / totals[index]!) * 100 : 0}%`,
                        "--cf-mu-shade": `${Math.max(30, 100 - shade * 24)}%`,
                      } as CSSProperties}
                    />
                  ))}
                </span>
              </span>
              <span className="cf-mu-label">
                {row.logo && <span className="cf-mu-logo">{row.logo}</span>}
                <span className="cf-mu-name" data-logo={row.logo ? true : undefined}>{row.name}</span>
              </span>
            </button>
          ))}

          {active && (
            <div
              key={active.id}
              id={`${id}-card`}
              role="tooltip"
              className="cf-mu-card"
              data-side={activeIndex < rows.length / 2 ? "end" : "start"}
              style={{ "--cf-mu-index": activeIndex } as CSSProperties}
            >
              <p className="cf-mu-card-title">{active.name} <span>{withUnit(totals[activeIndex]!, metric)}</span></p>
              {active.models.length === 0 ? <p className="cf-muted">No models</p> : (
                <ul>
                  {active.models.map((model, shade) => (
                    <li key={model.id}>
                      <span
                        className="cf-mu-swatch" aria-hidden="true"
                        style={{ "--cf-mu-color": active.color, "--cf-mu-shade": `${Math.max(30, 100 - shade * 24)}%` } as CSSProperties}
                      />
                      <span className="cf-mu-model">{model.name}</span>
                      <span>{short(amount(model.usage[metric]), metric)}</span>
                      <span className="cf-mu-share">{share(amount(model.usage[metric]), totals[activeIndex]!)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {hasTasks && (
        <div className="cf-mu-tasks">
          <p className="cf-muted" id={`${id}-tasks`}>What it went into: {active ? active.name : "all models"}</p>
          {taskRows.length === 0 ? <p className="cf-muted">No tasks recorded</p> : (
            <ul aria-labelledby={`${id}-tasks`}>
              {taskRows.map(([kind, value]) => {
                const { label, color, icon } = kindOf(kind);
                return (
                  <li key={kind}>
                    <span className="cf-mu-kind" aria-hidden="true" style={{ "--cf-mu-color": color } as CSSProperties}>{icon}</span>
                    <span className="cf-mu-model">{label}</span>
                    <span>{short(value, metric)}</span>
                    <span className="cf-mu-share">{share(value, taskTotal)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
