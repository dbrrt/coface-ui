"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import { formatDuration, statusLabel, statusTone, type RunStatus, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Popover } from "./overlays.js";
import { Badge } from "./status.js";

const PRO_PALETTE = [
  "light-dark(#0b63c4, #70b8ff)",
  "light-dark(#7c3aed, #b794f4)",
  "light-dark(#db2777, #f472b6)",
  "light-dark(#0d9488, #4fd1c5)",
  "light-dark(#d97706, #fbbf24)",
  "light-dark(#17713f, #5fc88a)",
  "light-dark(#4f46e5, #818cf8)",
];

function agentPaletteColor(seed: string, idx = 0): string {
  let h = idx;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PRO_PALETTE[h % PRO_PALETTE.length]!;
}

function normalizeProgress(value: number | undefined): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  const ratio = value > 1 ? value / 100 : value;
  return Math.max(0, Math.min(1, ratio));
}

export type IslandStepKind = "think" | "search" | "read" | "edit" | "run" | "write" | "tool";

export interface IslandStep {
  id: string;
  kind?: IslandStepKind;
  label: string;
  detail?: string;
  done?: boolean;
}

function StepKindGlyph({ kind }: { kind?: IslandStepKind }) {
  switch (kind) {
    case "think":
      return (
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="7" r="4.2" />
          <path d="M6.2 13h3.6M8 11.2V13" strokeLinecap="round" />
        </svg>
      );
    case "search":
      return (
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="7" cy="7" r="4" />
          <path d="M10 10l3.2 3.2" strokeLinecap="round" />
        </svg>
      );
    case "edit":
    case "write":
      return (
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M10.5 3.2l2.3 2.3-6.8 6.8-2.8.5.5-2.8z" strokeLinejoin="round" />
        </svg>
      );
    case "run":
    case "tool":
      return (
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M4 5l3.5 3L4 11M8.5 11H12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "read":
    default:
      return (
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3.5" y="2.5" width="9" height="11" rx="1.5" />
          <path d="M6 6h4M6 9h3" strokeLinecap="round" />
        </svg>
      );
  }
}

/* ------------------------------------------------------------------ */
/* AgentIsland                                                        */
/* ------------------------------------------------------------------ */

export interface AgentIslandProps {
  agent: string;
  status?: RunStatus | "idle" | "working" | "paused";
  step?: string;
  kind?: IslandStepKind;
  steps?: IslandStep[];
  /** 0..1 or 0..100. */
  progress?: number;
  /** Epoch milliseconds for live clock. */
  startedAt?: number;
  elapsedMs?: number;
  cost?: string;
  detail?: ReactNode;
  paused?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPause?: () => void;
  onResume?: () => void;
  onPausedChange?: (paused: boolean) => void;
  onStop?: () => void;
  className?: string;
}

/** Compact live status pill for an active agent run that expands to show recent steps, elapsed time, and controls. */
export function AgentIsland({
  agent,
  status = "running",
  step,
  kind,
  steps,
  progress,
  startedAt,
  elapsedMs,
  cost,
  detail,
  paused = false,
  open,
  defaultOpen = false,
  onOpenChange,
  onPause,
  onResume,
  onPausedChange,
  onStop,
  className,
}: AgentIslandProps) {
  const [isOpen, setIsOpen] = useControlled(open, defaultOpen, onOpenChange);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const isPaused = paused || status === "paused";
  const normalizedStatus: RunStatus =
    status === "working" ? "running" : status === "idle" ? "queued" : status === "paused" ? "waiting" : status;
  const working = normalizedStatus === "running" && !isPaused;
  const isDone = normalizedStatus === "done";
  const tone: Tone = isPaused ? "neutral" : statusTone[normalizedStatus];
  const stateText = isPaused ? "Paused" : statusLabel[normalizedStatus];

  const ticking = working && elapsedMs === undefined && startedAt !== undefined;
  const now = useNow(ticking);
  const computedElapsed =
    elapsedMs ?? (ticking && now !== null && startedAt !== undefined ? Math.floor(Math.max(0, now - startedAt) / 1000) * 1000 : undefined);

  const activeStepObj = steps && steps.length > 0 ? steps[steps.length - 1] : undefined;
  const currentStepLabel = step ?? activeStepObj?.label ?? stateText;
  const currentKind = kind ?? activeStepObj?.kind;
  const ratio = normalizeProgress(progress);

  useEffect(() => {
    if (!isOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [isOpen, setIsOpen]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && isOpen) {
      e.stopPropagation();
      setIsOpen(false);
      toggleRef.current?.focus();
    }
  };

  const canPauseToggle = Boolean(onPause || onResume || onPausedChange);
  const handlePauseToggle = () => {
    const next = !isPaused;
    onPausedChange?.(next);
    if (next) onPause?.();
    else onResume?.();
  };

  const circ = 2 * Math.PI * 5.5;
  const ringOffset = ratio !== undefined ? circ * (1 - ratio) : circ * 0.68;

  return (
    <div
      ref={rootRef}
      className={cx("cf-card cf-island", className)}
      data-tone={tone}
      data-open={isOpen || undefined}
      data-step-kind={currentKind}
      onKeyDown={handleKeyDown}
    >
      <div className="cf-island-bar">
        <button
          ref={toggleRef}
          type="button"
          className="cf-island-toggle"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={() => setIsOpen(!isOpen)}
        >
          <PixelMark seed={agent} working={working} size={15} />
          {currentKind && (
            <span className="cf-island-kind-icon" data-step-kind={currentKind} aria-hidden="true">
              <StepKindGlyph kind={currentKind} />
            </span>
          )}
          <strong className="cf-island-agent">{agent}</strong>
          <span className={cx("cf-island-step", working && "cf-pro-shimmer-text")}>{currentStepLabel}</span>
          {computedElapsed !== undefined && <span className="cf-time">{formatDuration(computedElapsed)}</span>}
          {cost && <span className="cf-time">{cost}</span>}
          <span className="cf-island-ring" aria-hidden="true">
            {isDone ? (
              <svg viewBox="0 0 16 16" width="15" height="15" fill="none">
                <circle cx="8" cy="8" r="6.5" fill="color-mix(in srgb, var(--cf-success) 16%, transparent)" />
                <path d="M5 8.3l2.1 2.1 4.1-4.5" stroke="var(--cf-success)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="cf-island-check-path" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="15" height="15" fill="none" className={working && ratio === undefined ? "cf-island-ring-spin" : undefined}>
                <circle cx="8" cy="8" r="5.5" stroke="var(--cf-subtle)" strokeWidth="1.8" />
                {(working || ratio !== undefined) && (
                  <circle
                    cx="8"
                    cy="8"
                    r="5.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 8 8)"
                  />
                )}
              </svg>
            )}
          </span>
          <ChevronDownIcon className={isOpen ? "cf-rot-180" : undefined} />
        </button>
        {onStop && working && (
          <Button size="sm" variant="ghost" onClick={onStop}>Stop</Button>
        )}
      </div>

      {isOpen && (
        <div id={panelId} className="cf-island-panel">
          <div className="cf-int-head">
            <Badge tone={tone} dot={working ? "live" : true}>{stateText}</Badge>
            <span className="cf-muted">{currentStepLabel}</span>
            {ratio !== undefined && <span className="cf-time" style={{ marginInlineStart: "auto" }}>{Math.round(ratio * 100)}%</span>}
          </div>

          {steps && steps.length > 0 && (
            <ol className="cf-island-steps" aria-label="Recent steps">
              {steps.slice(-3).map((item, idx, arr) => {
                const isCurrent = idx === arr.length - 1 && !isDone && !item.done;
                return (
                  <li key={item.id} className="cf-island-step-row" data-current={isCurrent || undefined} data-step-kind={item.kind}>
                    {isCurrent ? (
                      <span className="cf-island-kind-icon" data-step-kind={item.kind} aria-hidden="true">
                        <StepKindGlyph kind={item.kind} />
                      </span>
                    ) : (
                      <CheckIcon />
                    )}
                    <span className={cx("cf-island-step-label", isCurrent && working && "cf-pro-shimmer-text")}>{item.label}</span>
                    {item.detail && <span className="cf-time">{item.detail}</span>}
                  </li>
                );
              })}
            </ol>
          )}

          {detail && <div>{detail}</div>}

          {(!isDone && (canPauseToggle || onStop)) && (
            <div className="cf-island-foot">
              {computedElapsed !== undefined && <span className="cf-time">{formatDuration(computedElapsed)}</span>}
              <div className="cf-island-controls">
                {canPauseToggle && (
                  <Button size="sm" variant="secondary" onClick={handlePauseToggle}>
                    {isPaused ? "Resume" : "Pause"}
                  </Button>
                )}
                {onStop && (
                  <Button size="sm" variant="ghost" onClick={onStop}>Stop</Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <span role="status" className="cf-sr-only">{agent}: {stateText}, {currentStepLabel}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* RunningNow                                                         */
/* ------------------------------------------------------------------ */

export interface RunningTaskItem {
  id: string;
  title: string;
  agent: string;
  elapsedMs?: number;
  startedAt?: number;
  status?: RunStatus;
  paused?: boolean;
  step?: string;
  /** 0..1 or 0..100. */
  progress?: number;
  color?: string;
}

export interface RunningNowProps {
  tasks?: RunningTaskItem[];
  /** Alias for `tasks`. */
  runs?: RunningTaskItem[];
  /** Render the 348px task card directly without a popover trigger. */
  inline?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (task: RunningTaskItem) => void;
  onPauseToggle?: (id: string, paused: boolean) => void;
  onStop?: (id: string) => void;
  onOpenAll?: () => void;
  className?: string;
}

function pieProgressColor(ratio: number | undefined, st: RunStatus): string {
  if (st === "done" || (ratio !== undefined && ratio >= 0.99)) return "var(--cf-accent)";
  if (st === "failed") return "var(--cf-danger)";
  if (ratio === undefined) return "var(--cf-accent)";
  if (ratio < 0.34) return "var(--cf-pro-amber)";
  if (ratio < 0.72) return "var(--cf-pro-cyan)";
  return "var(--cf-accent)";
}

/** Header trigger pill (or inline card) summarizing active background runs with pie progress rings and controls. */
export function RunningNow({
  tasks,
  runs,
  inline = false,
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  onPauseToggle,
  onStop,
  onOpenAll,
  className,
}: RunningNowProps) {
  const list = runs ?? tasks ?? [];
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);

  const hasLiveTimer = list.some((t) => (t.status ?? "running") === "running" && !t.paused && t.elapsedMs === undefined && t.startedAt !== undefined);
  const now = useNow(hasLiveTimer);

  const activeCount = list.filter((t) => (t.status ?? "running") === "running" && !t.paused).length;
  const attentionCount = list.filter((t) => t.status === "waiting" || t.status === "failed").length;

  const handleListKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (list.length === 0) return;
    const domIdx = rowRefs.current.findIndex((el) => el !== null && el.contains(e.target as Node));
    const currentIdx = focusedIdx >= 0 ? focusedIdx : domIdx;
    let next = currentIdx;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      next = currentIdx < 0 ? 0 : Math.min(list.length - 1, currentIdx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      next = currentIdx <= 0 ? 0 : currentIdx - 1;
    } else if (e.key === "Home") {
      e.preventDefault();
      next = 0;
    } else if (e.key === "End") {
      e.preventDefault();
      next = list.length - 1;
    } else {
      return;
    }
    setFocusedIdx(next);
    rowRefs.current[next]?.focus();
  };

  const panelContent = (
    <div className={inline ? cx("cf-card cf-running-inline", className) : "cf-running-pop"}>
      <div className="cf-running-head">
        <p className="cf-muted">{list.length === 0 ? "No active runs." : `${list.length} active background runs`}</p>
        {onOpenAll && list.length > 0 && (
          <Button size="sm" variant="ghost" onClick={onOpenAll}>Open all</Button>
        )}
      </div>
      {list.length > 0 && (
        <ul className="cf-running-list" onKeyDown={handleListKeyDown} aria-label="Background runs">
          {list.map((task, idx) => {
            const st = task.status ?? "running";
            const working = st === "running" && !task.paused;
            const ratio = normalizeProgress(task.progress);
            const markColor = task.color ?? agentPaletteColor(task.agent, idx);
            const elapsed =
              task.elapsedMs ??
              (task.startedAt !== undefined && now !== null ? Math.floor(Math.max(0, now - task.startedAt) / 1000) * 1000 : 0);
            const circ = 2 * Math.PI * 6;
            const pColor = pieProgressColor(ratio, st);

            return (
              <li
                key={task.id}
                ref={(el) => { rowRefs.current[idx] = el; }}
                tabIndex={idx === (focusedIdx >= 0 ? focusedIdx : 0) ? 0 : -1}
                className="cf-running-row"
                data-tone={statusTone[st]}
                data-focused={focusedIdx === idx || undefined}
                onFocus={() => setFocusedIdx(idx)}
              >
                <PixelMark seed={task.agent} working={working} size={16} color={markColor} />
                <span className="cf-fold-text">
                  <span className="cf-running-row-meta">
                    {onSelect ? (
                      <button type="button" className="cf-inline-link" onClick={() => onSelect(task)}>{task.title}</button>
                    ) : (
                      <strong>{task.title}</strong>
                    )}
                  </span>
                  <span className="cf-running-row-step">
                    {task.agent}{task.step ? ` · ${task.step}` : ""}
                  </span>
                </span>
                <span className="cf-running-row-meta">
                  <span className="cf-running-pie" aria-hidden="true">
                    <svg viewBox="0 0 18 18" width="16" height="16" fill="none">
                      <circle cx="9" cy="9" r="6" stroke="var(--cf-subtle)" strokeWidth="2.2" />
                      <circle
                        cx="9"
                        cy="9"
                        r="6"
                        stroke={pColor}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={circ * (1 - (ratio ?? (st === "done" ? 1 : 0.35)))}
                        transform="rotate(-90 9 9)"
                      />
                    </svg>
                  </span>
                  <span className="cf-time">{formatDuration(elapsed)}</span>
                </span>
                {(onPauseToggle || onStop) && (
                  <span className="cf-running-row-actions">
                    {onPauseToggle && (st === "running" || task.paused) && (
                      <Button size="sm" variant="ghost" onClick={() => onPauseToggle(task.id, !task.paused)}>
                        {task.paused ? "Resume" : "Pause"}
                      </Button>
                    )}
                    {onStop && <Button size="sm" variant="ghost" onClick={() => onStop(task.id)}>Stop</Button>}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <span role="status" className="cf-sr-only">
        {activeCount} running{attentionCount > 0 ? `, ${attentionCount} need attention` : ""}
      </span>
    </div>
  );

  if (inline) return panelContent;

  return (
    <Popover
      aria-label="Running tasks"
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      trigger={
        <Button size="sm" variant="secondary" className={cx("cf-running-pill", className)}>
          <span className="cf-dot" data-live={activeCount > 0 || undefined} data-tone="accent" aria-hidden="true" />
          <span>{list.length} running</span>
        </Button>
      }
    >
      {panelContent}
    </Popover>
  );
}

/* ------------------------------------------------------------------ */
/* RunTransit                                                         */
/* ------------------------------------------------------------------ */

export interface TransitPlace {
  code: string;
  label?: string;
}

export interface TransitStage {
  id: string;
  label: string;
  status: RunStatus;
  eta?: string;
  detail?: string;
}

export interface RunTransitProps {
  title?: string;
  /** Job subject or route description. */
  subject?: string;
  from?: string | TransitPlace;
  to?: string | TransitPlace;
  agent?: string | { id?: string; name: string; color?: string };
  status?: RunStatus | "paused";
  /** 0..1 or 0..100. */
  progress?: number;
  /** Remaining time while running (e.g. "2m left"). */
  eta?: string;
  /** Time taken once finished (e.g. "4m 12s"). */
  elapsed?: string;
  stages?: TransitStage[];
  summary?: string;
  actionLabel?: string;
  onAction?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function normalizePlace(p: string | TransitPlace | undefined): TransitPlace | undefined {
  if (!p) return undefined;
  return typeof p === "string" ? { code: p } : p;
}

/** Flight-board / journey progress card showing origin, destination, agent mark riding the progress bar, and optional legs. */
export function RunTransit({
  title = "Run progress",
  subject,
  from,
  to,
  agent,
  status,
  progress,
  eta,
  elapsed,
  stages,
  summary,
  actionLabel = "Open",
  onAction,
  headingLevel = 3,
  className,
}: RunTransitProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const origin = normalizePlace(from);
  const dest = normalizePlace(to);
  const agentName = typeof agent === "string" ? agent : agent?.name;
  const agentSeed = typeof agent === "string" ? agent : (agent?.id ?? agent?.name ?? title);
  const agentColor = typeof agent === "object" ? agent.color : undefined;

  const derivedStatus: RunStatus | "paused" =
    status ??
    (stages
      ? stages.some((s) => s.status === "failed")
        ? "failed"
        : stages.every((s) => s.status === "done")
          ? "done"
          : stages.some((s) => s.status === "running")
            ? "running"
            : "queued"
      : "running");

  const stageRatio =
    stages && stages.length > 0
      ? stages.reduce((acc, s) => acc + (s.status === "done" ? 1 : s.status === "running" ? 0.5 : 0), 0) / stages.length
      : 0.5;
  const ratio = normalizeProgress(progress) ?? (derivedStatus === "done" ? 1 : stageRatio);
  const pct = Math.round(ratio * 100);

  const badgeTone: Tone =
    derivedStatus === "paused" ? "neutral" : statusTone[derivedStatus];
  const badgeText =
    derivedStatus === "paused" ? "Paused" : statusLabel[derivedStatus];

  const timeNote = derivedStatus === "done" ? (elapsed ?? summary ?? eta) : (eta ?? summary ?? elapsed);
  const showJourneyBar = Boolean(origin || dest || progress !== undefined || agent);

  const progressAria = [
    subject ?? title,
    agentName ? `by ${agentName}` : undefined,
    origin && dest ? `from ${origin.label ?? origin.code} to ${dest.label ?? dest.code}` : undefined,
    `${pct}%`,
    timeNote,
  ].filter(Boolean).join(", ");

  return (
    <section className={cx("cf-card cf-rtransit", className)} data-status={derivedStatus} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{subject ?? title}</Heading>
          <Badge tone={badgeTone} dot={derivedStatus === "running" ? "live" : true}>{badgeText}</Badge>
        </div>
        <div className="cf-int-head">
          {timeNote && <span className="cf-time">{timeNote}</span>}
          {onAction && <Button size="sm" variant="ghost" onClick={onAction}>{actionLabel}</Button>}
        </div>
      </header>

      <div className="cf-card-body cf-rtransit-route">
        {(origin || dest) && (
          <div className="cf-rtransit-places">
            <div className="cf-rtransit-place">
              <span className="cf-rtransit-code">{origin?.code ?? "Start"}</span>
              {origin?.label && <span className="cf-rtransit-label">{origin.label}</span>}
            </div>
            <div className="cf-rtransit-place" data-end>
              <span className="cf-rtransit-code">{dest?.code ?? "End"}</span>
              {dest?.label && <span className="cf-rtransit-label">{dest.label}</span>}
            </div>
          </div>
        )}

        {showJourneyBar && (
          <div
            className="cf-rtransit-track-wrap"
            role="progressbar"
            aria-label={progressAria}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div className="cf-rtransit-track">
              <div className="cf-rtransit-fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="cf-rtransit-rider" style={{ left: `${Math.max(4, Math.min(96, pct))}%` }} aria-hidden="true">
              <PixelMark
                seed={agentSeed}
                working={derivedStatus === "running"}
                size={14}
                color={derivedStatus === "failed" ? "var(--cf-pro-pink)" : agentColor}
              />
            </span>
          </div>
        )}

        {agentName && (
          <div className="cf-rtransit-foot">
            <span className="cf-int-head">
              <PixelMark seed={agentSeed} working={derivedStatus === "running"} size={14} color={agentColor} />
              <span className="cf-muted">{agentName}</span>
            </span>
            <span className="cf-time">{pct}%</span>
          </div>
        )}

        {stages && stages.length > 0 && (
          <ol className="cf-transit" aria-label={`${subject ?? title} stages`}>
            {stages.map((stage) => {
              const tone: Tone = statusTone[stage.status];
              return (
                <li key={stage.id} className="cf-transit-stop" data-status={stage.status} data-tone={tone}>
                  <span className="cf-transit-node" aria-hidden="true">
                    <span className="cf-dot" data-live={stage.status === "running" || undefined} />
                  </span>
                  <div className="cf-fold-text">
                    <div className="cf-int-head">
                      <strong>{stage.label}</strong>
                      <Badge tone={tone}>{statusLabel[stage.status]}</Badge>
                    </div>
                    {stage.detail && <span className="cf-muted">{stage.detail}</span>}
                  </div>
                  {stage.eta && <span className="cf-time">{stage.eta}</span>}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* ComputerUse & SessionBrowser                                       */
/* ------------------------------------------------------------------ */

export type ComputerActionKind = "open" | "click" | "type" | "select" | "scroll" | "wait" | "check";

export interface BrowserAction {
  id: string;
  kind?: ComputerActionKind;
  label: string;
  target?: string;
  time?: string;
}

export interface ComputerCursor {
  /** 0..100 viewport percentage from left. */
  x: number;
  /** 0..100 viewport percentage from top. */
  y: number;
  label?: string;
  color?: string;
  clicking?: boolean;
}

export interface ComputerUseProps {
  url: string;
  agent?: string;
  model?: string;
  status?: RunStatus;
  /** Explicit control owner ("agent" or "user"). */
  controlledBy?: "agent" | "user";
  /** Boolean alias for `controlledBy === "user"`. */
  takeover?: boolean;
  onTakeOver?: () => void;
  onHandBack?: () => void;
  onToggleTakeover?: () => void;
  cursor?: ComputerCursor;
  currentStep?: { kind?: ComputerActionKind; label: string; target?: string };
  steps?: BrowserAction[];
  actions?: BrowserAction[];
  viewport?: ReactNode;
  children?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Remote browser / computer-use frame showing page stage, gliding agent cursor, shimmering step, and takeover control. */
export function ComputerUse({
  url,
  agent = "Browser agent",
  model,
  status = "running",
  controlledBy,
  takeover = false,
  onTakeOver,
  onHandBack,
  onToggleTakeover,
  cursor,
  currentStep,
  steps,
  actions,
  viewport,
  children,
  headingLevel = 3,
  className,
}: ComputerUseProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const userInControl = controlledBy ? controlledBy === "user" : takeover;
  const working = status === "running" && !userInControl;
  const ended = status === "done" || status === "cancelled";

  const actionList = steps ?? actions ?? [];
  const latestAction = currentStep ?? (actionList.length > 0 ? actionList[actionList.length - 1] : undefined);
  const canToggleControl = Boolean(onTakeOver || onHandBack || onToggleTakeover);

  const handleControlClick = () => {
    if (userInControl) {
      onHandBack?.();
      onToggleTakeover?.();
    } else {
      onTakeOver?.();
      onToggleTakeover?.();
    }
  };

  const stageNode = viewport ?? children;

  return (
    <section className={cx("cf-card cf-cuse", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <PixelMark seed={agent} working={working} size={16} />
          <Heading id={titleId} className="cf-card-title">{agent} session</Heading>
          {model && <span className="cf-muted">· {model}</span>}
          <Badge tone={userInControl ? "warning" : statusTone[status]} dot={working ? "live" : true}>
            {userInControl ? "Human control" : statusLabel[status]}
          </Badge>
        </div>
        {canToggleControl && (
          <Button size="sm" variant={userInControl ? "primary" : "secondary"} onClick={handleControlClick}>
            {userInControl ? (onHandBack && !onToggleTakeover ? "Hand back" : "Hand back to agent") : "Take over"}
          </Button>
        )}
      </header>

      <div className="cf-cuse-chrome">
        <span className="cf-cuse-dots" aria-hidden="true"><span /><span /><span /></span>
        <div className="cf-cuse-address">
          <span className="cf-dot" data-tone={statusTone[status]} aria-hidden="true" />
          <span className="cf-mono cf-browser-url">{url}</span>
        </div>
      </div>

      <div className="cf-cuse-stage">
        <div className="cf-cuse-stage-inner">
          {stageNode ?? (
            <div className="cf-cuse-placeholder" aria-hidden="true">
              <div className="cf-cuse-placeholder-line" style={{ width: "42%" }} />
              <div className="cf-cuse-placeholder-line" style={{ width: "78%" }} />
              <div className="cf-cuse-placeholder-line" style={{ width: "61%" }} />
            </div>
          )}
        </div>

        {cursor && (
          <div
            className="cf-cuse-cursor"
            data-clicking={cursor.clicking || undefined}
            data-user-control={userInControl || undefined}
            data-ended={ended || undefined}
            style={
              {
                left: `${Math.max(2, Math.min(92, cursor.x))}%`,
                top: `${Math.max(4, Math.min(88, cursor.y))}%`,
                "--cf-cursor-color": cursor.color ?? "var(--cf-accent)",
              } as CSSProperties
            }
            aria-hidden="true"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="var(--cf-cursor-color, var(--cf-accent))" stroke="#fff" strokeWidth="1.2">
              <path d="M2.5 2l10.5 5.1-4.6 1.5-1.7 4.9z" strokeLinejoin="round" />
            </svg>
            <span className="cf-cuse-cursor-tag">{cursor.label ?? agent}</span>
          </div>
        )}
      </div>

      {latestAction && (
        <div className="cf-cuse-foot">
          <div className="cf-cuse-step">
            <Badge tone={working ? "accent" : "neutral"}>{latestAction.kind ?? "step"}</Badge>
            <span className={cx(working && "cf-pro-shimmer-text")}>{latestAction.label}</span>
            {latestAction.target && <span className="cf-cuse-step-target">{latestAction.target}</span>}
          </div>
        </div>
      )}

      {actions && actions.length > 0 ? (
        <ol className="cf-rows" aria-label="Browser actions">
          {actions.map((act) => (
            <li key={act.id} className="cf-change-row">
              <span>{act.label}</span>
              {act.target && <span className="cf-mono cf-muted">{act.target}</span>}
              {act.time && <span className="cf-time">{act.time}</span>}
            </li>
          ))}
        </ol>
      ) : (
        steps && steps.length > 0 && (
          <ol className="cf-sr-only" aria-label="Browser steps">
            {steps.map((st) => (
              <li key={st.id}>{st.label}{st.target ? ` (${st.target})` : ""}</li>
            ))}
          </ol>
        )
      )}

      <span role="status" className="cf-sr-only">
        {agent}: {userInControl ? "Human control" : statusLabel[status]}{latestAction ? `, ${latestAction.label}` : ""}
      </span>
    </section>
  );
}

export interface SessionBrowserProps extends Omit<ComputerUseProps, "actions"> {
  agent: string;
  status: RunStatus;
  actions: BrowserAction[];
}

/** Remote browser / computer-use session card with URL bar, viewport preview, and takeover control. */
export function SessionBrowser(props: SessionBrowserProps) {
  return <ComputerUse {...props} />;
}

/* ------------------------------------------------------------------ */
/* DeepResearchProgress & ResearchProgress                            */
/* ------------------------------------------------------------------ */

export type ResearchSourceStatus = "queued" | "reading" | "read" | "skipped" | "indexed" | "cited";

export interface ResearchSourceItem {
  id: string;
  title: string;
  domain: string;
  status: ResearchSourceStatus;
  url?: string;
  snippet?: string;
  /** Report section IDs fed by this source. */
  sectionIds?: string[];
}

export interface DeepResearchSection {
  id: string;
  title: string;
  status?: "queued" | "writing" | "done";
  /** Boolean shorthand for `status === "done"`. */
  done?: boolean;
  words?: number;
  citations?: number;
}

export interface DeepResearchProgressProps {
  title?: string;
  /** Research question or topic. */
  question?: string;
  /** Alias for `question`. */
  query?: string;
  agent?: string;
  status?: RunStatus;
  startedAt?: number;
  elapsedMs?: number;
  wordCount?: number;
  citationCount?: number;
  sources: ResearchSourceItem[];
  sections: DeepResearchSection[];
  onStop?: () => void;
  onDigDeeper?: () => void;
  onOpenReport?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Deep-research tracker linking discovered sources on the left to emerging report sections on the right via live connectors. */
export function DeepResearchProgress({
  title = "Deep research",
  question,
  query,
  agent = "Research agent",
  status,
  startedAt,
  elapsedMs,
  wordCount,
  citationCount,
  sources,
  sections,
  onStop,
  onDigDeeper,
  onOpenReport,
  headingLevel = 3,
  className,
}: DeepResearchProgressProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [focusIdx, setFocusIdx] = useState(0);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  const normalizedSections = sections.map((sec) => ({
    ...sec,
    resolvedStatus: sec.status ?? (sec.done ? "done" : "queued"),
  }));

  const doneCount = normalizedSections.filter((s) => s.resolvedStatus === "done").length;
  const writingCount = normalizedSections.filter((s) => s.resolvedStatus === "writing").length;
  const readingCount = sources.filter((s) => s.status === "reading").length;

  const derivedStatus: RunStatus =
    status ??
    (normalizedSections.length > 0 && doneCount === normalizedSections.length
      ? "done"
      : readingCount > 0 || writingCount > 0
        ? "running"
        : "running");

  const working = derivedStatus === "running";
  const ticking = working && elapsedMs === undefined && startedAt !== undefined;
  const now = useNow(ticking);
  const elapsed =
    elapsedMs ?? (ticking && now !== null && startedAt !== undefined ? Math.floor(Math.max(0, now - startedAt) / 1000) * 1000 : undefined);

  const totalWords = wordCount ?? normalizedSections.reduce((sum, s) => sum + (s.words ?? 0), 0);
  const totalCitations =
    citationCount ??
    (normalizedSections.some((s) => s.citations !== undefined)
      ? normalizedSections.reduce((sum, s) => sum + (s.citations ?? 0), 0)
      : sources.filter((s) => s.status === "cited" || s.status === "read").length);

  const pinnedSource = sources.find((s) => s.id === pinnedId);

  const handleSourceKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (sources.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIdx((i) => Math.min(sources.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setFocusIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setFocusIdx(sources.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = sources[focusIdx];
      if (target) setPinnedId((cur) => (cur === target.id ? null : target.id));
    } else if (e.key === "Escape" && pinnedId) {
      e.preventDefault();
      setPinnedId(null);
    }
  };

  // Build connector coordinates in a 44 x 100 normalized viewBox
  const rowCount = Math.max(sources.length, normalizedSections.length, 1);
  const svgHeight = rowCount * 50;
  const links: { key: string; d: string; active: boolean; lit: boolean }[] = [];
  sources.forEach((src, sIdx) => {
    if (src.status === "skipped") return;
    const targets =
      src.sectionIds && src.sectionIds.length > 0
        ? src.sectionIds.map((id) => normalizedSections.findIndex((sec) => sec.id === id)).filter((i) => i >= 0)
        : normalizedSections.length > 0
          ? [sIdx % normalizedSections.length]
          : [];
    const y1 = 22 + sIdx * 50;
    for (const tIdx of targets) {
      const sec = normalizedSections[tIdx];
      if (!sec) continue;
      const y2 = 22 + tIdx * 50;
      const active = src.status === "reading" || sec.resolvedStatus === "writing";
      const lit = active || pinnedId === src.id || src.status === "cited" || src.status === "read";
      links.push({
        key: `${src.id}-${sec.id}`,
        d: `M 0 ${y1} C 22 ${y1}, 22 ${y2}, 44 ${y2}`,
        active,
        lit,
      });
    }
  });

  const topicText = question ?? query ?? "";

  return (
    <section className={cx("cf-card cf-drp", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <PixelMark seed={agent} working={working} size={16} />
          <div>
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {topicText && <span className="cf-muted">{topicText}</span>}
          </div>
        </div>
        <div className="cf-int-head">
          <span className="cf-time">
            {sources.length} sources · {doneCount}/{normalizedSections.length} sections
            {totalCitations > 0 ? ` · ${totalCitations} citations` : ""}
            {totalWords > 0 ? ` · ${totalWords.toLocaleString()} words` : ""}
            {elapsed !== undefined ? ` · ${formatDuration(elapsed)}` : ""}
          </span>
        </div>
      </header>

      <div className="cf-card-body">
        <div className="cf-drp-grid">
          <div className="cf-drp-col">
            <div className="cf-drp-col-head">
              <span>Sources</span>
              <span>{sources.length}</span>
            </div>
            <ul
              className="cf-drp-sources"
              tabIndex={sources.length > 0 ? 0 : undefined}
              aria-label="Research sources"
              onKeyDown={handleSourceKeyDown}
            >
              {sources.map((src, idx) => {
                const isReading = src.status === "reading";
                const isCited = src.status === "cited" || src.status === "read";
                const isActive = pinnedId === src.id || idx === focusIdx;
                return (
                  <li
                    key={src.id}
                    className="cf-drp-source"
                    data-active={pinnedId === src.id || undefined}
                    data-focused={isActive || undefined}
                    data-skipped={src.status === "skipped" || undefined}
                    onClick={() => {
                      setFocusIdx(idx);
                      setPinnedId((cur) => (cur === src.id ? null : src.id));
                    }}
                  >
                    <span className="cf-fold-text">
                      <span className={cx(isReading && "cf-pro-shimmer-text")}>{src.title}</span>
                      <span className="cf-muted">{src.domain}</span>
                    </span>
                    <Badge tone={isCited ? "success" : isReading ? "accent" : "neutral"} dot={isReading ? "live" : undefined}>
                      {src.status}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </div>

          <svg className="cf-drp-bridge" viewBox={`0 0 44 ${svgHeight}`} preserveAspectRatio="none" aria-hidden="true">
            {links.map((lnk) => (
              <g key={lnk.key}>
                <path d={lnk.d} className="cf-drp-link" data-lit={lnk.lit || undefined} />
                {lnk.active && <path d={lnk.d} className="cf-drp-link-pulse" />}
              </g>
            ))}
          </svg>

          <div className="cf-drp-col">
            <div className="cf-drp-col-head">
              <span>Report outline</span>
              <span>{doneCount}/{normalizedSections.length}</span>
            </div>
            <ul className="cf-drp-sections" aria-label="Report sections">
              {normalizedSections.map((sec) => {
                const st = sec.resolvedStatus;
                return (
                  <li key={sec.id} className="cf-drp-section" data-status={st} data-done={st === "done" || undefined}>
                    <span className="cf-island-ring" aria-hidden="true">
                      {st === "done" ? (
                        <svg viewBox="0 0 16 16" width="15" height="15" fill="none">
                          <circle cx="8" cy="8" r="6.5" fill="color-mix(in srgb, var(--cf-success) 16%, transparent)" />
                          <path d="M5 8.3l2.1 2.1 4.1-4.5" stroke="var(--cf-success)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="cf-island-check-path" />
                        </svg>
                      ) : st === "writing" ? (
                        <svg viewBox="0 0 16 16" width="15" height="15" fill="none" className="cf-island-ring-spin">
                          <circle cx="8" cy="8" r="5.5" stroke="var(--cf-subtle)" strokeWidth="1.8" />
                          <circle cx="8" cy="8" r="5.5" stroke="var(--cf-accent)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="12 24" />
                        </svg>
                      ) : (
                        <span className="cf-group-ring-queued" />
                      )}
                    </span>
                    <span className={cx("cf-choice-label", st === "writing" && "cf-pro-shimmer-text")} style={{ flex: 1, minWidth: 0 }}>
                      {sec.title}
                    </span>
                    {(sec.words !== undefined || sec.citations !== undefined) && (
                      <span className="cf-time">
                        {sec.words !== undefined ? `${sec.words}w` : ""}
                        {sec.words !== undefined && sec.citations !== undefined ? " · " : ""}
                        {sec.citations !== undefined ? `${sec.citations}c` : ""}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {pinnedSource && (
          <div className="cf-drp-detail" role="region" aria-label={`Source details: ${pinnedSource.title}`}>
            <div>
              <div>
                <strong>{pinnedSource.title}</strong>
                <span className="cf-muted"> · {pinnedSource.domain}</span>
              </div>
              {pinnedSource.snippet && <p className="cf-muted" style={{ margin: "2px 0 0" }}>{pinnedSource.snippet}</p>}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setPinnedId(null)}>Close</Button>
          </div>
        )}

        {(onStop || onDigDeeper || onOpenReport) && (
          <div className="cf-drp-foot">
            {onStop && working && <Button size="sm" variant="ghost" onClick={onStop}>Stop</Button>}
            {onDigDeeper && <Button size="sm" variant="secondary" onClick={onDigDeeper}>Dig deeper</Button>}
            {onOpenReport && doneCount === normalizedSections.length && (
              <Button size="sm" variant="primary" onClick={onOpenReport}>Open report</Button>
            )}
          </div>
        )}
      </div>

      <span role="status" className="cf-sr-only">
        {title}: {doneCount} of {normalizedSections.length} sections complete
      </span>
    </section>
  );
}

export interface ResearchProgressProps extends Omit<DeepResearchProgressProps, "question"> {
  query: string;
}

/** Deep-research progress view linking gathered sources to emerging report sections. */
export function ResearchProgress(props: ResearchProgressProps) {
  return <DeepResearchProgress {...props} question={props.query} />;
}
