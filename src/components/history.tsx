"use client";
import { useId, useRef, useState } from "react";
import { cx } from "../lib/cx.js";
import { ancestry, layoutHistory, type HistorySegment } from "../lib/history.js";
import { statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge } from "./agents.js";
import { Badge, EmptyState } from "./status.js";

export interface Checkpoint {
  id: string;
  title: string;
  /** Ids of the checkpoints it follows. Two with the same parent fork; one with several parents joins them. */
  parents?: string[];
  status?: RunStatus;
  agent?: string;
  /** Epoch milliseconds. */
  at?: number;
  detail?: string;
}

export interface RunHistoryProps {
  title?: string;
  /** Oldest first, parents before what follows them. */
  checkpoints: Checkpoint[];
  /** Where the run stands. What does not lead there is shown as an earlier attempt. Leave out for a run with parallel work. */
  currentId?: string;
  /** Shows "Go back" on finished checkpoints. If the promise rejects, an error is shown. */
  onRewind?: (checkpoint: Checkpoint) => void | Promise<unknown>;
  formatTime?: (at: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const LANE = 18;
const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const x = (lane: number) => (lane + 0.5) * LANE;
const path = ({ from, to, part }: HistorySegment) => {
  const [top, bottom] = part === "top" ? [0, 50] : part === "bottom" ? [50, 100] : [0, 100];
  const middle = (top + bottom) / 2;
  return `M${x(from)} ${top}C${x(from)} ${middle} ${x(to)} ${middle} ${x(to)} ${bottom}`;
};

/** A run as a line of checkpoints that forks and joins. Going back starts a new branch; the old one stays. */
export function RunHistory({
  title = "History", checkpoints, currentId, onRewind, formatTime = clock, headingLevel = 3, className,
}: RunHistoryProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const { lanes, count, segments } = layoutHistory(checkpoints);
  const kept = currentId === undefined ? null : ancestry(checkpoints, currentId);
  const left = (row: number) => kept !== null && !kept.has(checkpoints[row]!.id);
  const titleOf = (other: string) => checkpoints.find((checkpoint) => checkpoint.id === other)?.title;

  const rewind = async (checkpoint: Checkpoint) => {
    // The button goes away once this is the current checkpoint.
    root.current?.focus();
    setBusy(checkpoint.id);
    setFailed(null);
    try {
      await onRewind?.(checkpoint);
    } catch {
      setFailed(checkpoint.id);
    }
    setBusy(null);
  };

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-history", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{checkpoints.length} {checkpoints.length === 1 ? "checkpoint" : "checkpoints"}</span>
      </header>
      {checkpoints.length === 0 ? <div className="cf-card-body"><EmptyState title="No checkpoints yet" /></div> : (
        <ol aria-labelledby={`${id}-title`}>
          {checkpoints.map((checkpoint, row) => {
            const joins = (checkpoint.parents ?? []).slice(1).flatMap((other) => titleOf(other) ?? []);
            const previous = checkpoints[row - 1];
            const parent = checkpoint.parents?.[0];
            const forksFrom = parent !== undefined && parent !== previous?.id ? titleOf(parent) : undefined;
            const current = checkpoint.id === currentId;
            return (
              <li key={checkpoint.id} data-left={left(row) || undefined} data-tone={statusTone[checkpoint.status ?? "done"]} aria-current={current ? "step" : undefined}>
                <span className="cf-history-graph" style={{ width: count * LANE }} aria-hidden="true">
                  <svg viewBox={`0 0 ${count * LANE} 100`} preserveAspectRatio="none">
                    {segments[row]!.map((segment) => (
                      <path key={`${segment.parent}-${segment.child}-${segment.part}`} d={path(segment)} data-left={left(segment.child) || undefined} />
                    ))}
                  </svg>
                  <span className="cf-history-dot" data-current={current || undefined} style={{ left: x(lanes[row]!) }} />
                </span>
                <div className="cf-history-text">
                  <p id={`${id}-${row}`}>{checkpoint.title}</p>
                  <p className="cf-muted">
                    {checkpoint.agent}
                    {checkpoint.agent && checkpoint.at !== undefined && " · "}
                    {checkpoint.at !== undefined && <time dateTime={new Date(checkpoint.at).toISOString()} suppressHydrationWarning>{formatTime(checkpoint.at)}</time>}
                    {left(row) && <span> · Earlier attempt</span>}
                    {forksFrom && <span className="cf-sr-only"> · Follows {forksFrom}</span>}
                    {joins.length > 0 && <span className="cf-sr-only"> · Joins {joins.join(", ")}</span>}
                  </p>
                  {checkpoint.detail && <p className="cf-muted">{checkpoint.detail}</p>}
                  {failed === checkpoint.id && <p className="cf-error-text" role="alert">That did not work. Try again.</p>}
                </div>
                {current && <Badge tone="accent">Current</Badge>}
                {checkpoint.status && checkpoint.status !== "done" && <StatusBadge status={checkpoint.status} />}
                {onRewind && !current && (checkpoint.status ?? "done") === "done" && (
                  <Button size="sm" loading={busy === checkpoint.id} disabled={busy !== null && busy !== checkpoint.id} aria-describedby={`${id}-${row}`} onClick={() => void rewind(checkpoint)}>Go back</Button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
