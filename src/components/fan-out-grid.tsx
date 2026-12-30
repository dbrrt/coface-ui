"use client";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge, EmptyState } from "./status.js";

export type FanOutTaskStatus = "queued" | "running" | "retrying" | "done" | "failed";

export interface FanOutTask {
  id: string;
  label: string;
  status: FanOutTaskStatus;
  worker?: string;
  /** Milliseconds from the start of the job. */
  start?: number;
  /** Milliseconds from the start of the job. */
  end?: number;
  cost?: number;
  /** Two and more show in the details. */
  attempts?: number;
  result?: string;
  error?: string;
}

export interface FanOutGridProps {
  /** One cell per task, in this order. */
  tasks: FanOutTask[];
  title?: string;
  /** What the whole job does, next to the title. */
  job?: string;
  /** A small mark before the title. */
  icon?: ReactNode;
  /** The clock, in milliseconds from the start of the job. */
  now?: number;
  /** Tasks that run at once, for the time left. Default is how many run now. */
  workers?: number;
  /** Shows "Retry failed" while tasks have failed, and gets their ids. */
  onRetry?: (ids: string[]) => void;
  /** A task was kept open, or null when it was let go. */
  onSelect?: (task: FanOutTask | null) => void;
  formatCost?: (amount: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const STATES: { status: FanOutTaskStatus; label: string; tone: Tone }[] = [
  { status: "done", label: "Done", tone: "success" },
  { status: "running", label: "Running", tone: "accent" },
  { status: "retrying", label: "Retrying", tone: "warning" },
  { status: "failed", label: "Failed", tone: "danger" },
  { status: "queued", label: "Queued", tone: "neutral" },
];

const stateOf = (status: FanOutTaskStatus) => STATES.find((s) => s.status === status)!;
const isActive = (task: FanOutTask) => task.status === "running" || task.status === "retrying";
const dollars = (amount: number) => `$${amount.toFixed(amount > 0 && amount < 1 ? 3 : 2)}`;

function taskDuration(task: FanOutTask, now: number): number | undefined {
  if (task.start === undefined) return undefined;
  const end = task.end ?? (isActive(task) ? now : undefined);
  return end === undefined ? undefined : Math.max(0, end - task.start);
}

/** Average time of finished tasks, applied to what is left and shared between the workers. */
function timeLeft(tasks: FanOutTask[], now: number, workers: number | undefined): number | undefined {
  const times = tasks.flatMap((t) => (t.status === "done" && t.start !== undefined && t.end !== undefined ? [Math.max(0, t.end - t.start)] : []));
  if (times.length === 0) return undefined;
  const average = times.reduce((sum, ms) => sum + ms, 0) / times.length;
  let work = 0;
  let active = 0;
  for (const task of tasks) {
    if (task.status === "queued") work += average;
    if (isActive(task)) {
      active += 1;
      work += Math.max(0, average - (taskDuration(task, now) ?? 0));
    }
  }
  return work === 0 ? undefined : work / Math.max(1, workers ?? active);
}

/** One job shared between many workers: every task is a cell that fills in as it finishes. */
export function FanOutGrid({
  tasks,
  title = "Fan-out",
  job,
  icon,
  now = 0,
  workers,
  onRetry,
  onSelect,
  formatCost = dollars,
  headingLevel = 3,
  className,
}: FanOutGridProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const [preview, setPreview] = useState<string | null>(null);
  const [kept, setKept] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [filter, setFilter] = useState<FanOutTaskStatus | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const cells = useRef(new Map<string, HTMLButtonElement>());
  const retried = useRef(false);

  const counts = useMemo(() => {
    const result: Record<FanOutTaskStatus, number> = { queued: 0, running: 0, retrying: 0, done: 0, failed: 0 };
    for (const task of tasks) result[task.status] += 1;
    return result;
  }, [tasks]);

  const total = tasks.length;
  const finished = counts.done + counts.failed;
  const percent = total === 0 ? 0 : Math.floor((finished / total) * 100);
  const spent = tasks.reduce((sum, t) => sum + (Number.isFinite(t.cost) ? t.cost! : 0), 0);
  const hasCost = tasks.some((t) => t.cost !== undefined);
  const left = timeLeft(tasks, now, workers);

  // A state that has emptied out stops filtering, so the grid never dims completely.
  const shown = filter !== null && counts[filter] > 0 ? filter : null;
  const matches = (task: FanOutTask) => shown === null || task.status === shown;
  const tabStop = tasks.find((t) => t.id === cursor && matches(t)) ?? tasks.find(matches);
  const open = tasks.find((t) => t.id === preview) ?? tasks.find((t) => t.id === kept);

  const step = Math.floor(percent / 10);
  const lastStep = useRef(step);
  useEffect(() => {
    if (step > lastStep.current) {
      setAnnouncement(
        finished === total
          ? `Finished: ${counts.done} done, ${counts.failed} failed.`
          : `${step * 10}% finished, ${finished} of ${total} tasks.`,
      );
    }
    lastStep.current = step;
  }, [step, finished, total, counts]);

  // The retry button goes away once nothing is failed; do not lose the focus with it.
  useEffect(() => {
    if (counts.failed > 0 || !retried.current) return;
    retried.current = false;
    if (tabStop && document.activeElement === document.body) cells.current.get(tabStop.id)?.focus();
  }, [counts.failed, tabStop]);

  const keep = (task: FanOutTask | null) => {
    setKept(task?.id ?? null);
    onSelect?.(task);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      if (!open) return;
      event.stopPropagation();
      setPreview(null);
      if (kept !== null) keep(null);
      return;
    }
    const from = tasks.findIndex((t) => cells.current.get(t.id) === event.target);
    if (from < 0) return;
    const top = cells.current.get(tasks[0]!.id)?.offsetTop;
    const wrap = tasks.findIndex((t) => cells.current.get(t.id)?.offsetTop !== top);
    const columns = wrap < 0 ? total : wrap;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const moves: Record<string, [start: number, by: number]> = {
      ArrowRight: rtl ? [from - 1, -1] : [from + 1, 1],
      ArrowLeft: rtl ? [from + 1, 1] : [from - 1, -1],
      ArrowDown: [from + columns, columns],
      ArrowUp: [from - columns, -columns],
      Home: [0, 1],
      End: [total - 1, -1],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    for (let i = move[0]; i >= 0 && i < total; i += move[1]) {
      if (!matches(tasks[i]!)) continue;
      cells.current.get(tasks[i]!.id)?.focus();
      return;
    }
  };

  const openMs = open && taskDuration(open, now);

  return (
    <section className={cx("cf-card cf-fan", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head cf-fan-head">
        <div className="cf-fan-titles">
          {icon && <span className="cf-fan-icon" aria-hidden="true">{icon}</span>}
          <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
          {job && <span className="cf-fan-job" title={job}>{job}</span>}
        </div>
        <div className="cf-fan-numbers">
          <span><strong>{finished}</strong> of {total}</span>
          {hasCost && <span>{formatCost(spent)}</span>}
          {left !== undefined && <span>about {formatDuration(left)} left</span>}
        </div>
      </header>
      <div className="cf-sr-only" role="status">{announcement}</div>

      {total === 0 ? (
        <div className="cf-card-body"><EmptyState title="No tasks yet" description="Tasks appear here once the job is split." /></div>
      ) : (
        <>
          <div
            className="cf-fan-grid"
            role="group"
            aria-label={`${title} tasks`}
            onKeyDown={onKeyDown}
            onMouseLeave={() => setPreview(null)}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPreview(null); }}
          >
            {tasks.map((task, index) => (
              <button
                key={task.id}
                ref={(node) => { if (node) cells.current.set(task.id, node); else cells.current.delete(task.id); }}
                type="button"
                className="cf-fan-cell"
                data-status={task.status}
                data-dim={!matches(task) || undefined}
                data-open={open?.id === task.id || undefined}
                style={{ "--cf-fan-wave": `${Math.min(index * 4, 320)}ms`, "--cf-fan-offset": `${-(index % 7) * 260}ms` } as CSSProperties}
                tabIndex={task.id === tabStop?.id ? 0 : -1}
                aria-label={`${task.label}, ${stateOf(task.status).label.toLowerCase()}`}
                aria-pressed={kept === task.id}
                aria-describedby={open?.id === task.id ? `${id}-details` : undefined}
                onMouseEnter={() => setPreview(task.id)}
                onFocus={() => { setCursor(task.id); setPreview(task.id); }}
                onClick={() => keep(kept === task.id ? null : task)}
              >
                {/* A new key replays the pop when the status changes. */}
                <span key={task.status} className="cf-fan-fill">
                  {task.status === "running" && <span className="cf-fan-sheen" />}
                  {task.status === "failed" && (
                    <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M2 2l4 4M6 2L2 6" /></svg>
                  )}
                </span>
              </button>
            ))}
          </div>

          <div className="cf-fan-details" id={`${id}-details`}>
            {open ? (
              <div key={open.id} className="cf-fan-task">
                <div className="cf-fan-task-line">
                  <Badge tone={stateOf(open.status).tone}>{stateOf(open.status).label}</Badge>
                  <span className="cf-fan-task-name" title={open.label}>{open.label}</span>
                  <span className="cf-fan-task-facts">
                    {[
                      open.worker,
                      openMs !== undefined && formatDuration(openMs),
                      open.cost !== undefined && Number.isFinite(open.cost) && formatCost(open.cost),
                      open.attempts !== undefined && open.attempts > 1 && `${open.attempts} attempts`,
                    ].filter(Boolean).join(" · ")}
                  </span>
                </div>
                {(open.error ?? open.result) && (
                  <p className="cf-fan-task-text" data-error={open.error !== undefined || undefined} title={open.error ?? open.result}>
                    {open.error ?? open.result}
                  </p>
                )}
              </div>
            ) : (
              <p className="cf-muted">Point at a task to see its details.</p>
            )}
          </div>

          <footer className="cf-fan-tray">
            <div className="cf-fan-counts" role="group" aria-label="Show one state">
              {STATES.map(({ status, label, tone }) => (
                <button
                  key={status}
                  type="button"
                  className="cf-toggle cf-fan-count"
                  data-tone={tone}
                  data-pressed={shown === status || undefined}
                  aria-pressed={shown === status}
                  onClick={() => setFilter(shown === status ? null : status)}
                >
                  <span className="cf-fan-key" data-status={status} aria-hidden="true" />
                  {label} <strong>{counts[status]}</strong>
                </button>
              ))}
            </div>
            {onRetry && counts.failed > 0 && (
              <Button
                size="sm"
                onClick={() => {
                  retried.current = true;
                  onRetry(tasks.filter((t) => t.status === "failed").map((t) => t.id));
                }}
              >
                Retry failed
              </Button>
            )}
          </footer>
        </>
      )}
    </section>
  );
}
