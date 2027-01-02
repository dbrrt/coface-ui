"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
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
  now?: number;
  showVariance?: boolean;
  onSelectItem?: (phase: PhaseTiming) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Compares planned vs actual phase duration and calls out human-approval wait time. */
export function PlanActualTimeline({
  title = "Plan vs actual", phases, now, showVariance = false, onSelectItem, headingLevel = 3, className,
}: PlanActualTimelineProps) {
  const [table, setTable] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const maxMs = Math.max(1, now ?? 0, ...phases.flatMap((p) => [p.plannedMs, p.actualMs]));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {now !== undefined && <span className="cf-time">Elapsed {formatDuration(now)}</span>}
        </div>
        <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
      </header>
      <div className="cf-card-body">
        {table ? (
          <div className="cf-table-scroll" tabIndex={0}>
            <table className="cf-table">
              <thead><tr><th scope="col">Phase</th><th scope="col" data-align="end">Planned</th><th scope="col" data-align="end">Actual</th>{showVariance && <th scope="col" data-align="end">Variance</th>}<th scope="col">Wait</th></tr></thead>
              <tbody>
                {phases.map((p) => {
                  const diff = p.actualMs - p.plannedMs;
                  return (
                    <tr key={p.id} data-clickable={Boolean(onSelectItem) || undefined} onClick={onSelectItem ? () => onSelectItem(p) : undefined}>
                      <th scope="row">{p.label}</th>
                      <td data-align="end">{formatDuration(p.plannedMs)}</td>
                      <td data-align="end">{formatDuration(p.actualMs)}</td>
                      {showVariance && <td data-align="end">{diff >= 0 ? `+${formatDuration(diff)}` : `-${formatDuration(Math.abs(diff))}`}</td>}
                      <td>{p.blockedBy && p.blockedBy !== "none" ? p.blockedBy : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="cf-plan-actual">
            {phases.map((p) => {
              const over = p.actualMs > p.plannedMs;
              const diff = p.actualMs - p.plannedMs;
              return (
                <li
                  key={p.id}
                  data-clickable={Boolean(onSelectItem) || undefined}
                  onClick={onSelectItem ? () => onSelectItem(p) : undefined}
                >
                  <div className="cf-int-head">
                    <span>{p.label}</span>
                    {p.blockedBy === "approval" && <Badge tone="warning">Blocked on you</Badge>}
                    {showVariance && diff !== 0 && (
                      <Badge tone={over ? "warning" : "success"}>
                        {over ? `+${formatDuration(diff)}` : `-${formatDuration(Math.abs(diff))}`}
                      </Badge>
                    )}
                    <span className="cf-time" style={{ marginLeft: "auto" }}>{formatDuration(p.actualMs)} / {formatDuration(p.plannedMs)}</span>
                    {onSelectItem && <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); onSelectItem(p); }}>Inspect</Button>}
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
  tokensPerSec?: number;
  cost?: string | number;
  onSelectStep?: (phase: InferencePhase) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Local or API inference breakdown showing prefill vs decode duration and tokens/sec. */
export function InferenceTrace({
  title = "Inference trace", model, phases, tokensPerSec, cost, onSelectStep, headingLevel = 3, className,
}: InferenceTraceProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const totalMs = phases.reduce((s, p) => s + p.durationMs, 0) || 1;
  const totalTok = phases.reduce((s, p) => s + p.tokens, 0);
  const tps = tokensPerSec ?? (totalMs > 0 ? Math.round((totalTok / totalMs) * 1000) : 0);
  const costText = typeof cost === "number" ? `$${cost.toFixed(4)}` : cost;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">{model}{costText ? ` · ${costText}` : ""}</span>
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
              {onSelectStep && <Button size="sm" variant="ghost" onClick={() => onSelectStep(p)}>Details</Button>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export interface DelegateTask {
  id: string;
  title: string;
  estimateMs: number;
  assigneeId?: string | null;
  priority?: "low" | "medium" | "high";
}

export interface DelegateAgent {
  id: string;
  name: string;
  capacityMs?: number;
}

export interface DelegateBoardProps {
  title?: string;
  agents: DelegateAgent[];
  tasks: DelegateTask[];
  onAssign?: (taskId: string, agentId: string | null) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Assign work across agents via drag or keyboard selection with projected finish times. */
export function DelegateBoard({
  title = "Delegate work", agents, tasks, onAssign, headingLevel = 3, className,
}: DelegateBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const unassigned = tasks.filter((t) => !t.assigneeId);

  const move = (taskId: string, targetAgentId: string | null) => {
    setDraggingId(null);
    onAssign?.(taskId, targetAgentId);
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted" role="status">{unassigned.length} unassigned</span>
      </header>
      <div className="cf-card-body cf-delegate-grid">
        <div
          className="cf-delegate-col"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (draggingId) move(draggingId, null);
          }}
        >
          <div className="cf-delegate-head">
            <strong>Backlog</strong>
            <span className="cf-time">{unassigned.length}</span>
          </div>
          <ul className="cf-delegate-list" aria-label="Unassigned tasks">
            {unassigned.map((task) => (
              <li
                key={task.id}
                className="cf-run-card cf-delegate-task"
                draggable={Boolean(onAssign)}
                onDragStart={() => setDraggingId(task.id)}
              >
                <span className="cf-delegate-task-title">{task.title}</span>
                <span className="cf-time">{formatDuration(task.estimateMs)}</span>
                {onAssign && (
                  <select
                    aria-label={`Assign ${task.title}`}
                    className="cf-select"
                    value=""
                    onChange={(e) => move(task.id, e.target.value || null)}
                  >
                    <option value="">Assign to…</option>
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                )}
              </li>
            ))}
          </ul>
        </div>
        {agents.map((agent) => {
          const mine = tasks.filter((t) => t.assigneeId === agent.id);
          const projectedMs = mine.reduce((acc, t) => acc + t.estimateMs, 0);
          const over = agent.capacityMs !== undefined && projectedMs > agent.capacityMs;
          return (
            <div
              key={agent.id}
              className="cf-delegate-col"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (draggingId) move(draggingId, agent.id);
              }}
            >
              <div className="cf-delegate-head">
                <strong>{agent.name}</strong>
                <Badge tone={over ? "warning" : "neutral"}>ETA {formatDuration(projectedMs)}</Badge>
              </div>
              <ul className="cf-delegate-list" aria-label={`Tasks for ${agent.name}`}>
                {mine.map((task) => (
                  <li
                    key={task.id}
                    className="cf-run-card cf-delegate-task"
                    draggable={Boolean(onAssign)}
                    onDragStart={() => setDraggingId(task.id)}
                  >
                    <span className="cf-delegate-task-title">{task.title}</span>
                    <span className="cf-time">{formatDuration(task.estimateMs)}</span>
                    {onAssign && (
                      <Button size="sm" variant="ghost" onClick={() => move(task.id, null)}>Unassign</Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export interface RunWindowValue {
  startHour: number;
  endHour: number;
}

export interface RunWindowProps {
  title?: string;
  value?: RunWindowValue;
  defaultValue?: RunWindowValue;
  onChange?: (value: RunWindowValue) => void;
  minHours?: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function fmtHour(h: number): string {
  const hrs = Math.floor(h) % 24;
  const mins = Math.round((h - Math.floor(h)) * 60);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/** Interactive permitted run window selector with start/end bounds and keyboard controls. */
export function RunWindow({
  title = "Permitted run window", value, defaultValue = { startHour: 9, endHour: 17 }, onChange, minHours = 1, headingLevel = 3, className,
}: RunWindowProps) {
  const [win, setWin] = useControlled(value, defaultValue, onChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const updateStart = (next: number) => {
    const clamped = Math.max(0, Math.min(win.endHour - minHours, next));
    setWin({ startHour: clamped, endHour: win.endHour });
  };
  const updateEnd = (next: number) => {
    const clamped = Math.min(24, Math.max(win.startHour + minHours, next));
    setWin({ startHour: win.startHour, endHour: clamped });
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Badge tone="accent">{fmtHour(win.startHour)} – {fmtHour(win.endHour)} ({win.endHour - win.startHour}h)</Badge>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-window-track" aria-hidden="true">
          <span
            className="cf-window-fill"
            style={{ left: `${(win.startHour / 24) * 100}%`, width: `${((win.endHour - win.startHour) / 24) * 100}%` }}
          />
        </div>
        <div className="cf-window-controls">
          <label className="cf-window-field">
            <span className="cf-muted">Start ({fmtHour(win.startHour)})</span>
            <input
              type="range"
              min={0}
              max={24 - minHours}
              step={1}
              value={win.startHour}
              aria-label="Window start hour"
              onChange={(e) => updateStart(Number(e.target.value))}
            />
          </label>
          <label className="cf-window-field">
            <span className="cf-muted">End ({fmtHour(win.endHour)})</span>
            <input
              type="range"
              min={minHours}
              max={24}
              step={1}
              value={win.endHour}
              aria-label="Window end hour"
              onChange={(e) => updateEnd(Number(e.target.value))}
            />
          </label>
        </div>
      </div>
      <footer className="cf-card-foot">
        <Button size="sm" variant="ghost" onClick={() => setWin({ startHour: 0, endHour: 6 })}>Off-peak</Button>
        <Button size="sm" variant="ghost" onClick={() => setWin({ startHour: 9, endHour: 17 })}>Business</Button>
        <Button size="sm" variant="ghost" onClick={() => setWin({ startHour: 0, endHour: 24 })}>24/7</Button>
      </footer>
    </section>
  );
}

export interface RateLimitRun {
  id: string;
  title: string;
  load: number;
}

export interface RateLimitSlot {
  id: string;
  label: string;
  runs: RateLimitRun[];
}

export interface RateLimitPlannerProps {
  title?: string;
  limit: number;
  unit?: string;
  slots: RateLimitSlot[];
  onReschedule?: (runId: string, toSlotId: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Reschedule runs across time slots to flatten peak load under a rate limit. */
export function RateLimitPlanner({
  title = "Rate limit planner", limit, unit = "RPM", slots, onReschedule, headingLevel = 3, className,
}: RateLimitPlannerProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const maxLoad = Math.max(limit, ...slots.map((s) => s.runs.reduce((a, r) => a + r.load, 0)), 1);
  const overCount = slots.filter((s) => s.runs.reduce((a, r) => a + r.load, 0) > limit).length;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Badge tone={overCount > 0 ? "warning" : "success"}>
          {overCount > 0 ? `${overCount} over ${limit} ${unit}` : `Under ${limit} ${unit}`}
        </Badge>
      </header>
      <div className="cf-card-body">
        <ul className="cf-rows" aria-labelledby={titleId}>
          {slots.map((slot, slotIdx) => {
            const load = slot.runs.reduce((a, r) => a + r.load, 0);
            const over = load > limit;
            return (
              <li key={slot.id} className="cf-decision">
                <div className="cf-change-row">
                  <strong>{slot.label}</strong>
                  <span className="cf-bar" role="progressbar" aria-label={`${slot.label} load`} aria-valuenow={load} aria-valuemax={maxLoad}>
                    <span style={{ width: `${Math.min(100, (load / maxLoad) * 100)}%`, background: over ? "var(--cf-danger)" : "var(--cf-accent)" }} />
                  </span>
                  <span className="cf-time">{load} / {limit} {unit}</span>
                </div>
                {slot.runs.length > 0 && (
                  <div className="cf-rate-runs">
                    {slot.runs.map((run) => (
                      <div key={run.id} className="cf-rate-chip">
                        <span>{run.title}</span>
                        <span className="cf-time">{run.load}</span>
                        {onReschedule && slotIdx + 1 < slots.length && (
                          <Button size="sm" variant="ghost" onClick={() => onReschedule(run.id, slots[slotIdx + 1]!.id)}>
                            Move to {slots[slotIdx + 1]!.label}
                          </Button>
                        )}
                        {onReschedule && slotIdx > 0 && (
                          <Button size="sm" variant="ghost" onClick={() => onReschedule(run.id, slots[slotIdx - 1]!.id)}>
                            Back to {slots[slotIdx - 1]!.label}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  agent?: string;
  plannedStartDay: number;
  plannedEndDay: number;
  forecastEndDay?: number;
  status: RunStatus;
}

export interface AgentRoadmapProps {
  title?: string;
  totalDays: number;
  currentDay?: number;
  milestones: RoadmapMilestone[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Multi-week agent roadmap showing planned intervals vs forecast slip. */
export function AgentRoadmap({
  title = "Agent roadmap", totalDays, currentDay, milestones, headingLevel = 3, className,
}: AgentRoadmapProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const span = Math.max(1, totalDays);

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {currentDay !== undefined && <span className="cf-time">Day {currentDay} of {span}</span>}
      </header>
      <div className="cf-card-body">
        <ul className="cf-plan-actual" aria-labelledby={titleId}>
          {milestones.map((m) => {
            const slip = m.forecastEndDay !== undefined ? m.forecastEndDay - m.plannedEndDay : 0;
            const leftPct = (m.plannedStartDay / span) * 100;
            const planPct = Math.max(2, ((m.plannedEndDay - m.plannedStartDay) / span) * 100);
            const forecastPct = m.forecastEndDay !== undefined ? Math.max(2, ((m.forecastEndDay - m.plannedStartDay) / span) * 100) : planPct;
            return (
              <li key={m.id}>
                <div className="cf-change-row">
                  <span className="cf-fold-text">
                    <strong>{m.title}</strong>
                    {m.agent && <span className="cf-muted">{m.agent}</span>}
                  </span>
                  {slip > 0 && <Badge tone="warning">+{slip}d slip</Badge>}
                  <Badge tone={statusTone[m.status]}>{statusLabel[m.status]}</Badge>
                </div>
                <div className="cf-roadmap-track" role="img" aria-label={`${m.title}: planned days ${m.plannedStartDay} to ${m.plannedEndDay}${slip > 0 ? `, forecast +${slip}d slip` : ""}`}>
                  <span className="cf-roadmap-plan" style={{ left: `${leftPct}%`, width: `${planPct}%` }} />
                  {slip > 0 && (
                    <span className="cf-roadmap-slip" style={{ left: `${leftPct + planPct}%`, width: `${Math.max(0, forecastPct - planPct)}%` }} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
