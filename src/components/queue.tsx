"use client";
import { useId, useRef } from "react";
import { cx } from "../lib/cx.js";
import { useNow } from "../lib/hooks.js";
import { ArrowUpIcon, CloseIcon, MinusIcon, PlusIcon } from "../lib/icons.js";
import { queueDepth } from "../lib/operations.js";
import { formatDuration } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Badge } from "./status.js";

export interface QueueJob {
  id: string;
  name: string;
  /** What sort of work it is, for example "Tool call". */
  kind?: string;
  status: "queued" | "running" | "done" | "failed";
  /** Epoch milliseconds. */
  queuedAt: number;
  startedAt?: number;
  endedAt?: number;
  /** Id of the worker running it. */
  worker?: string;
  /** 0 to 1. */
  progress?: number;
  /** From 2 on it is shown as a retry. */
  attempt?: number;
  error?: string;
}

export interface QueueWorker {
  id: string;
  name: string;
}

export interface WorkQueueProps {
  title?: string;
  /** Waiting jobs are shown in this order, next one first. Keep recently finished jobs, so the chart is complete. */
  jobs: QueueJob[];
  workers: QueueWorker[];
  /** Counts since the start, when `jobs` holds only recent ones. */
  totals?: { done?: number; failed?: number };
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  /** Shows buttons to add and remove workers. */
  onWorkerCountChange?: (count: number) => void;
  maxWorkers?: number;
  onMoveToFront?: (job: QueueJob) => void;
  onCancel?: (job: QueueJob) => void;
  /** More waiting jobs than this is flagged as a backlog. */
  warnAbove?: number;
  /** Why work is held up, for example "Rate limited by the provider". */
  notice?: string;
  /** How far back the chart reaches. */
  windowMs?: number;
  /** Waiting jobs listed before the rest is only counted. */
  visibleJobs?: number;
  /** Replaces the live clock. */
  now?: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Work waiting for agents: how much, who runs what, and whether the backlog grows or drains. */
export function WorkQueue({
  title = "Queue", jobs, workers, totals, paused = false, onPausedChange, onWorkerCountChange, maxWorkers = 8, onMoveToFront, onCancel,
  warnAbove, notice, windowMs = 10 * 60_000, visibleJobs = 5, now: fixedNow, headingLevel = 3, className,
}: WorkQueueProps) {
  const live = useNow(fixedNow === undefined);
  const now = fixedNow ?? live ?? Math.max(0, ...jobs.map((job) => job.endedAt ?? job.startedAt ?? job.queuedAt));
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const waiting = jobs.filter((job) => job.status === "queued");
  const running = jobs.filter((job) => job.status === "running");
  const count = (status: QueueJob["status"]) => jobs.filter((job) => job.status === status).length;
  const backlog = warnAbove !== undefined && waiting.length > warnAbove;
  const since = (at: number) => formatDuration(Math.floor(Math.max(0, now - at) / 1000) * 1000);

  const depth = queueDepth(jobs, now, windowMs);
  const peak = Math.max(...depth);
  const top = Math.max(peak, warnAbove ?? 0, 1) * 1.1;
  const y = (value: number) => (100 - (value / top) * 100).toFixed(2);
  const line = `M${depth.map((value, index) => `${((index / (depth.length - 1)) * 100).toFixed(2)} ${y(value)}`).join("L")}`;

  const stats = [
    { label: "Waiting", value: waiting.length, tone: backlog ? "warning" : undefined },
    { label: "Running", value: running.length },
    { label: "Done", value: totals?.done ?? count("done") },
    { label: "Failed", value: totals?.failed ?? count("failed"), tone: (totals?.failed ?? count("failed")) > 0 ? "danger" : undefined },
  ];

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-queue", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-queue-tools">
          <span role="status">
            {paused ? <Badge>Paused</Badge> : notice ? <Badge tone="warning">{notice}</Badge> : backlog && <Badge tone="warning">Backlog</Badge>}
          </span>
          {onPausedChange && <Button size="sm" onClick={() => onPausedChange(!paused)}>{paused ? "Resume" : "Pause"}</Button>}
        </span>
      </header>
      <dl className="cf-queue-stats">
        {stats.map((stat) => <div key={stat.label} data-tone={stat.tone}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}
      </dl>
      <div className="cf-queue-chart" role="img" aria-label={`${waiting.length} waiting now, peak ${peak} in the last ${formatDuration(windowMs)}`} data-tone={backlog ? "warning" : "accent"}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="cf-queue-area" d={`${line}L100 100L0 100Z`} />
          {warnAbove !== undefined && <path className="cf-queue-limit" d={`M0 ${y(warnAbove)}H100`} />}
          <path className="cf-queue-line" d={line} />
        </svg>
      </div>
      <div className="cf-queue-label">
        <span id={`${titleId}-workers`}>Workers</span>
        {onWorkerCountChange && (
          <span>
            <IconButton size="sm" tooltip={false} label="Remove a worker" icon={<MinusIcon />} disabled={workers.length <= 1} onClick={() => onWorkerCountChange(workers.length - 1)} />
            <span className="cf-time" role="status"><span className="cf-sr-only">Workers: </span>{workers.length}</span>
            <IconButton size="sm" tooltip={false} label="Add a worker" icon={<PlusIcon />} disabled={workers.length >= maxWorkers} onClick={() => onWorkerCountChange(workers.length + 1)} />
          </span>
        )}
      </div>
      <ul className="cf-queue-workers" aria-labelledby={`${titleId}-workers`}>
        {workers.map((worker) => {
          const job = running.find((other) => other.worker === worker.id);
          return (
            <li key={worker.id} data-idle={!job || undefined}>
              <span className="cf-muted">{worker.name}</span>
              <span className="cf-queue-name">{job ? job.name : "Idle"}</span>
              {job?.startedAt !== undefined && <span className="cf-time">{since(job.startedAt)}</span>}
              {job?.progress !== undefined && (
                <span className="cf-monitor-progress" role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(job.progress * 100)}>
                  <span style={{ width: `${Math.min(1, Math.max(0, job.progress)) * 100}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="cf-queue-label"><span id={`${titleId}-next`}>Up next</span></div>
      {waiting.length === 0 ? <p className="cf-muted cf-queue-rest">Nothing is waiting.</p> : (
        <ol className="cf-queue-jobs" aria-labelledby={`${titleId}-next`}>
          {waiting.slice(0, visibleJobs).map((job, index) => (
            <li key={job.id}>
              <span className="cf-queue-name">{job.name}</span>
              {(job.attempt ?? 1) > 1 && <Badge tone="warning">Attempt {job.attempt}</Badge>}
              {job.kind && <span className="cf-muted">{job.kind}</span>}
              <span className="cf-time"><span className="cf-sr-only">Waiting for </span>{since(job.queuedAt)}</span>
              {onMoveToFront && <IconButton size="sm" tooltip={false} label={`Move ${job.name} to front`} icon={<ArrowUpIcon />} disabled={index === 0} onClick={() => { root.current?.focus(); onMoveToFront(job); }} />}
              {onCancel && <IconButton size="sm" tooltip={false} label={`Cancel ${job.name}`} icon={<CloseIcon />} onClick={() => { root.current?.focus(); onCancel(job); }} />}
            </li>
          ))}
        </ol>
      )}
      {waiting.length > visibleJobs && <p className="cf-muted cf-queue-rest">and {waiting.length - visibleJobs} more</p>}
      {jobs.some((job) => job.status === "failed" && job.error) && (
        <>
          <div className="cf-queue-label"><span id={`${titleId}-failed`}>Failed</span></div>
          <ul className="cf-queue-jobs" aria-labelledby={`${titleId}-failed`}>
            {jobs.filter((job) => job.status === "failed" && job.error).slice(-3).reverse().map((job) => (
              <li key={job.id}><span className="cf-queue-name">{job.name}</span><span className="cf-queue-error">{job.error}</span></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
