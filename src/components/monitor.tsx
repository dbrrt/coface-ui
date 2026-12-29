"use client";
import { useId } from "react";
import { cx } from "../lib/cx.js";
import { useNow } from "../lib/hooks.js";
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { Popover } from "./overlays.js";
import { Avatar, Badge, Spinner } from "./status.js";

export interface MonitorStep {
  id: string;
  /** What the agent does: "Reading session.ts". */
  label: string;
  /** A short fact, for example "212 lines". */
  detail?: string;
  failed?: boolean;
}

export interface AgentMonitorProps {
  agent: string;
  status?: RunStatus;
  paused?: boolean;
  /** In order. The last one is the current step. */
  steps: MonitorStep[];
  /** How many steps to show. */
  visibleSteps?: number;
  /** 0 to 1. */
  progress?: number;
  /** Epoch milliseconds. Drives the live timer while running. */
  startedAt?: number;
  /** Fixed duration, for a paused or finished run. */
  durationMs?: number;
  /** Already formatted, for example "€0.42". */
  cost?: string;
  /** Replaces the current step once the run has ended. */
  summary?: string;
  onPausedChange?: (paused: boolean) => void;
  onStop?: () => void;
  /** A small pill that opens the monitor in a popover. */
  compact?: boolean;
  className?: string;
}

/** What one agent is doing right now, with its last steps and the controls to pause or stop it. */
export function AgentMonitor({
  agent, status = "running", paused = false, steps, visibleSteps = 4, progress, startedAt, durationMs, cost, summary,
  onPausedChange, onStop, compact, className,
}: AgentMonitorProps) {
  const titleId = useId();
  const ended = status === "done" || status === "failed" || status === "cancelled";
  const ticking = status === "running" && !paused && durationMs === undefined && startedAt !== undefined;
  const now = useNow(ticking);
  const elapsed = durationMs ?? (ticking && now !== null ? Math.floor(Math.max(0, now - startedAt) / 1000) * 1000 : undefined);
  const state = paused && !ended ? "Paused" : statusLabel[status];
  const tone = paused && !ended ? "neutral" : statusTone[status];
  const current = (ended && summary) || steps[steps.length - 1]?.label || state;
  const working = status === "running" && !paused;
  const time = elapsed !== undefined && <span className="cf-time">{formatDuration(elapsed)}</span>;

  const body = (
    <>
      <header className="cf-monitor-head">
        <Avatar name={agent} kind="agent" decorative />
        <div>
          <p id={titleId} className="cf-card-title">{agent}</p>
          <p className="cf-muted">{current}</p>
        </div>
        <Badge tone={tone} dot={working ? "live" : true}>{state}</Badge>
      </header>
      {progress !== undefined && (
        <div className="cf-monitor-progress" role="progressbar" aria-label={`${agent} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%` }} />
        </div>
      )}
      {steps.length > 0 && (
        <ol className="cf-monitor-steps" aria-label="Latest steps">
          {steps.slice(-visibleSteps).map((step) => {
            const active = working && step === steps[steps.length - 1];
            return (
              <li key={step.id} data-active={active || undefined} data-failed={step.failed || undefined}>
                {active ? <Spinner size={12} /> : step.failed ? <CloseIcon /> : <CheckIcon />}
                <span>{step.label}{step.failed && <span className="cf-sr-only">, failed</span>}</span>
                {step.detail && <span className="cf-time">{step.detail}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {(time || cost || (!ended && (onPausedChange || onStop))) && (
        <footer className="cf-monitor-foot">
          {time}
          {cost && <span className="cf-time">{cost}</span>}
          <span className="cf-monitor-actions">
            {!ended && onPausedChange && <Button size="sm" onClick={() => onPausedChange(!paused)}>{paused ? "Resume" : "Pause"}</Button>}
            {!ended && onStop && <Button size="sm" onClick={onStop}>Stop</Button>}
          </span>
        </footer>
      )}
    </>
  );
  const announcement = <span role="status" className="cf-sr-only">{agent}: {state}, {current}</span>;

  if (!compact) {
    return <section className={cx("cf-run-card cf-monitor", className)} aria-labelledby={titleId}>{body}{announcement}</section>;
  }
  return (
    <>
      <Popover
        aria-label={agent} className="cf-monitor"
        trigger={
          <button type="button" className={cx("cf-monitor-pill", className)} data-tone={tone} aria-label={`${agent}, ${state}: ${current}. Show details`}>
            {working ? <Spinner size={12} /> : <span className="cf-dot" />}
            <span className="cf-monitor-current">{current}</span>
            {time}
          </button>
        }
      >
        {body}
      </Popover>
      {announcement}
    </>
  );
}
