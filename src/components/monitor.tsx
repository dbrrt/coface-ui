"use client";
import { useId, useState, type KeyboardEvent } from "react";
import { cx } from "../lib/cx.js";
import { useNow } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { Popover } from "./overlays.js";
import { Badge, Spinner } from "./status.js";

export interface MonitorStep {
  id: string;
  /** What the agent does: "Reading session.ts". */
  label: string;
  /** A short fact, for example "212 lines". */
  detail?: string;
  /** Optional duration in ms for the per-step time strip. */
  durationMs?: number;
  failed?: boolean;
}

export interface MonitorApproval {
  command: string;
  reason?: string;
  onAllow: () => void;
  onDecline: () => void;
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
  /** Pending approval gate when `status === "waiting"`. */
  approval?: MonitorApproval;
  onPausedChange?: (paused: boolean) => void;
  onStop?: () => void;
  onRetry?: () => void;
  /** Allow folding the full card down to its header bar. */
  collapsible?: boolean;
  defaultFolded?: boolean;
  /** A small pill that opens the monitor in a popover. */
  compact?: boolean;
  className?: string;
}

/** Complete live control card for one agent: current step, live clock, per-step time strip, approval gate, and pause/stop controls. */
export function AgentMonitor({
  agent,
  status = "running",
  paused = false,
  steps,
  visibleSteps = 4,
  progress,
  startedAt,
  durationMs,
  cost,
  summary,
  approval,
  onPausedChange,
  onStop,
  onRetry,
  collapsible = false,
  defaultFolded = false,
  compact,
  className,
}: AgentMonitorProps) {
  const titleId = useId();
  const [folded, setFolded] = useState(defaultFolded);
  const [hoverStepId, setHoverStepId] = useState<string | null>(null);

  const ended = status === "done" || status === "failed" || status === "cancelled";
  const ticking = status === "running" && !paused && durationMs === undefined && startedAt !== undefined;
  const now = useNow(ticking);
  const elapsed = durationMs ?? (ticking && now !== null ? Math.floor(Math.max(0, now - startedAt) / 1000) * 1000 : undefined);
  const state = paused && !ended ? "Paused" : statusLabel[status];
  const tone = paused && !ended ? "neutral" : statusTone[status];
  const current = (ended && summary) || steps[steps.length - 1]?.label || state;
  const working = status === "running" && !paused;
  const time = elapsed !== undefined && <span className="cf-time">{formatDuration(elapsed)}</span>;

  const timedSteps = steps.filter((s) => (s.durationMs ?? 0) > 0);
  const totalStepTime = timedSteps.reduce((acc, s) => acc + (s.durationMs ?? 0), 0);

  const handleCardKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!approval || status !== "waiting") return;
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter") {
      e.preventDefault();
      approval.onAllow();
    } else if (e.key === "Escape") {
      e.preventDefault();
      approval.onDecline();
    }
  };

  const body = (
    <>
      <header className="cf-monitor-head">
        <PixelMark seed={agent} working={working} size={20} />
        <div>
          <p id={titleId} className="cf-card-title">{agent}</p>
          <p className={cx("cf-muted", working && "cf-pro-shimmer-text")}>{current}</p>
        </div>
        <div className="cf-int-head">
          <Badge tone={tone} dot={working ? "live" : true}>{state}</Badge>
          {collapsible && !compact && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={!folded}
              aria-label={folded ? `Expand ${agent}` : `Collapse ${agent}`}
              onClick={() => setFolded(!folded)}
            >
              <ChevronDownIcon className={!folded ? "cf-rot-180" : undefined} />
            </Button>
          )}
        </div>
      </header>

      {!folded && (
        <>
          {progress !== undefined && (
            <div
              className="cf-monitor-progress"
              data-live={working || undefined}
              data-done={status === "done" || undefined}
              role="progressbar"
              aria-label={`${agent} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              <span style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%` }} />
            </div>
          )}

          {totalStepTime > 0 && (
            <div className="cf-monitor-timebars" aria-hidden="true">
              {timedSteps.map((s) => (
                <span
                  key={s.id}
                  data-highlight={hoverStepId === s.id || undefined}
                  style={{ flex: Math.max(1, Math.round(((s.durationMs ?? 0) / totalStepTime) * 100)) }}
                />
              ))}
            </div>
          )}

          {steps.length > 0 && (
            <div className="cf-monitor-well">
              <ol className="cf-monitor-steps" aria-label="Latest steps">
                {steps.slice(-visibleSteps).map((step) => {
                  const active = working && step === steps[steps.length - 1];
                  return (
                    <li
                      key={step.id}
                      data-active={active || undefined}
                      data-failed={step.failed || undefined}
                      onMouseEnter={() => setHoverStepId(step.id)}
                      onMouseLeave={() => setHoverStepId(null)}
                    >
                      {active ? <Spinner size={12} /> : step.failed ? <CloseIcon /> : <CheckIcon />}
                      <span className={cx(active && "cf-pro-shimmer-text")}>
                        {step.label}
                        {step.failed && <span className="cf-sr-only">, failed</span>}
                      </span>
                      {(step.detail || step.durationMs !== undefined) && (
                        <span className="cf-time">
                          {step.detail ?? (step.durationMs !== undefined ? formatDuration(step.durationMs) : "")}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {approval && status === "waiting" && (
            <div className="cf-monitor-approval">
              <code className="cf-mono" style={{ fontSize: "var(--cf-text-sm)" }}>{approval.command}</code>
              {approval.reason && <span className="cf-muted">{approval.reason}</span>}
              <div className="cf-int-head" style={{ justifyContent: "flex-end" }}>
                <Button size="sm" variant="secondary" onClick={approval.onDecline}>Decline</Button>
                <Button size="sm" variant="primary" onClick={approval.onAllow}>Allow</Button>
              </div>
            </div>
          )}

          {(time || cost || (!ended && (onPausedChange || onStop)) || (status === "failed" && onRetry)) && (
            <footer className="cf-monitor-foot">
              {time}
              {cost && <span className="cf-time">{cost}</span>}
              <span className="cf-monitor-actions">
                {status === "failed" && onRetry && (
                  <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>
                )}
                {!ended && onPausedChange && (
                  <Button size="sm" onClick={() => onPausedChange(!paused)}>{paused ? "Resume" : "Pause"}</Button>
                )}
                {!ended && onStop && <Button size="sm" onClick={onStop}>Stop</Button>}
              </span>
            </footer>
          )}
        </>
      )}
    </>
  );

  const announcement = <span role="status" className="cf-sr-only">{agent}: {state}, {current}</span>;

  if (!compact) {
    return (
      <section
        className={cx("cf-run-card cf-monitor", className)}
        aria-labelledby={titleId}
        tabIndex={approval && status === "waiting" ? 0 : undefined}
        onKeyDown={approval && status === "waiting" ? handleCardKeyDown : undefined}
      >
        {body}
        {announcement}
      </section>
    );
  }
  return (
    <>
      <Popover
        aria-label={agent}
        className="cf-monitor"
        trigger={
          <button
            type="button"
            className={cx("cf-monitor-pill", className)}
            data-tone={tone}
            aria-label={`${agent}, ${state}: ${current}. Show details`}
          >
            {working ? <PixelMark seed={agent} working size={13} /> : <span className="cf-dot" />}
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
