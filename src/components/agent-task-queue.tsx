"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ArrowUpIcon, CheckIcon, CloseIcon } from "../lib/icons.js";

export interface TaskQueueAgent {
  id?: string;
  name: string;
  color?: string;
  logo?: ReactNode;
}

export interface TaskQueueJob {
  id: string;
  title: string;
  /** Up to two lines describing what the job is about. */
  text?: string;
  /** Optional glyph shown before the title while waiting. */
  icon?: ReactNode;
  /** Expected duration in seconds. */
  eta?: number;
  /** Expected number of tool calls. */
  tools?: number;
}

export interface AgentTaskQueueProps {
  /** Agent owning this queue. */
  agent: TaskQueueAgent;
  /** Ordered jobs: index 0 is the current active job, 1..N wait behind it. */
  jobs: TaskQueueJob[];
  /** Progress of the front job from 0 to 1 (at 1 the ring turns into a green check disc). */
  progress?: number;
  /** Elapsed run time of the front job, in seconds. */
  elapsed?: number;
  /** Count of jobs completed today, shown in the footer. */
  done?: number;
  /** Controlled open state (true = fanned-out list, false = card stack). */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Enables "Run next" and "Remove" actions on waiting jobs in the open list. */
  onJobsChange?: (jobs: TaskQueueJob[]) => void;
  /** Reports true while pointing at the open list so the caller can hold live transitions. */
  onHoldChange?: (held: boolean) => void;
  /** Accessible name for the ordered job list (default "Queue"). */
  label?: string;
  className?: string;
}

function formatSecondsShort(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0s";
  const rounded = Math.round(sec);
  if (rounded < 60) return `${rounded}s`;
  const mins = Math.floor(rounded / 60);
  const rem = rounded % 60;
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function formatSecondsVerbose(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0 seconds";
  const rounded = Math.round(sec);
  if (rounded < 60) return `${rounded} ${rounded === 1 ? "second" : "seconds"}`;
  const mins = Math.floor(rounded / 60);
  const rem = rounded % 60;
  const minPart = `${mins} ${mins === 1 ? "minute" : "minutes"}`;
  return rem > 0 ? `${minPart} ${rem} ${rem === 1 ? "second" : "seconds"}` : minPart;
}

function TaskQueuePixelMark({
  seed,
  color,
  twinkle,
}: {
  seed: string;
  color: string;
  twinkle: boolean;
}) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      if (((hash >> (r * 2 + c)) & 1) === 1) {
        cells.push(r * 4 + c, r * 4 + (3 - c));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);

  return (
    <span
      className="cf-atq-mark"
      data-twinkle={twinkle || undefined}
      style={{ "--cf-atq-color": color } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width="14" height="14">
        {cells.map((idx) => (
          <rect
            key={idx}
            x={idx % 4}
            y={Math.floor(idx / 4)}
            width="0.9"
            height="0.9"
            rx="0.16"
            fill="currentColor"
          />
        ))}
      </svg>
    </span>
  );
}

function FrontProgressRing({ progress, color }: { progress: number; color: string }) {
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const isComplete = clamped >= 1;
  const r = 8.5;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped);

  return (
    <span
      className="cf-atq-ring"
      data-complete={isComplete || undefined}
      style={{ "--cf-atq-color": color } as CSSProperties}
      aria-hidden="true"
    >
      {isComplete ? (
        <span className="cf-atq-ring-check">
          <CheckIcon />
        </span>
      ) : (
        <svg viewBox="0 0 22 22" width="20" height="20">
          <circle className="cf-atq-ring-track" cx="11" cy="11" r={r} />
          <circle
            className="cf-atq-ring-arc"
            cx="11"
            cy="11"
            r={r}
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>
      )}
    </span>
  );
}

function ClockGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 4.8v3.4l2.3 1.4" strokeLinecap="round" />
    </svg>
  );
}

function WrenchGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <path
        d="M10.8 2.8a3.2 3.2 0 00-3.1 4L3.2 11.3a1.2 1.2 0 001.7 1.7l4.5-4.5a3.2 3.2 0 004-3.1l-1.9 1.9-1.6-.4-.4-1.6 1.3-2.5z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Displays one agent's active job and waiting backlog as a compact stack that fans open into an optionally reorderable list. */
