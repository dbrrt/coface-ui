"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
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
