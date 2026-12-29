"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { niceMax } from "../lib/series.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export interface CompactionTurn {
  turn: number;
  tokens: number;
  compacted?: boolean;
  savedTokens?: number;
}

export interface ContextCompactionProps {
  title?: string;
  limit: number;
  turns: CompactionTurn[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Turn-by-turn context window growth with compaction drop markers. */
export function ContextCompaction({ title = "Context compaction", limit, turns, headingLevel = 3, className }: ContextCompactionProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const max = Math.max(limit, ...turns.map((t) => t.tokens));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">Limit {limit.toLocaleString()} tok</span>
      </header>
      <div className="cf-card-body">
        <div className="cf-meter-bars" role="img" aria-label={`${title}, ${turns.length} turns`}>
          {turns.map((t) => (
            <div key={t.turn} className="cf-meter-col">
              <div className="cf-meter-stack" style={{ height: `${Math.round((t.tokens / max) * 100)}%` }}>
                <span
                  data-tone={t.compacted ? "success" : t.tokens > limit * 0.85 ? "warning" : "accent"}
                  style={{ height: "100%" }}
                  title={`Turn ${t.turn}: ${t.tokens.toLocaleString()} tok${t.compacted ? " (compacted)" : ""}`}
                />
              </div>
              <span className="cf-time">T{t.turn}{t.compacted ? "*" : ""}</span>
            </div>
          ))}
        </div>
        {turns.some((t) => t.compacted) && (
          <p className="cf-muted" style={{ marginTop: 8 }}>* Summarised older messages to stay within context window.</p>
        )}
      </div>
    </section>
  );
}

export interface RepoArea {
  path: string;
  files: number;
  activeAgent?: string;
  recentEdits: number;
}

export interface RepoMapProps {
  title?: string;
  areas: RepoArea[];
  onSelectArea?: (area: RepoArea) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Proportional codebase area map highlighting active agents and recent edit counts. */
export function RepoMap({ title = "Repository map", areas, onSelectArea, headingLevel = 3, className }: RepoMapProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const maxFiles = Math.max(1, ...areas.map((a) => a.files));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{areas.reduce((s, a) => s + a.files, 0)} files</span>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {areas.map((area) => (
          <li key={area.path} className="cf-sched-row">
            <span className="cf-fold-text">
              <span className="cf-int-head">
                {onSelectArea ? (
                  <button type="button" className="cf-inline-link cf-mono" onClick={() => onSelectArea(area)}>{area.path}</button>
                ) : <strong className="cf-mono">{area.path}</strong>}
                {area.activeAgent && <Badge tone="accent" dot>{area.activeAgent}</Badge>}
              </span>
              <span className="cf-muted">{area.files} files · {area.recentEdits} edits</span>
            </span>
            <div className="cf-sched-meter">
              <span className="cf-bar"><span style={{ width: `${Math.round((area.files / maxFiles) * 100)}%`, background: area.activeAgent ? "var(--cf-accent)" : "var(--cf-line-strong)" }} /></span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface AgentTimeSplitProps {
  title?: string;
  workingMs: number;
  toolMs: number;
  waitingMs: number;
  idleMs: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Proportional split of agent wall-clock time across working, tool calls, human wait, and idle. */
export function AgentTimeSplit({ title = "Time split", workingMs, toolMs, waitingMs, idleMs, headingLevel = 3, className }: AgentTimeSplitProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const parts: { label: string; ms: number; tone: Tone }[] = [
    { label: "Working", ms: workingMs, tone: "accent" },
    { label: "Tools", ms: toolMs, tone: "success" },
    { label: "Waiting", ms: waitingMs, tone: "warning" },
    { label: "Idle", ms: idleMs, tone: "neutral" },
  ];
  const total = parts.reduce((s, p) => s + p.ms, 0) || 1;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{formatDuration(total)}</span>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-split-bar" role="img" aria-label={parts.map((p) => `${p.label} ${formatDuration(p.ms)}`).join(", ")}>
          {parts.map((p) => (
            <span key={p.label} data-tone={p.tone} style={{ width: `${(p.ms / total) * 100}%` }} />
          ))}
        </div>
        <ul className="cf-legend" style={{ marginBottom: 0 }}>
          {parts.map((p) => (
            <li key={p.label} data-tone={p.tone}>
              <span className="cf-swatch cf-swatch-tone" />
              <span>{p.label}</span>
              <strong>{formatDuration(p.ms)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export interface LatencyBucket {
  label: string;
  p50Ms: number;
  p95Ms: number;
}

export interface LatencyRangeProps {
  title?: string;
  buckets: LatencyBucket[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Median-to-tail (p50–p95) latency range chart with accessible table view. */
export function LatencyRange({ title = "Latency range", buckets, headingLevel = 3, className }: LatencyRangeProps) {
  const [table, setTable] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const max = niceMax(Math.max(1, ...buckets.map((b) => b.p95Ms)));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
      </header>
      <div className="cf-card-body">
        {table ? (
          <div className="cf-table-scroll" tabIndex={0}>
            <table className="cf-table">
              <thead><tr><th scope="col">Bucket</th><th scope="col" data-align="end">p50</th><th scope="col" data-align="end">p95</th></tr></thead>
              <tbody>
                {buckets.map((b) => (
                  <tr key={b.label}><th scope="row">{b.label}</th><td data-align="end">{formatDuration(b.p50Ms)}</td><td data-align="end">{formatDuration(b.p95Ms)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cf-meter-bars" role="img" aria-label={`${title}, ${buckets.length} buckets`}>
            {buckets.map((b) => {
              const bottom = Math.round((b.p50Ms / max) * 100);
              const height = Math.max(4, Math.round(((b.p95Ms - b.p50Ms) / max) * 100));
              return (
                <div key={b.label} className="cf-meter-col">
                  <div className="cf-range-track">
                    <span className="cf-range-span" style={{ bottom: `${bottom}%`, height: `${height}%` }} title={`${b.label}: p50 ${formatDuration(b.p50Ms)}, p95 ${formatDuration(b.p95Ms)}`} />
                  </div>
                  <span className="cf-time">{b.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export interface TokenBudgetProps {
  label?: string;
  used: number;
  budget: number;
  runsCount?: number;
  className?: string;
}

/** Compact per-run or session token budget gauge with warning thresholds. */
export function TokenBudget({ label = "Token budget", used, budget, runsCount, className }: TokenBudgetProps) {
  const ratio = budget > 0 ? used / budget : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  const tone: Tone = ratio >= 1 ? "danger" : ratio >= 0.8 ? "warning" : "accent";

  return (
    <div className={cx("cf-card cf-card-body cf-usage", className)} data-tone={tone}>
      <div className="cf-usage-line">
        <span>{label}</span>
        <strong>{used.toLocaleString()} / {budget.toLocaleString()} ({pct}%)</strong>
      </div>
      <div className="cf-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
      {runsCount !== undefined && (
        <span className="cf-muted">~{Math.round(used / Math.max(1, runsCount)).toLocaleString()} tokens/run across {runsCount} runs</span>
      )}
    </div>
  );
}

export interface ToolActivityRow {
  tool: string;
  counts: number[];
}

export interface ToolActivityProps {
  title?: string;
  days: string[];
  rows: ToolActivityRow[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Dot matrix showing relative tool invocation density across days. */
export function ToolActivity({ title = "Tool activity", days, rows, headingLevel = 3, className }: ToolActivityProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const max = Math.max(1, ...rows.flatMap((r) => r.counts));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">Peak {max}/day</span>
      </header>
      <div className="cf-table-scroll" tabIndex={0}>
        <table className="cf-table cf-activity-matrix">
          <thead><tr><th scope="col">Tool</th>{days.map((d) => <th key={d} scope="col" data-align="end">{d}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.tool}>
                <th scope="row" className="cf-mono">{r.tool}</th>
                {days.map((d, i) => {
                  const count = r.counts[i] ?? 0;
                  const level = count === 0 ? 0 : Math.ceil((count / max) * 4);
                  return (
                    <td key={d} data-align="end">
                      <span className="cf-heat-dot" data-level={level} title={`${r.tool} on ${d}: ${count}`} aria-hidden="true" />
                      <span className="cf-sr-only">{count}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared helpers for observability views                              */
/* ------------------------------------------------------------------ */

function ObsPixelMark({ seed, color, active = false, size = 16 }: { seed: string; color?: string; active?: boolean; size?: number }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      if (((hash >> (row * 2 + col)) & 1) === 1) {
        cells.push(row * 4 + col, row * 4 + (3 - col));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span
      className={cx("cf-pixel-mark", active && "cf-pixel-twinkle")}
      style={{ "--cf-mark-color": color ?? "var(--cf-accent)", width: size, height: size } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width={size} height={size}>
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.92" height="0.92" rx="0.15" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return n.toLocaleString();
}

function formatCompactUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0.00";
  if (n > 0 && n < 0.01) return `$${n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/* ------------------------------------------------------------------ */
/* AgentObservabilityStack                                             */
/* ------------------------------------------------------------------ */

export type SignalView = "lanes" | "trend" | "crew" | "blocks" | "limits" | "health" | "columns" | "custom";

export interface SignalFact {
  icon?: "time" | "handoff" | "alert" | "agents" | "tokens" | "runs";
  label: string;
}

export interface AgentSignal {
  id: string;
  title: string;
  value?: string;
  view: SignalView;
  facts?: SignalFact[];
  agent?: { id: string; name: string } | string;
  time?: string;
  icon?: ReactNode;
  color?: string;
  series?: number[];
  bars?: { label: string; value: number; tone?: Tone }[];
  render?: (signal: AgentSignal) => ReactNode;
}

export interface AgentObservabilityStackProps {
  signals: AgentSignal[];
  autoPlay?: boolean;
  interval?: number;
  label?: string;
  onChange?: (signal: AgentSignal, index: number) => void;
  className?: string;
}

const VIEW_COLORS: Record<SignalView, string> = {
  lanes: "var(--cf-accent)",
  trend: "var(--cf-accent)",
  crew: "var(--cf-purple, #7c3aed)",
  blocks: "var(--cf-danger)",
  limits: "var(--cf-warning)",
  health: "var(--cf-success)",
  columns: "var(--cf-teal, #0d9488)",
  custom: "var(--cf-accent)",
};

const FACT_GLYPH: Record<NonNullable<SignalFact["icon"]>, string> = {
  time: "◷",
  handoff: "⇄",
  alert: "!",
  agents: "◈",
  tokens: "◎",
  runs: "▶",
};

/** Rotating stack of compact live observability cards, one open at a time with keyboard stepping. */
export function AgentObservabilityStack({
  signals,
  autoPlay = true,
  interval = 4800,
  label = "Agent observability",
  onChange,
  className,
}: AgentObservabilityStackProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const reducedMotionRef = useRef(false);

  const safeIndex = signals.length > 0 ? Math.min(activeIndex, signals.length - 1) : 0;
  const active = signals[safeIndex];

  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  }, []);

  useEffect(() => {
    if (!autoPlay || paused || signals.length <= 1 || reducedMotionRef.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ms = Math.max(2000, interval);
    const id = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % signals.length;
        const sig = signals[next];
        if (sig) onChange?.(sig, next);
        return next;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [autoPlay, paused, interval, signals, onChange]);

  const selectIndex = (next: number, announce: boolean) => {
    if (signals.length === 0) return;
    const clamped = ((next % signals.length) + signals.length) % signals.length;
    setActiveIndex(clamped);
    setHoverIdx(null);
    const sig = signals[clamped];
    if (sig) {
      if (announce) {
        setAnnouncement(`${sig.title}${sig.value ? `, ${sig.value}` : ""}`);
      }
      onChange?.(sig, clamped);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (signals.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectIndex(safeIndex + 1, true);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectIndex(safeIndex - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectIndex(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectIndex(signals.length - 1, true);
    }
  };

  const renderSignalChart = (sig: AgentSignal) => {
    if (sig.view === "custom" && sig.render) return sig.render(sig);
    const vals = sig.series && sig.series.length > 0 ? sig.series : [32, 48, 41, 64, 58, 76, 70, 88];
    const maxVal = Math.max(1, ...vals);
    const color = sig.color ?? VIEW_COLORS[sig.view];

    if (sig.view === "trend") {
      const pts = vals.map((v, i) => {
        const x = vals.length > 1 ? (i / (vals.length - 1)) * 220 : 110;
        const y = 48 - (v / maxVal) * 40;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      return (
        <svg className="cf-obs-svg" viewBox="0 0 220 54" aria-hidden="true">
          <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts.join(" ")} />
          {vals.map((v, i) => {
            const x = vals.length > 1 ? (i / (vals.length - 1)) * 220 : 110;
            const y = 48 - (v / maxVal) * 40;
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={hoverIdx === i ? 4 : 2.5}
                fill={color}
                opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.35}
                onPointerEnter={() => setHoverIdx(i)}
                onPointerLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </svg>
      );
    }

    if (sig.view === "lanes" || sig.view === "crew") {
      const rows = sig.bars ?? [
        { label: "Lead", value: 78, tone: "accent" as const },
        { label: "Search", value: 54, tone: "success" as const },
        { label: "Verify", value: 38, tone: "warning" as const },
      ];
      return (
        <div className="cf-obs-lanes" aria-hidden="true">
          {rows.slice(0, 3).map((r, i) => (
            <div
              key={r.label}
              className="cf-obs-lane-row"
              data-dimmed={hoverIdx !== null && hoverIdx !== i ? "true" : undefined}
              onPointerEnter={() => setHoverIdx(i)}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <span className="cf-obs-lane-bar" data-tone={r.tone ?? "accent"} style={{ width: `${Math.min(100, Math.max(12, r.value))}%`, background: color }} />
            </div>
          ))}
        </div>
      );
    }

    const items: NonNullable<AgentSignal["bars"]> = sig.bars ?? vals.map((v, i) => ({ label: `${i + 1}`, value: v }));
    const itemMax = Math.max(1, ...items.map((b) => b.value));
    return (
      <div className="cf-obs-bars" aria-hidden="true">
        {items.map((b, i) => (
          <span
            key={`${b.label}-${i}`}
            className="cf-obs-bar"
            data-tone={b.tone}
            data-dimmed={hoverIdx !== null && hoverIdx !== i ? "true" : undefined}
            style={{
              height: `${Math.max(18, Math.round((b.value / itemMax) * 100))}%`,
              background: b.tone ? undefined : color,
            }}
            onPointerEnter={() => setHoverIdx(i)}
            onPointerLeave={() => setHoverIdx(null)}
          />
        ))}
      </div>
    );
  };

  if (signals.length === 0) {
    return (
      <section className={cx("cf-card cf-card-body cf-obs-stack", className)} aria-label={label}>
        <p className="cf-muted">No active signals.</p>
      </section>
    );
  }

  return (
    <div
      className={cx("cf-obs-stack", className)}
      role="region"
      aria-label={label}
      aria-roledescription="signal stack"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="cf-sr-only" aria-live="polite">{announcement}</div>
      {signals.map((sig, idx) => {
        const isOpen = idx === safeIndex;
        const tileColor = sig.color ?? VIEW_COLORS[sig.view];
        const agentName = typeof sig.agent === "string" ? sig.agent : sig.agent?.name;
        const agentId = typeof sig.agent === "string" ? sig.agent : sig.agent?.id;

        if (!isOpen) {
          return (
            <button
              key={sig.id}
              type="button"
              tabIndex={-1}
              className="cf-card cf-obs-strip"
              onClick={() => selectIndex(idx, true)}
            >
              <span className="cf-obs-tile" aria-hidden="true">{sig.icon ?? "◈"}</span>
              <span className="cf-obs-strip-title">{sig.title}</span>
              {sig.value && <span className="cf-time">{sig.value}</span>}
            </button>
          );
        }

        return (
          <article key={sig.id} className="cf-card cf-obs-open" style={{ "--cf-obs-color": tileColor } as CSSProperties}>
            <header className="cf-obs-open-head">
              <span className="cf-obs-tile cf-obs-tile-active" aria-hidden="true">{sig.icon ?? "◈"}</span>
              <strong className="cf-obs-open-title">{sig.title}</strong>
              {sig.value && <span className="cf-obs-open-val">{sig.value}</span>}
            </header>
            <div className="cf-obs-viz">{renderSignalChart(sig)}</div>
            {(sig.facts?.length || agentName || sig.time) && (
              <footer className="cf-obs-foot">
                <div className="cf-obs-facts">
                  {sig.facts?.slice(0, 3).map((fact, fi) => (
                    <span key={fi} className="cf-obs-fact">
                      {fact.icon && <span aria-hidden="true">{FACT_GLYPH[fact.icon]}</span>}
                      <span>{fact.label}</span>
                    </span>
                  ))}
                </div>
                {(agentName || sig.time) && (
                  <span className="cf-obs-who">
                    {agentId && <ObsPixelMark seed={agentId} color={tileColor} size={14} />}
                    <span className="cf-time">{agentName ?? sig.time}</span>
                  </span>
                )}
              </footer>
            )}
          </article>
        );
      })}
      {active && <span className="cf-sr-only">Signal {safeIndex + 1} of {signals.length}: {active.title}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DiffTimeline                                                        */
/* ------------------------------------------------------------------ */

export interface DiffEdit {
  id?: string;
  at: number;
  file: string;
  added: number;
  removed: number;
  diff?: string[];
}

export interface DiffTimelineProps {
  agent: { id: string; name: string };
  context?: string;
  edits: DiffEdit[];
  elapsed?: number;
  live?: boolean;
  duration?: number;
  maxRows?: number;
  className?: string;
}

/** Pull request edit-by-edit diff timeline with overlaid add/remove curves and per-file bars. */
export function DiffTimeline({
  agent,
  context,
  edits,
  elapsed,
  live = false,
  duration,
  maxRows = 7,
  className,
}: DiffTimelineProps) {
  const titleId = useId();
  const lastAt = edits.length > 0 ? Math.max(...edits.map((e) => e.at)) : 0;
  const effectiveElapsed = elapsed ?? lastAt;
  const effectiveDuration = duration ?? Math.max(60, Math.ceil(Math.max(lastAt, effectiveElapsed, 1) / 60) * 60);

  const visibleEdits = useMemo(
    () => edits.filter((e) => e.at <= effectiveElapsed).sort((a, b) => a.at - b.at),
    [edits, effectiveElapsed],
  );

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hoveredFile, setHoveredFile] = useState<string | null>(null);

  const allMaxDelta = Math.max(1, ...edits.map((e) => Math.max(e.added, e.removed)));

  const fileRows = useMemo(() => {
    const byFile = new Map<string, { file: string; added: number; removed: number; lastAt: number }>();
    for (const e of visibleEdits) {
      const cur = byFile.get(e.file) ?? { file: e.file, added: 0, removed: 0, lastAt: e.at };
      cur.added += e.added;
      cur.removed += e.removed;
      cur.lastAt = Math.max(cur.lastAt, e.at);
      byFile.set(e.file, cur);
    }
    return [...byFile.values()];
  }, [visibleEdits]);

  const maxFileTotal = useMemo(() => {
    const totals = new Map<string, number>();
    for (const e of edits) {
      totals.set(e.file, (totals.get(e.file) ?? 0) + e.added + e.removed);
    }
    return Math.max(1, ...totals.values());
  }, [edits]);

  const totalAdded = visibleEdits.reduce((s, e) => s + e.added, 0);
  const totalRemoved = visibleEdits.reduce((s, e) => s + e.removed, 0);
  const activeEdit = selectedIdx !== null ? visibleEdits[selectedIdx] : undefined;
  const latestEdit = visibleEdits[visibleEdits.length - 1];

  const handleChartKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (visibleEdits.length === 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setSelectedIdx((prev) => (prev === null ? 0 : Math.min(visibleEdits.length - 1, prev + 1)));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSelectedIdx((prev) => (prev === null ? visibleEdits.length - 1 : Math.max(0, prev - 1)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSelectedIdx(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSelectedIdx(visibleEdits.length - 1);
    } else if (event.key === "Escape") {
      setSelectedIdx(null);
    }
  };

  const w = 360;
  const h = 88;
  const padX = 10;
  const padY = 12;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const toX = (at: number) => padX + (effectiveDuration > 0 ? Math.min(1, Math.max(0, at / effectiveDuration)) * plotW : 0);
  const toY = (val: number) => padY + plotH - (val / allMaxDelta) * plotH;

  const addedPoints = visibleEdits.map((e) => `${toX(e.at).toFixed(1)},${toY(e.added).toFixed(1)}`).join(" ");
  const removedPoints = visibleEdits.map((e) => `${toX(e.at).toFixed(1)},${toY(e.removed).toFixed(1)}`).join(" ");

  return (
    <section className={cx("cf-card cf-diff-tl", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-diff-tl-who">
          <ObsPixelMark seed={agent.id} active={live} size={18} />
          <div className="cf-fold-text">
            <h3 id={titleId} className="cf-card-title">
              {agent.name}
              {context && <span className="cf-muted" style={{ fontWeight: 400 }}> · {context}</span>}
            </h3>
            <span className="cf-muted" role="status">
              {live && latestEdit ? `Editing ${latestEdit.file}` : `${fileRows.length} ${fileRows.length === 1 ? "file" : "files"} · ${visibleEdits.length} edits`}
            </span>
          </div>
        </div>
        <div className="cf-diff-tl-totals">
          <span className="cf-diff-add">+{formatCompactCount(totalAdded)}</span>
          <span className="cf-diff-rem">-{formatCompactCount(totalRemoved)}</span>
        </div>
      </header>

      <div className="cf-diff-tl-tray">
        <div
          className="cf-diff-tl-panel"
          role="group"
          tabIndex={0}
          aria-label={`Edit timeline, ${visibleEdits.length} edits`}
          onKeyDown={handleChartKeyDown}
        >
          <svg className="cf-diff-tl-svg" viewBox={`0 0 ${w} ${h}`}>
            <line x1={padX} y1={padY + plotH} x2={w - padX} y2={padY + plotH} stroke="var(--cf-line-hover)" strokeWidth="1" />
            {visibleEdits.length > 1 && (
              <>
                <polyline fill="none" stroke="var(--cf-success)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" points={addedPoints} />
                <polyline fill="none" stroke="var(--cf-danger)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" points={removedPoints} />
              </>
            )}
            {visibleEdits.map((e, i) => {
              const cxPos = toX(e.at);
              const isSelected = selectedIdx === i;
              const isFileMatch = hoveredFile === e.file;
              return (
                <g key={e.id ?? `${e.file}-${e.at}-${i}`}>
                  {(isSelected || isFileMatch) && (
                    <line x1={cxPos} y1={padY} x2={cxPos} y2={padY + plotH} stroke="var(--cf-accent)" strokeWidth="1" strokeDasharray="2 2" />
                  )}
                  <circle
                    cx={cxPos}
                    cy={toY(e.added)}
                    r={isSelected ? 4 : 2.5}
                    fill="var(--cf-success)"
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedIdx(isSelected ? null : i)}
                  />
                  <circle
                    cx={cxPos}
                    cy={toY(e.removed)}
                    r={isSelected ? 3.5 : 2}
                    fill="var(--cf-danger)"
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedIdx(isSelected ? null : i)}
                  />
                </g>
              );
            })}
          </svg>
          <div className="cf-diff-tl-axis">
            <span className="cf-time">0s</span>
            <span className="cf-diff-tl-legend">
              <span className="cf-diff-add">● Added</span>
              <span className="cf-diff-rem">● Removed</span>
            </span>
            <span className="cf-time">{formatDuration(effectiveDuration * 1000)}</span>
          </div>
          {activeEdit && (
            <div className="cf-diff-tl-detail" aria-live="polite">
              <div className="cf-diff-tl-detail-head">
                <strong className="cf-mono">{activeEdit.file}</strong>
                <span className="cf-time">{activeEdit.at}s · +{activeEdit.added} / -{activeEdit.removed}</span>
              </div>
              {activeEdit.diff && activeEdit.diff.length > 0 && (
                <pre className="cf-diff-tl-pre">{activeEdit.diff.join("\n")}</pre>
              )}
            </div>
          )}
        </div>

        <div className="cf-diff-tl-panel cf-diff-tl-files" style={{ maxHeight: maxRows * 34 }}>
          {fileRows.length === 0 ? (
            <p className="cf-muted" style={{ padding: "8px 12px" }}>Waiting for first edit…</p>
          ) : (
            <ul className="cf-diff-tl-list" aria-label="Edited files">
              {fileRows.map((row) => {
                const addW = Math.round((row.added / maxFileTotal) * 100);
                const remW = Math.round((row.removed / maxFileTotal) * 100);
                const isLatest = live && latestEdit?.file === row.file;
                return (
                  <li
                    key={row.file}
                    className="cf-diff-tl-row"
                    data-active={isLatest || hoveredFile === row.file || undefined}
                    onPointerEnter={() => setHoveredFile(row.file)}
                    onPointerLeave={() => setHoveredFile(null)}
                  >
                    <span className="cf-mono cf-diff-tl-file">{row.file}</span>
                    <span className="cf-diff-tl-bar" aria-hidden="true">
                      <span className="cf-diff-tl-bar-add" style={{ width: `${addW}%` }} />
                      <span className="cf-diff-tl-bar-rem" style={{ width: `${remW}%` }} />
                    </span>
                    <span className="cf-diff-tl-counts">
                      <span className="cf-diff-add">+{formatCompactCount(row.added)}</span>
                      <span className="cf-diff-rem">-{formatCompactCount(row.removed)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* TokenFlow                                                           */
/* ------------------------------------------------------------------ */

export interface TokenSourceApp {
  name: string;
  path?: string;
  icon?: ReactNode;
  color?: string;
  tile?: string;
}

export interface TokenSource {
  id: string;
  label: string;
  kind?: "system" | "user" | "agent" | "tool" | "file" | "memory";
  color?: string;
  avatar?: string;
  apps?: TokenSourceApp[];
  total?: number;
  file?: string;
}

export interface TokenModel {
  id: string;
  label: string;
  logo?: ReactNode;
  price?: number;
  color?: string;
}

export interface TokenOutcome {
  id: string;
  label: string;
  tone?: "delivered" | "retried" | "wasted";
  color?: string;
}

export interface TokenLink {
  from: string;
  to: string;
  tokens: number;
  cost?: number;
}

export interface TokenFlowProps {
  sources: TokenSource[];
  models: TokenModel[];
  outcomes: TokenOutcome[];
  links: TokenLink[];
  previous?: { tokens?: number; cost?: number };
  unit?: "tokens" | "cost";
  defaultUnit?: "tokens" | "cost";
  onUnitChange?: (unit: "tokens" | "cost") => void;
  streaming?: boolean;
  title?: string;
  height?: number;
  className?: string;
}

const SOURCE_GLYPH: Record<NonNullable<TokenSource["kind"]>, string> = {
  system: "⚙",
  user: "☺",
  agent: "◈",
  tool: "⌘",
  file: "▤",
  memory: "◎",
};

const OUTCOME_COLORS: Record<NonNullable<TokenOutcome["tone"]>, string> = {
  delivered: "var(--cf-success)",
  retried: "var(--cf-warning)",
  wasted: "var(--cf-danger)",
};

const OUTCOME_GLYPH: Record<NonNullable<TokenOutcome["tone"]>, string> = {
  delivered: "✓",
  retried: "↻",
  wasted: "✕",
};

/** Three-column Sankey token and cost flow from context sources through models to outcomes. */
export function TokenFlow({
  sources,
  models,
  outcomes,
  links,
  previous,
  unit,
  defaultUnit = "tokens",
  onUnitChange,
  streaming = false,
  title = "Token flow",
  height = 400,
  className,
}: TokenFlowProps) {
  const titleId = useId();
  const [activeUnit, setActiveUnit] = useControlled(unit, defaultUnit, onUnitChange);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const validSourceIds = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const validModelIds = useMemo(() => new Set(models.map((m) => m.id)), [models]);
  const validOutcomeIds = useMemo(() => new Set(outcomes.map((o) => o.id)), [outcomes]);

  const modelPrice = useMemo(() => new Map(models.map((m) => [m.id, m.price ?? 0])), [models]);

  const mergedLinks = useMemo(() => {
    const map = new Map<string, TokenLink>();
    for (const l of links) {
      const isLeft = validSourceIds.has(l.from) && validModelIds.has(l.to);
      const isRight = validModelIds.has(l.from) && validOutcomeIds.has(l.to);
      if (!isLeft && !isRight) continue;
      const key = `${l.from}→${l.to}`;
      const modelId = isLeft ? l.to : l.from;
      const derivedCost = l.cost ?? (l.tokens / 1_000_000) * (modelPrice.get(modelId) ?? 0);
      const prev = map.get(key);
      if (prev) {
        prev.tokens += l.tokens;
        prev.cost = (prev.cost ?? 0) + derivedCost;
      } else {
        map.set(key, { from: l.from, to: l.to, tokens: l.tokens, cost: derivedCost });
      }
    }
    return [...map.values()];
  }, [links, validSourceIds, validModelIds, validOutcomeIds, modelPrice]);

  const stats = useMemo(() => {
    const tokensById = new Map<string, number>();
    const costById = new Map<string, number>();
    const add = (id: string, tokens: number, cost: number) => {
      tokensById.set(id, (tokensById.get(id) ?? 0) + tokens);
      costById.set(id, (costById.get(id) ?? 0) + cost);
    };
    let totalTokens = 0;
    let totalCost = 0;
    for (const l of mergedLinks) {
      const cost = l.cost ?? 0;
      if (validSourceIds.has(l.from)) {
        add(l.from, l.tokens, cost);
        add(l.to, l.tokens, cost);
        totalTokens += l.tokens;
        totalCost += cost;
      } else {
        add(l.to, l.tokens, cost);
      }
    }
    return { tokensById, costById, totalTokens: totalTokens || 1, totalCost: totalCost || 0.0001 };
  }, [mergedLinks, validSourceIds]);

  const focusId = openId ?? hoveredId;

  const connectedSet = useMemo(() => {
    if (!focusId) return null;
    const set = new Set<string>([focusId]);
    for (const l of mergedLinks) {
      if (l.from === focusId || l.to === focusId) {
        set.add(l.from);
        set.add(l.to);
      }
    }
    if (validSourceIds.has(focusId)) {
      const midIds = new Set(mergedLinks.filter((l) => l.from === focusId).map((l) => l.to));
      for (const l of mergedLinks) if (midIds.has(l.from)) set.add(l.to);
    } else if (validOutcomeIds.has(focusId)) {
      const midIds = new Set(mergedLinks.filter((l) => l.to === focusId).map((l) => l.from));
      for (const l of mergedLinks) if (midIds.has(l.to)) set.add(l.from);
    }
    return set;
  }, [focusId, mergedLinks, validSourceIds, validOutcomeIds]);

  const prevVal = activeUnit === "tokens" ? previous?.tokens : previous?.cost;
  const curVal = activeUnit === "tokens" ? stats.totalTokens : stats.totalCost;
  const deltaPct = prevVal && prevVal > 0 ? Math.round(((curVal - prevVal) / prevVal) * 100) : null;

  const cols = useMemo(() => [sources.map((s) => s.id), models.map((m) => m.id), outcomes.map((o) => o.id)], [sources, models, outcomes]);

  const handleCardKeyDown = (colIdx: number, rowIdx: number, event: KeyboardEvent<HTMLButtonElement>) => {
    const col = cols[colIdx] ?? [];
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = col[(rowIdx + 1) % col.length];
      if (next) cardRefs.current[next]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = col[(rowIdx - 1 + col.length) % col.length];
      if (next) cardRefs.current[next]?.focus();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      const nextCol = cols[Math.min(2, colIdx + 1)] ?? [];
      const target = nextCol[Math.min(rowIdx, nextCol.length - 1)];
      if (target) cardRefs.current[target]?.focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prevCol = cols[Math.max(0, colIdx - 1)] ?? [];
      const target = prevCol[Math.min(rowIdx, prevCol.length - 1)];
      if (target) cardRefs.current[target]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = cols[0]?.[0];
      if (first) cardRefs.current[first]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const lastCol = cols[2] ?? [];
      const last = lastCol[lastCol.length - 1];
      if (last) cardRefs.current[last]?.focus();
    } else if (event.key === "Escape") {
      setOpenId(null);
      setHoveredId(null);
    }
  };

  const maxColCount = Math.max(sources.length, models.length, outcomes.length);
  const effectiveHeight = Math.max(height, maxColCount > 7 ? maxColCount * 42 : height);

  const posMap = useMemo(() => {
    const map = new Map<string, { col: number; y: number }>();
    const layoutCol = (ids: string[], col: number) => {
      ids.forEach((id, idx) => {
        const y = ((idx + 0.5) / Math.max(1, ids.length)) * 100;
        map.set(id, { col, y });
      });
    };
    layoutCol(cols[0] ?? [], 0);
    layoutCol(cols[1] ?? [], 1);
    layoutCol(cols[2] ?? [], 2);
    return map;
  }, [cols]);

  const maxLinkVal = Math.max(
    1,
    ...mergedLinks.map((l) => (activeUnit === "tokens" ? l.tokens : l.cost ?? 0)),
  );

  const labelForId = (id: string) =>
    sources.find((s) => s.id === id)?.label ?? models.find((m) => m.id === id)?.label ?? outcomes.find((o) => o.id === id)?.label ?? id;

  const openDetails = openId
    ? {
        id: openId,
        label: labelForId(openId),
        tokens: stats.tokensById.get(openId) ?? 0,
        cost: stats.costById.get(openId) ?? 0,
        model: models.find((m) => m.id === openId),
        incoming: mergedLinks.filter((l) => l.to === openId),
        outgoing: mergedLinks.filter((l) => l.from === openId),
      }
    : null;

  return (
    <section className={cx("cf-card cf-tflow", streaming && "cf-tflow-streaming", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-fold-text">
          <div className="cf-int-head">
            <h3 id={titleId} className="cf-card-title">{title}</h3>
            {deltaPct !== null && (
              <Badge tone={deltaPct <= 0 ? "success" : "danger"}>
                {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs last run
              </Badge>
            )}
          </div>
          <span className="cf-time">
            {activeUnit === "tokens" ? `${formatCompactCount(stats.totalTokens)} tokens` : formatCompactUsd(stats.totalCost)}
          </span>
        </div>
        <div className="cf-seg" role="radiogroup" aria-label="Display unit">
          {(["tokens", "cost"] as const).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={activeUnit === u}
              className="cf-seg-btn"
              onClick={() => setActiveUnit(u)}
            >
              {u === "tokens" ? "Tokens" : "Cost"}
            </button>
          ))}
        </div>
      </header>

      <div className="cf-card-body">
        <div className="cf-tflow-stage" style={{ minHeight: effectiveHeight }}>
          <svg className="cf-tflow-svg" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
            {mergedLinks.map((l) => {
              const p1 = posMap.get(l.from);
              const p2 = posMap.get(l.to);
              if (!p1 || !p2) return null;
              const x1 = p1.col === 0 ? 175 : 395;
              const x2 = p2.col === 1 ? 205 : 425;
              const cxMid = (x1 + x2) / 2;
              const val = activeUnit === "tokens" ? l.tokens : l.cost ?? 0;
              const strokeW = Math.max(1.5, (val / maxLinkVal) * 14);
              const active = !connectedSet || (connectedSet.has(l.from) && connectedSet.has(l.to));
              const srcColor = sources.find((s) => s.id === l.from)?.color ?? models.find((m) => m.id === l.from)?.color;
              const outcomeNode = outcomes.find((o) => o.id === l.to);
              const dstColor = outcomeNode?.color ?? (outcomeNode?.tone ? OUTCOME_COLORS[outcomeNode.tone] : undefined);
              return (
                <path
                  key={`${l.from}-${l.to}`}
                  d={`M ${x1} ${p1.y} C ${cxMid} ${p1.y}, ${cxMid} ${p2.y}, ${x2} ${p2.y}`}
                  fill="none"
                  stroke={dstColor ?? srcColor ?? "var(--cf-accent)"}
                  strokeWidth={strokeW}
                  strokeOpacity={active ? 0.34 : 0.08}
                  className="cf-tflow-band"
                />
              );
            })}
          </svg>

          <div className="cf-tflow-cols" data-compact-rows={maxColCount > 7 ? "true" : undefined}>
            <div className="cf-tflow-col">
              {sources.map((src, idx) => {
                const tok = stats.tokensById.get(src.id) ?? 0;
                const cost = stats.costById.get(src.id) ?? 0;
                const share = Math.round((tok / stats.totalTokens) * 100);
                const outLinks = mergedLinks.filter((l) => l.from === src.id).map((l) => `${labelForId(l.to)} ${formatCompactCount(l.tokens)}`).join(", ");
                const dimmed = connectedSet && !connectedSet.has(src.id);
                return (
                  <button
                    key={src.id}
                    ref={(el) => { cardRefs.current[src.id] = el; }}
                    type="button"
                    aria-expanded={openId === src.id}
                    aria-label={`${src.label}, ${formatCompactCount(tok)} tokens, ${formatCompactUsd(cost)}, ${share}% of all${outLinks ? ` – to ${outLinks}` : ""}`}
                    className="cf-tflow-card"
                    data-dimmed={dimmed ? "true" : undefined}
                    data-active={openId === src.id ? "true" : undefined}
                    style={{ "--cf-tflow-color": src.color ?? "var(--cf-accent)" } as CSSProperties}
                    onClick={() => setOpenId(openId === src.id ? null : src.id)}
                    onPointerEnter={() => setHoveredId(src.id)}
                    onPointerLeave={() => setHoveredId(null)}
                    onKeyDown={(e) => handleCardKeyDown(0, idx, e)}
                  >
                    <span className="cf-tflow-ico" aria-hidden="true">{src.kind ? SOURCE_GLYPH[src.kind] : "•"}</span>
                    <span className="cf-tflow-name">{src.label}</span>
                    <span className="cf-time">{activeUnit === "tokens" ? formatCompactCount(tok) : formatCompactUsd(cost)}</span>
                  </button>
                );
              })}
            </div>

            <div className="cf-tflow-col">
              {models.map((m, idx) => {
                const tok = stats.tokensById.get(m.id) ?? 0;
                const cost = stats.costById.get(m.id) ?? 0;
                const share = Math.round((tok / stats.totalTokens) * 100);
                const dimmed = connectedSet && !connectedSet.has(m.id);
                return (
                  <button
                    key={m.id}
                    ref={(el) => { cardRefs.current[m.id] = el; }}
                    type="button"
                    aria-expanded={openId === m.id}
                    aria-label={`${m.label}, ${formatCompactCount(tok)} tokens, ${formatCompactUsd(cost)}, ${share}% of all${m.price !== undefined ? `, $${(m.price / 1000).toFixed(4)} per 1K` : ""}`}
                    className="cf-tflow-card"
                    data-dimmed={dimmed ? "true" : undefined}
                    data-active={openId === m.id ? "true" : undefined}
                    style={{ "--cf-tflow-color": m.color ?? "var(--cf-ink-muted)" } as CSSProperties}
                    onClick={() => setOpenId(openId === m.id ? null : m.id)}
                    onPointerEnter={() => setHoveredId(m.id)}
                    onPointerLeave={() => setHoveredId(null)}
                    onKeyDown={(e) => handleCardKeyDown(1, idx, e)}
                  >
                    <span className="cf-tflow-ico" aria-hidden="true">{m.logo ?? m.label[0]}</span>
                    <span className="cf-tflow-name">{m.label}</span>
                    <span className="cf-time">{activeUnit === "tokens" ? formatCompactCount(tok) : formatCompactUsd(cost)}</span>
                  </button>
                );
              })}
            </div>

            <div className="cf-tflow-col">
              {outcomes.map((out, idx) => {
                const tok = stats.tokensById.get(out.id) ?? 0;
                const cost = stats.costById.get(out.id) ?? 0;
                const share = Math.round((tok / stats.totalTokens) * 100);
                const dimmed = connectedSet && !connectedSet.has(out.id);
                const color = out.color ?? (out.tone ? OUTCOME_COLORS[out.tone] : "var(--cf-accent)");
                return (
                  <button
                    key={out.id}
                    ref={(el) => { cardRefs.current[out.id] = el; }}
                    type="button"
                    aria-expanded={openId === out.id}
                    aria-label={`${out.label}, ${formatCompactCount(tok)} tokens, ${formatCompactUsd(cost)}, ${share}% of all`}
                    className="cf-tflow-card"
                    data-dimmed={dimmed ? "true" : undefined}
                    data-active={openId === out.id ? "true" : undefined}
                    style={{ "--cf-tflow-color": color } as CSSProperties}
                    onClick={() => setOpenId(openId === out.id ? null : out.id)}
                    onPointerEnter={() => setHoveredId(out.id)}
                    onPointerLeave={() => setHoveredId(null)}
                    onKeyDown={(e) => handleCardKeyDown(2, idx, e)}
                  >
                    <span className="cf-tflow-ico" aria-hidden="true">{out.tone ? OUTCOME_GLYPH[out.tone] : "•"}</span>
                    <span className="cf-tflow-name">{out.label}</span>
                    <span className="cf-time">{activeUnit === "tokens" ? formatCompactCount(tok) : formatCompactUsd(cost)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {openDetails && (
          <div className="cf-tflow-dialog" role="dialog" aria-label={openDetails.label}>
            <div className="cf-tflow-dialog-head">
              <strong>{openDetails.label}</strong>
              <span className="cf-time">
                {formatCompactCount(openDetails.tokens)} tokens · {formatCompactUsd(openDetails.cost)}
                {openDetails.model?.price !== undefined && ` · $${(openDetails.model.price / 1000).toFixed(4)}/1K`}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>Close</Button>
            </div>
            <div className="cf-tflow-dialog-lists">
              {openDetails.incoming.length > 0 && (
                <div>
                  <span className="cf-muted">From: </span>
                  <span>{openDetails.incoming.map((l) => `${labelForId(l.from)} (${formatCompactCount(l.tokens)})`).join(", ")}</span>
                </div>
              )}
              {openDetails.outgoing.length > 0 && (
                <div>
                  <span className="cf-muted">To: </span>
                  <span>{openDetails.outgoing.map((l) => `${labelForId(l.to)} (${formatCompactCount(l.tokens)})`).join(", ")}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
