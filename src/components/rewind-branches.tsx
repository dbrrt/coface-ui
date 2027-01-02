"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { cx } from "../lib/cx.js";
import { PauseIcon, PlayIcon, RotateIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import type { Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export interface RewindTask {
  id: string;
  label: string;
  /** Start time in seconds on the run clock. */
  start: number;
  /** End time in seconds on the run clock. */
  end: number;
  failed?: boolean;
  tool?: string;
  tokens?: number;
}

export interface RewindCheckpoint {
  id: string;
  label: string;
  /** Time in seconds on the run clock. */
  at: number;
}

export interface RewindBranch {
  id: string;
  name: string;
  /** Parent branch id this attempt rewound from. */
  parent?: string;
  /** Checkpoint id or label on the parent where this branch forked. */
  checkpoint?: string;
  tasks: RewindTask[];
  checkpoints?: RewindCheckpoint[];
  result?: { ok: boolean; label: string };
  tone?: Tone;
  /** Starting token count before this branch's tasks (overrides computed restored tokens). */
  base?: number;
}

export interface RewindBranchesProps {
  title?: string;
  /** Attempts in execution order. The first is the initial run; subsequent ones are rewinds. */
  branches: RewindBranch[];
  /** Agent id used for its deterministic pixel mark. */
  agentId?: string;
  /** Context window size in tokens. Defaults to 200,000. */
  contextLimit?: number;
  /** Replay speed multiplier relative to real seconds. Defaults to 5. */
  speed?: number;
  /** Loops the replay continuously. Off, or under reduced motion, shows the final state at once. */
  autoPlay?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const REWIND_REAL_SEC = 0.72;
const HOLD_REAL_SEC = 2.2;
const LANE_H = 42;
const TONE_CYCLE: Tone[] = ["accent", "success", "warning", "neutral"];

const prefersReduced = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

function formatTokens(n: number): string {
  const safe = Math.max(0, Math.round(n));
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (safe >= 1000) return `${Math.round(safe / 1000)}k`;
  return String(safe);
}

interface BranchMeta {
  branch: RewindBranch;
  index: number;
  parentIndex: number;
  checkpointAt: number;
  checkpointLabel: string;
  startSec: number;
  endSec: number;
  tone: Tone;
  restoredTokens: number;
  addedTokens: number;
  droppedTokens: number;
}

interface ScheduleSegment {
  kind: "run" | "rewind" | "hold";
  branchIndex: number;
  parentIndex: number;
  realStart: number;
  realEnd: number;
  clockFrom: number;
  clockTo: number;
  checkpointLabel: string;
}

function buildPlan(branches: RewindBranch[], speed: number): {
  metas: BranchMeta[];
  segments: ScheduleSegment[];
  maxClock: number;
  activeDuration: number;
  totalDuration: number;
} {
  const safeSpeed = Math.max(0.25, speed);
  const indexById = new Map<string, number>();
  branches.forEach((b, i) => indexById.set(b.id, i));

  // First pass: resolve parent links, checkpoint times, and task spans.
  const raw = branches.map((branch, index) => {
    const parentIndex = branch.parent !== undefined ? (indexById.get(branch.parent) ?? -1) : -1;
    const parentBranch = parentIndex >= 0 ? branches[parentIndex] : undefined;
    const cp = parentBranch?.checkpoints?.find(
      (c) => c.id === branch.checkpoint || c.label === branch.checkpoint,
    );
    const firstStart = branch.tasks.length > 0 ? Math.min(...branch.tasks.map((t) => t.start)) : 0;
    const checkpointAt = cp?.at ?? firstStart;
    const checkpointLabel = cp?.label ?? branch.checkpoint ?? "Checkpoint";
    const startSec = parentIndex >= 0 ? checkpointAt : firstStart;
    const endSec = branch.tasks.length > 0 ? Math.max(startSec, ...branch.tasks.map((t) => t.end)) : startSec + 1;
    const tone = branch.tone ?? TONE_CYCLE[index % TONE_CYCLE.length]!;
    return { branch, index, parentIndex, checkpointAt, checkpointLabel, startSec, endSec, tone };
  });

  // Compute earliest rewind cut point per branch (for dropped tokens).
  const cutByIndex = new Map<number, number>();
  for (const item of raw) {
    if (item.parentIndex >= 0) {
      const prev = cutByIndex.get(item.parentIndex);
      cutByIndex.set(item.parentIndex, prev === undefined ? item.checkpointAt : Math.min(prev, item.checkpointAt));
    }
  }

  // Compute restored, added, and dropped token counts.
  const metas: BranchMeta[] = [];
  for (const item of raw) {
    let restoredTokens = item.branch.base ?? 0;
    if (item.branch.base === undefined && item.parentIndex >= 0) {
      const parentMeta = metas[item.parentIndex]!;
      const parentKept = parentMeta.branch.tasks
        .filter((t) => t.end <= item.checkpointAt + 0.001)
        .reduce((sum, t) => sum + (t.tokens ?? 0), 0);
      restoredTokens = parentMeta.restoredTokens + parentKept;
    }
    const cut = cutByIndex.get(item.index);
    let keptAdded = 0;
    let droppedTokens = 0;
    for (const task of item.branch.tasks) {
      const tok = task.tokens ?? 0;
      if (cut !== undefined && task.start >= cut - 0.001) droppedTokens += tok;
      else keptAdded += tok;
    }
    metas.push({
      ...item,
      restoredTokens,
      addedTokens: keptAdded,
      droppedTokens,
    });
  }

  const maxClock = Math.max(1, ...metas.map((m) => m.endSec));

  // Build playback segments in real seconds.
  const segments: ScheduleSegment[] = [];
  let cursor = 0;
  for (const meta of metas) {
    if (meta.parentIndex >= 0) {
      const parentMeta = metas[meta.parentIndex]!;
      segments.push({
        kind: "rewind",
        branchIndex: meta.index,
        parentIndex: meta.parentIndex,
        realStart: cursor,
        realEnd: cursor + REWIND_REAL_SEC,
        clockFrom: parentMeta.endSec,
        clockTo: meta.checkpointAt,
        checkpointLabel: meta.checkpointLabel,
      });
      cursor += REWIND_REAL_SEC;
    }
    const runReal = Math.max(0.25, (meta.endSec - meta.startSec) / safeSpeed);
    segments.push({
      kind: "run",
      branchIndex: meta.index,
      parentIndex: meta.parentIndex,
      realStart: cursor,
      realEnd: cursor + runReal,
      clockFrom: meta.startSec,
      clockTo: meta.endSec,
      checkpointLabel: meta.checkpointLabel,
    });
    cursor += runReal;
  }

  const activeDuration = cursor;
  segments.push({
    kind: "hold",
    branchIndex: Math.max(0, metas.length - 1),
    parentIndex: -1,
    realStart: cursor,
    realEnd: cursor + HOLD_REAL_SEC,
    clockFrom: maxClock,
    clockTo: maxClock,
    checkpointLabel: "",
  });

  return {
    metas,
    segments,
    maxClock,
    activeDuration,
    totalDuration: cursor + HOLD_REAL_SEC,
  };
}

/** Replays an agent run that fails, rewinds to a checkpoint, and forks onto a new attempt lane. */
export function RewindBranches({
  title = "Rewind branches",
  branches,
  agentId = "agent",
  contextLimit = 200_000,
  speed = 5,
  autoPlay = true,
  headingLevel = 3,
  className,
}: RewindBranchesProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const plan = useMemo(() => buildPlan(branches, speed), [branches, speed]);
  const startAtEnd = !autoPlay || prefersReduced() || branches.length === 0;

  const [paused, setPaused] = useState(startAtEnd);
  const [elapsed, setElapsed] = useState(() => (startAtEnd ? plan.activeDuration : 0));
  const [focusedBranchId, setFocusedBranchId] = useState<string | null>(null);

  const elapsedRef = useRef(elapsed);
  elapsedRef.current = elapsed;

  // Reset playback cleanly if branches or speed change.
  useEffect(() => {
    const showFinal = !autoPlay || prefersReduced() || branches.length === 0;
    setPaused(showFinal);
    const initial = showFinal ? plan.activeDuration : 0;
    elapsedRef.current = initial;
    setElapsed(initial);
  }, [plan, autoPlay, branches.length]);

  // Deterministic rAF playback loop with hidden-tab pause and frame-delta cap.
  useEffect(() => {
    if (paused || branches.length === 0) return;
    let lastTs: number | undefined;
    let frame = 0;

    const tick = (now: number) => {
      if (document.hidden) {
        lastTs = undefined;
        frame = requestAnimationFrame(tick);
        return;
      }
      if (lastTs !== undefined) {
        const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        let next = elapsedRef.current + dt;
        if (next >= plan.totalDuration) {
          if (autoPlay && !prefersReduced()) {
            next = 0;
          } else {
            next = plan.activeDuration;
            elapsedRef.current = next;
            setElapsed(next);
            setPaused(true);
            return;
          }
        }
        elapsedRef.current = next;
        setElapsed(next);
      }
      lastTs = now;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, autoPlay, plan, branches.length]);

  // Derive current playback frame from elapsed time.
  const currentSeg =
    plan.segments.find((s) => elapsed >= s.realStart && elapsed < s.realEnd) ??
    plan.segments[plan.segments.length - 1];

  const isDone = !currentSeg || currentSeg.kind === "hold";
  const isRewinding = currentSeg?.kind === "rewind";
  const segProgress =
    currentSeg && currentSeg.realEnd > currentSeg.realStart
      ? Math.max(0, Math.min(1, (elapsed - currentSeg.realStart) / (currentSeg.realEnd - currentSeg.realStart)))
      : 1;
  const playheadClock = currentSeg
    ? currentSeg.clockFrom + (currentSeg.clockTo - currentSeg.clockFrom) * segProgress
    : plan.maxClock;

  // Determine which branches have started and which parent cuts are active.
  const startedBranchSet = new Set<number>();
  const rewoundCuts = new Map<number, number>();
  for (const seg of plan.segments) {
    if (seg.kind === "run" && elapsed >= seg.realStart) {
      startedBranchSet.add(seg.branchIndex);
    }
    if (seg.kind === "rewind" && elapsed >= seg.realStart) {
      const existing = rewoundCuts.get(seg.parentIndex);
      rewoundCuts.set(seg.parentIndex, existing === undefined ? seg.clockTo : Math.min(existing, seg.clockTo));
    }
  }
  if (isDone) {
    plan.metas.forEach((m) => startedBranchSet.add(m.index));
  }

  // Ancestor highlight set when hovering or focusing an attempt button.
  const highlightedIds = useMemo(() => {
    if (!focusedBranchId) return null;
    const set = new Set<string>();
    const byId = new Map(branches.map((b) => [b.id, b]));
    let cur: string | undefined = focusedBranchId;
    const guard = new Set<string>();
    while (cur && byId.has(cur) && !guard.has(cur)) {
      guard.add(cur);
      set.add(cur);
      cur = byId.get(cur)?.parent;
    }
    return set;
  }, [focusedBranchId, branches]);

  // Live announcements only on rewind or completion.
  const announcement = useMemo(() => {
    if (isRewinding && currentSeg) {
      const target = plan.metas[currentSeg.branchIndex];
      return `Rewound to ${currentSeg.checkpointLabel}, starting ${target?.branch.name ?? "next attempt"}.`;
    }
    if (isDone && plan.metas.length > 0) {
      const last = plan.metas[plan.metas.length - 1]!;
      return last.branch.result
        ? `${last.branch.name}: ${last.branch.result.label}.`
        : `${last.branch.name} complete.`;
    }
    return "";
  }, [isRewinding, isDone, currentSeg?.branchIndex, currentSeg?.checkpointLabel, plan.metas]);

  const toPct = (sec: number) => `${Math.max(0, Math.min(100, (sec / plan.maxClock) * 100))}%`;
  const laneCount = Math.max(1, plan.metas.length);
  const svgHeight = laneCount * LANE_H;

  const togglePlay = () => {
    if (paused && elapsedRef.current >= plan.activeDuration - 0.01) {
      elapsedRef.current = 0;
      setElapsed(0);
    }
    setPaused((p) => !p);
  };

  const restart = () => {
    elapsedRef.current = 0;
    setElapsed(0);
    setPaused(false);
  };

  return (
    <section className={cx("cf-card cf-rb", className)} aria-labelledby={titleId}>
      <header className="cf-card-head cf-rb-head">
        <div className="cf-rb-head-start">
          <PixelMark seed={agentId} working={!paused && !isDone} size={15} />
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {isRewinding && (
            <Badge tone="warning">Rewinding to {currentSeg?.checkpointLabel}</Badge>
          )}
        </div>
        <div className="cf-rb-controls">
          <Button
            size="sm"
            variant="ghost"
            icon={paused ? <PlayIcon /> : <PauseIcon />}
            aria-pressed={!paused}
            onClick={togglePlay}
          >
            {paused ? "Play" : "Pause"}
          </Button>
          {isDone && paused && (
            <Button size="sm" variant="ghost" icon={<RotateIcon />} onClick={restart}>
              Replay
            </Button>
          )}
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {plan.metas.length === 0 ? (
        <p className="cf-muted cf-rb-empty">No attempts recorded.</p>
      ) : (
        <>
          {/* Timeline always runs left-to-right */}
          <div className="cf-rb-graph" dir="ltr">
            <div className="cf-rb-labels">
              {plan.metas.map((meta) => {
                const isDim = highlightedIds !== null && !highlightedIds.has(meta.branch.id);
                const started = startedBranchSet.has(meta.index);
                const runningNow = !isDone && currentSeg?.kind === "run" && currentSeg.branchIndex === meta.index;
                const origin = meta.parentIndex >= 0 ? `rewound from ${meta.checkpointLabel}` : "initial run";
                const outcome = meta.branch.result
                  ? `${meta.branch.result.ok ? "succeeded" : "failed"}: ${meta.branch.result.label}`
                  : "in progress";

                return (
                  <button
                    key={meta.branch.id}
                    type="button"
                    className="cf-rb-branch-btn"
                    dir="auto"
                    data-tone={meta.tone}
                    data-dim={isDim || !started || undefined}
                    aria-label={`${meta.branch.name}, ${origin}, ${outcome}`}
                    title={meta.branch.name}
                    onMouseEnter={() => setFocusedBranchId(meta.branch.id)}
                    onMouseLeave={() => setFocusedBranchId(null)}
                    onFocus={() => setFocusedBranchId(meta.branch.id)}
                    onBlur={() => setFocusedBranchId(null)}
                  >
                    <PixelMark
                      seed={`${agentId}:${meta.branch.id}`}
                      working={runningNow}
                      size={13}
                      className="cf-rb-branch-mark"
                    />
                    <span className="cf-rb-branch-name">{meta.branch.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="cf-rb-tracks" style={{ height: `${svgHeight}px` }}>
              {/* Fork connectors */}
              <svg
                className="cf-rb-connectors"
                viewBox={`0 0 100 ${svgHeight}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {plan.metas.map((meta) => {
                  if (meta.parentIndex < 0) return null;
                  const started = startedBranchSet.has(meta.index);
                  if (!started) return null;
                  const x = (meta.checkpointAt / plan.maxClock) * 100;
                  const y1 = meta.parentIndex * LANE_H + LANE_H / 2;
                  const y2 = meta.index * LANE_H + LANE_H / 2;
                  const dim = highlightedIds !== null && !highlightedIds.has(meta.branch.id);
                  return (
                    <path
                      key={`fork-${meta.branch.id}`}
                      className="cf-rb-fork-path"
                      data-tone={meta.tone}
                      data-dim={dim || undefined}
                      d={`M ${x} ${y1} L ${x} ${y2 - 8} Q ${x} ${y2} ${Math.min(100, x + 2.5)} ${y2}`}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              </svg>

              {/* Lanes */}
              {plan.metas.map((meta) => {
                const started = startedBranchSet.has(meta.index);
                const isActiveRun = !isDone && currentSeg?.kind === "run" && currentSeg.branchIndex === meta.index;
                const isRewindParent = isRewinding && currentSeg?.parentIndex === meta.index;
                const cutAt = rewoundCuts.get(meta.index);
                const dim = highlightedIds !== null && !highlightedIds.has(meta.branch.id);

                // Calculate branch progress clock.
                const branchClock = isActiveRun
                  ? playheadClock
                  : started
                    ? meta.endSec
                    : meta.startSec;

                const finishedBranch = started && (!isActiveRun || branchClock >= meta.endSec - 0.01);

                return (
                  <div
                    key={meta.branch.id}
                    className="cf-rb-lane"
                    data-tone={meta.tone}
                    data-dim={dim || undefined}
                    style={{ height: `${LANE_H}px` }}
                  >
                    {/* Base guide line */}
                    {started && (
                      <span
                        className="cf-rb-guide"
                        style={{
                          left: toPct(meta.startSec),
                          width: toPct(Math.max(0, (cutAt ?? meta.endSec) - meta.startSec)),
                        }}
                      />
                    )}
                    {/* Abandoned future dashed line */}
                    {cutAt !== undefined && cutAt < meta.endSec && (
                      <span
                        className="cf-rb-abandoned-line"
                        style={{
                          left: toPct(cutAt),
                          width: toPct(meta.endSec - cutAt),
                        }}
                      />
                    )}

                    {/* Checkpoints */}
                    {(meta.branch.checkpoints ?? []).map((cp) => {
                      const reached = started && branchClock >= cp.at;
                      if (!reached) return null;
                      const lit = isRewindParent && currentSeg?.checkpointLabel === cp.label;
                      return (
                        <span
                          key={cp.id}
                          className="cf-rb-cp"
                          data-lit={lit || undefined}
                          style={{ left: toPct(cp.at) }}
                          title={`Checkpoint: ${cp.label}`}
                        >
                          <span className="cf-rb-cp-dot" />
                          {lit && <span className="cf-rb-cp-tag" dir="auto">{cp.label}</span>}
                        </span>
                      );
                    })}

                    {/* Tasks */}
                    {started && meta.branch.tasks.map((task) => {
                      if (branchClock < task.start) return null;
                      const visibleEnd = Math.min(task.end, branchClock);
                      const runningTask = isActiveRun && branchClock >= task.start && branchClock < task.end;
                      const abandoned = cutAt !== undefined && task.start >= cutAt - 0.001;
                      const widthPct = Math.max(0.8, ((visibleEnd - task.start) / plan.maxClock) * 100);
                      return (
                        <span
                          key={task.id}
                          className="cf-rb-task"
                          data-failed={task.failed || undefined}
                          data-abandoned={abandoned || undefined}
                          data-running={runningTask || undefined}
                          style={{
                            left: toPct(task.start),
                            width: `${widthPct}%`,
                          }}
                          title={`${task.label}${task.tool ? ` (${task.tool})` : ""}${task.failed ? " — failed" : ""}`}
                        >
                          {runningTask && <span className="cf-rb-task-sheen" aria-hidden="true" />}
                          <span className="cf-rb-task-label" dir="auto">{task.label}</span>
                        </span>
                      );
                    })}

                    {/* Fork spark */}
                    {meta.parentIndex >= 0 && isActiveRun && segProgress < 0.25 && (
                      <span className="cf-rb-spark" style={{ left: toPct(meta.checkpointAt) }} aria-hidden="true" />
                    )}

                    {/* Result tag */}
                    {finishedBranch && meta.branch.result && (
                      <span
                        className="cf-rb-result"
                        data-ok={meta.branch.result.ok || undefined}
                        data-abandoned={cutAt !== undefined || undefined}
                        style={{ left: toPct(Math.min(plan.maxClock * 0.96, meta.endSec)) }}
                      >
                        <Badge tone={meta.branch.result.ok ? "success" : "danger"}>
                          {meta.branch.result.label}
                        </Badge>
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Playhead */}
              {!isDone && (
                <span
                  className="cf-rb-playhead"
                  data-rewinding={isRewinding || undefined}
                  style={{ left: toPct(playheadClock) }}
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          {/* Context meters */}
          <div className="cf-rb-contexts" role="group" aria-label="Context usage per attempt">
            {plan.metas.map((meta) => {
              const started = startedBranchSet.has(meta.index);
              const isActiveRun = !isDone && currentSeg?.kind === "run" && currentSeg.branchIndex === meta.index;
              const cutAt = rewoundCuts.get(meta.index);
              const dim = highlightedIds !== null && !highlightedIds.has(meta.branch.id);

              // Interpolate tokens currently consumed on this branch.
              const branchClock = isActiveRun ? playheadClock : started ? meta.endSec : meta.startSec;
              let liveKept = 0;
              let liveDropped = 0;
              if (started) {
                for (const task of meta.branch.tasks) {
                  const tok = task.tokens ?? 0;
                  const frac =
                    task.end > task.start
                      ? Math.max(0, Math.min(1, (branchClock - task.start) / (task.end - task.start)))
                      : branchClock >= task.start ? 1 : 0;
                  const earned = tok * frac;
                  if (cutAt !== undefined && task.start >= cutAt - 0.001) liveDropped += earned;
                  else liveKept += earned;
                }
              }

              const restored = started ? meta.restoredTokens : 0;
              const used = restored + liveKept;
              const restoredPct = Math.min(100, (restored / contextLimit) * 100);
              const addedPct = Math.min(100 - restoredPct, (liveKept / contextLimit) * 100);
              const droppedPct = Math.min(100 - restoredPct - addedPct, (liveDropped / contextLimit) * 100);

              const barLabel = `${meta.branch.name}: ${formatTokens(used)} of ${formatTokens(contextLimit)} tokens${restored > 0 ? `, ${formatTokens(restored)} restored from checkpoint` : ""}${liveDropped > 0 ? `, ${formatTokens(liveDropped)} dropped on rewind` : ""}`;

              return (
                <div
                  key={`ctx-${meta.branch.id}`}
                  className="cf-rb-ctx-row"
                  data-tone={meta.tone}
                  data-dim={dim || !started || undefined}
                >
                  <span className="cf-rb-ctx-name" dir="auto" title={meta.branch.name}>
                    {meta.branch.name}
                  </span>
                  <div className="cf-rb-ctx-track" role="img" aria-label={barLabel}>
                    {restoredPct > 0 && (
                      <span
                        className="cf-rb-ctx-restored"
                        style={{ width: `${restoredPct}%` } as CSSProperties}
                      />
                    )}
                    {addedPct > 0 && (
                      <span
                        className="cf-rb-ctx-added"
                        style={{ width: `${addedPct}%` } as CSSProperties}
                      />
                    )}
                    {droppedPct > 0 && (
                      <span
                        className="cf-rb-ctx-dropped"
                        style={{ width: `${droppedPct}%` } as CSSProperties}
                      />
                    )}
                  </div>
                  <span className="cf-time cf-rb-ctx-val">
                    {formatTokens(used)}
                    {liveDropped > 0 && (
                      <span className="cf-rb-ctx-drop-val"> (−{formatTokens(liveDropped)})</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
