"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import { formatDuration, statusLabel, statusTone, type RunStatus, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export interface WorkerSlot {
  id: string;
  label: string;
  status: RunStatus;
  task?: string;
}

export interface WorkerPoolProps {
  title?: string;
  workers: WorkerSlot[];
  queuedCount?: number;
  onSelectWorker?: (worker: WorkerSlot) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Worker pool and fan-out status grid with backlog summary. */
export function WorkerPool({ title = "Worker pool", workers, queuedCount = 0, onSelectWorker, headingLevel = 3, className }: WorkerPoolProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = workers.filter((w) => w.status === "running").length;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{active}/{workers.length} busy · {queuedCount} queued</span>
      </header>
      <div className="cf-card-body">
        <ul className="cf-worker-grid" aria-labelledby={titleId}>
          {workers.map((w) => {
            const tone = statusTone[w.status];
            const inner = (
              <>
                <div className="cf-int-head">
                  <span className="cf-dot" data-live={w.status === "running" || undefined} aria-hidden="true" />
                  <strong>{w.label}</strong>
                </div>
                <span className="cf-muted">{w.task ?? statusLabel[w.status]}</span>
              </>
            );
            return (
              <li key={w.id} data-tone={tone}>
                {onSelectWorker ? (
                  <button type="button" className="cf-worker-cell" onClick={() => onSelectWorker(w)}>{inner}</button>
                ) : (
                  <div className="cf-worker-cell">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export interface ScheduledSlot {
  id: string;
  day: string;
  window: string;
  job: string;
  load: number;
  status?: "scheduled" | "running" | "throttled";
}

export interface ScheduledRunsProps {
  title?: string;
  maxConcurrent: number;
  permittedWindow?: string;
  slots: ScheduledSlot[];
  onReschedule?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Weekly scheduled runs and rate-limit planner showing concurrency against cap. */
export function ScheduledRuns({ title = "Scheduled runs", maxConcurrent, permittedWindow, slots, onReschedule, headingLevel = 3, className }: ScheduledRunsProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {permittedWindow && <span className="cf-muted">Window: {permittedWindow}</span>}
        </div>
        <Badge tone="neutral">Cap {maxConcurrent} concurrent</Badge>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {slots.map((slot) => {
          const over = slot.load > maxConcurrent;
          const pct = Math.min(100, Math.round((slot.load / Math.max(1, maxConcurrent)) * 100));
          const tone: Tone = over ? "danger" : slot.status === "throttled" ? "warning" : "accent";
          return (
            <li key={slot.id} className="cf-sched-row" data-tone={tone}>
              <div className="cf-fold-text">
                <strong>{slot.job}</strong>
                <span className="cf-muted">{slot.day} · {slot.window}</span>
              </div>
              <div className="cf-sched-meter">
                <span className="cf-bar"><span style={{ width: `${pct}%`, background: "var(--cf-tone)" }} /></span>
                <span className="cf-time">{slot.load}/{maxConcurrent}</span>
              </div>
              {over && <Badge tone="danger">Peak</Badge>}
              {onReschedule && <Button size="sm" variant="ghost" onClick={() => onReschedule(slot.id)}>Shift</Button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export interface AttemptItem {
  id: string;
  label: string;
  status: RunStatus;
  score?: number;
  durationMs: number;
  winner?: boolean;
}

export interface ParallelAttemptsProps {
  title?: string;
  attempts: AttemptItem[];
  onPickWinner?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Parallel racing attempts or merge-queue candidates scored toward a winner. */
export function ParallelAttempts({ title = "Parallel attempts", attempts, onPickWinner, headingLevel = 3, className }: ParallelAttemptsProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{attempts.length} candidates</span>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {attempts.map((att) => (
          <li key={att.id} className="cf-change-row" data-selected={att.winner || undefined}>
            <span className="cf-fold-text">
              <span className="cf-int-head">
                <strong>{att.label}</strong>
                {att.winner && <Badge tone="success">Winner</Badge>}
              </span>
              <span className="cf-muted">{statusLabel[att.status]} · {formatDuration(att.durationMs)}</span>
            </span>
            {att.score !== undefined && <span className="cf-time">Score {att.score.toFixed(2)}</span>}
            {onPickWinner && !att.winner && (
              <Button size="sm" variant="secondary" onClick={() => onPickWinner(att.id)}>Select</Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface PhaseTiming {
  id: string;
  label: string;
  plannedMs: number;
  actualMs: number;
  blockedBy?: "approval" | "tool" | "none";
}

export interface PlanActualTimelineProps {
  title?: string;
  phases: PhaseTiming[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Compares planned vs actual phase duration and calls out human-approval wait time. */
export function PlanActualTimeline({ title = "Plan vs actual", phases, headingLevel = 3, className }: PlanActualTimelineProps) {
  const [table, setTable] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const maxMs = Math.max(1, ...phases.flatMap((p) => [p.plannedMs, p.actualMs]));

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
              <thead><tr><th scope="col">Phase</th><th scope="col" data-align="end">Planned</th><th scope="col" data-align="end">Actual</th><th scope="col">Wait</th></tr></thead>
              <tbody>
                {phases.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.label}</th>
                    <td data-align="end">{formatDuration(p.plannedMs)}</td>
                    <td data-align="end">{formatDuration(p.actualMs)}</td>
                    <td>{p.blockedBy && p.blockedBy !== "none" ? p.blockedBy : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="cf-plan-actual">
            {phases.map((p) => {
              const over = p.actualMs > p.plannedMs;
              return (
                <li key={p.id}>
                  <div className="cf-int-head">
                    <span>{p.label}</span>
                    {p.blockedBy === "approval" && <Badge tone="warning">Blocked on you</Badge>}
                    <span className="cf-time" style={{ marginLeft: "auto" }}>{formatDuration(p.actualMs)} / {formatDuration(p.plannedMs)}</span>
                  </div>
                  <div className="cf-dual-bars" aria-hidden="true">
                    <span className="cf-dual-plan" style={{ width: `${(p.plannedMs / maxMs) * 100}%` }} />
                    <span className="cf-dual-actual" data-tone={over ? "warning" : "accent"} style={{ width: `${(p.actualMs / maxMs) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export interface InferencePhase {
  name: string;
  durationMs: number;
  tokens: number;
}

export interface InferenceTraceProps {
  title?: string;
  model: string;
  phases: InferencePhase[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Local or API inference breakdown showing prefill vs decode duration and tokens/sec. */
export function InferenceTrace({ title = "Inference trace", model, phases, headingLevel = 3, className }: InferenceTraceProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const totalMs = phases.reduce((s, p) => s + p.durationMs, 0) || 1;
  const totalTok = phases.reduce((s, p) => s + p.tokens, 0);
  const tps = totalMs > 0 ? Math.round((totalTok / totalMs) * 1000) : 0;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">{model}</span>
        </div>
        <Badge tone="accent">{tps} tok/s</Badge>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-context-bar" role="img" aria-label={phases.map((p) => `${p.name} ${formatDuration(p.durationMs)}`).join(", ")}>
          {phases.map((p, idx) => (
            <span key={p.name} style={{ width: `${(p.durationMs / totalMs) * 100}%`, "--cf-shade": `${Math.max(30, 100 - idx * 28)}%` } as React.CSSProperties} />
          ))}
        </div>
        <ul className="cf-rows">
          {phases.map((p) => (
            <li key={p.name} className="cf-change-row">
              <span>{p.name}</span>
              <span className="cf-time">{p.tokens.toLocaleString()} tok</span>
              <span className="cf-time">{formatDuration(p.durationMs)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