export function AgentTaskQueue({
  agent,
  jobs,
  progress = 0,
  elapsed,
  done = 0,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onJobsChange,
  onHoldChange,
  label = "Queue",
  className,
}: AgentTaskQueueProps) {
  const [isOpen, setIsOpen] = useControlled<boolean>(openProp, defaultOpen, onOpenChange);
  const [isHeld, setIsHeld] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const headingId = useId();
  const listId = useId();

  const agentColor = agent.color ?? "var(--cf-accent)";
  const agentSeed = agent.id ?? agent.name;
  const clampedProgress = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const frontJob = jobs[0] ?? null;
  const waitingCount = Math.max(0, jobs.length - 1);
  const isWorking = Boolean(frontJob) && clampedProgress < 1;

  const prevFrontStateRef = useRef<string | null>(null);

  // Announce active job transitions & completion politely after mount
  useEffect(() => {
    const frontSig = frontJob
      ? `${frontJob.id}|${clampedProgress >= 1 ? "done" : "working"}`
      : "empty";
    if (prevFrontStateRef.current === null) {
      prevFrontStateRef.current = frontSig;
      return;
    }
    if (prevFrontStateRef.current !== frontSig) {
      prevFrontStateRef.current = frontSig;
      if (!frontJob) {
        setAnnouncement(`${agent.name} has finished all queued jobs.`);
      } else if (clampedProgress >= 1) {
        setAnnouncement(`Completed: ${frontJob.title}.`);
      } else {
        setAnnouncement(`${agent.name} is now working on ${frontJob.title}.`);
      }
    }
  }, [frontJob, clampedProgress, agent.name]);

  // Clear hold if list closes
  useEffect(() => {
    if (!isOpen && isHeld) {
      setIsHeld(false);
      onHoldChange?.(false);
    }
  }, [isOpen, isHeld, onHoldChange]);

  const updateHold = (next: boolean) => {
    if (!isOpen) return;
    if (next !== isHeld) {
      setIsHeld(next);
      onHoldChange?.(next);
    }
  };

  const handleRunNext = (job: TaskQueueJob, idx: number) => {
    if (!onJobsChange || idx <= 1) return;
    const next = [...jobs];
    const [picked] = next.splice(idx, 1);
    if (!picked) return;
    next.splice(1, 0, picked);
    onJobsChange(next);
    setAnnouncement(`Moved ${job.title} to run next.`);
  };

  const handleRemove = (job: TaskQueueJob, idx: number) => {
    if (!onJobsChange || idx < 1) return;
    const next = jobs.filter((_, i) => i !== idx);
    onJobsChange(next);
    setAnnouncement(`Removed ${job.title} from ${agent.name}'s queue.`);
  };

  return (
    <section
      className={cx("cf-card cf-atq", className)}
      aria-labelledby={headingId}
      style={{ "--cf-atq-color": agentColor } as CSSProperties}
    >
      <header className="cf-card-head cf-atq-head">
        <div className="cf-atq-agent">
          {agent.logo ? (
            <span className="cf-atq-logo" aria-hidden="true">
              {agent.logo}
            </span>
          ) : (
            <TaskQueuePixelMark
              seed={agentSeed}
              color={agentColor}
              twinkle={isWorking}
            />
          )}
          <h3 id={headingId} className="cf-card-title cf-atq-agent-name" title={agent.name}>
            {agent.name}
          </h3>
        </div>

        <div className="cf-atq-head-right">
          <span
            className="cf-time"
            aria-label={`${waitingCount} ${waitingCount === 1 ? "job" : "jobs"} waiting`}
          >
            {waitingCount} waiting
          </span>

          {jobs.length > 0 && (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={listId}
              className="cf-atq-toggle-btn"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? "Stack" : "Show all"}
            </button>
          )}
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Stack or Fanned-out Ordered List */}
      <div
        className="cf-atq-body"
        data-open={isOpen || undefined}
        onMouseEnter={() => updateHold(true)}
        onMouseLeave={() => updateHold(false)}
      >
        {jobs.length === 0 ? (
          <p className="cf-muted cf-atq-empty">No jobs waiting.</p>
        ) : (
          <ol id={listId} aria-label={label} className="cf-atq-list">
            {jobs.map((job, idx) => {
              const isFront = idx === 0;
              // In stack mode, only render up to 3 visual layers and hide index >= 1 from AT/keyboard
              if (!isOpen && idx > 2) return null;
              const hiddenInStack = !isOpen && !isFront;

              return (
                <li
                  key={job.id}
                  aria-hidden={hiddenInStack || undefined}
                  className="cf-atq-item"
                  data-front={isFront || undefined}
                  data-stack-depth={!isOpen ? idx : undefined}
                  onClick={
                    !isOpen && jobs.length > 1
                      ? () => setIsOpen(true)
                      : undefined
                  }
                >
                  <div className="cf-atq-job-card">
                    <div className="cf-atq-job-top">
                      {isFront ? (
                        <FrontProgressRing
                          progress={clampedProgress}
                          color={agentColor}
                        />
                      ) : job.icon ? (
                        <span className="cf-atq-job-icon" aria-hidden="true">
                          {job.icon}
                        </span>
                      ) : (
                        <span className="cf-atq-slot-num" aria-hidden="true">
                          {idx}
                        </span>
                      )}

                      <span className="cf-atq-job-title" title={job.title}>
                        {job.title}
                      </span>

                      {isFront && (
                        <span
                          className={cx(
                            "cf-atq-working-label",
                            clampedProgress < 1 && "cf-atq-shimmer",
                          )}
                          data-complete={clampedProgress >= 1 || undefined}
                        >
                          {clampedProgress >= 1 ? "Done" : "Working now"}
                        </span>
                      )}

                      {isOpen && !isFront && onJobsChange && !hiddenInStack && (
                        <div className="cf-atq-row-actions">
                          {idx >= 2 && (
                            <button
                              type="button"
                              aria-label={`Run next: ${job.title}`}
                              title={`Run next: ${job.title}`}
                              className="cf-atq-action-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRunNext(job, idx);
                              }}
                            >
                              <ArrowUpIcon />
                              <span>Run next</span>
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Remove ${job.title}`}
                            title={`Remove ${job.title}`}
                            className="cf-atq-action-btn cf-atq-remove-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemove(job, idx);
                            }}
                          >
                            <CloseIcon />
                          </button>
                        </div>
                      )}
                    </div>

                    {job.text && (
                      <p className="cf-atq-job-text" title={job.text}>
                        {job.text}
                      </p>
                    )}

                    <div className="cf-atq-job-foot">
                      <div className="cf-atq-job-metrics">
                        {isFront && elapsed !== undefined && Number.isFinite(elapsed) && (
                          <span
                            className="cf-atq-metric"
                            title={`Elapsed time: ${formatSecondsVerbose(elapsed)}`}
                          >
                            <ClockGlyph />
                            <span>{formatSecondsShort(elapsed)}</span>
                          </span>
                        )}

                        {job.eta !== undefined && Number.isFinite(job.eta) && (
                          <span
                            className="cf-atq-metric"
                            title={`Expected time: ${formatSecondsVerbose(job.eta)}`}
                          >
                            {(!isFront || elapsed === undefined) && <ClockGlyph />}
                            <span>~{formatSecondsShort(job.eta)}</span>
                          </span>
                        )}

                        {job.tools !== undefined && Number.isFinite(job.tools) && (
                          <span
                            className="cf-atq-metric"
                            title={`Expected ${job.tools} ${job.tools === 1 ? "tool call" : "tool calls"}`}
                          >
                            <WrenchGlyph />
                            <span>{job.tools}</span>
                          </span>
                        )}
                      </div>

                      {!isOpen && isFront && waitingCount > 0 && (
                        <span className="cf-time">+{waitingCount} behind</span>
                      )}

                      {isOpen && idx === 1 && (
                        <span className="cf-atq-next-pill">Up next</span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <footer className="cf-atq-footer">
        {isOpen && isHeld ? (
          <span className="cf-atq-paused-note">Paused while you look</span>
        ) : (
          <span
            className="cf-time"
            aria-label={`${done} ${done === 1 ? "job" : "jobs"} done today`}
          >
            {done} done today
          </span>
        )}
      </footer>
    </section>
  );
}
