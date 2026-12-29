"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { MoreIcon } from "../lib/icons.js";
import { packRows } from "../lib/operations.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { StatusBadge, type ApprovalDecision } from "./agents.js";
import { DropdownMenu, Popover } from "./overlays.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface LaneAgent {
  id: string;
  name: string;
  detail?: string;
}

export interface LaneTask {
  id: string;
  agentId: string;
  title: string;
  status: RunStatus;
  /** Epoch milliseconds. */
  startedAt: number;
  /** Leave out while it is going on: the block then reaches the current time. */
  endedAt?: number;
  detail?: ReactNode;
  /** Agent that took over when this ended. */
  handedTo?: string;
}

export interface AgentLanesProps {
  title?: string;
  agents: LaneAgent[];
  tasks: LaneTask[];
  /** How far back the lanes reach. */
  spanMs?: number;
  /** Replaces the live clock. */
  now?: number;
  /** Shows approve and deny on waiting tasks. */
  onDecide?: (task: LaneTask, decision: ApprovalDecision) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const ROW = 30;
const GAP = 7;

/** Who is doing what, and since when. One lane per agent, with now at the right edge. */
export function AgentLanes({
  title = "Agents", agents, tasks, spanMs = 30 * 60_000, now: fixedNow, onDecide, headingLevel = 3, className,
}: AgentLanesProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const live = useNow(fixedNow === undefined);
  // Before the clock starts, the latest known time stands in, so the server can render the lanes.
  const now = fixedNow ?? live ?? Math.max(0, ...tasks.map((task) => task.endedAt ?? task.startedAt));
  const from = now - spanMs;
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const x = (at: number) => Math.min(100, Math.max(0, ((at - from) / spanMs) * 100));
  const endOf = (task: LaneTask) => task.endedAt ?? Math.max(now, task.startedAt);
  const waiting = tasks.filter((task) => task.status === "waiting").length;

  let top = 0;
  const lanes = agents.map((agent) => {
    const own = tasks.filter((task) => task.agentId === agent.id && endOf(task) >= from && task.startedAt <= now);
    const { rows, count } = packRows(own.map((task) => ({ from: task.startedAt, to: endOf(task) })));
    const height = count * ROW + GAP * 2;
    const lane = { agent, own, rows, height, top };
    top += height;
    return lane;
  });
  const handoffs = lanes.flatMap((lane) => lane.own.flatMap((task, index) => {
    const target = lanes.find((other) => other.agent.id === task.handedTo);
    if (!target || target === lane || task.endedAt === undefined) return [];
    const start = lane.top + GAP + lane.rows[index]! * ROW + ROW / 2;
    const end = target.top + GAP + ROW / 2;
    return [{ id: task.id, left: x(task.endedAt), top: Math.min(start, end), height: Math.abs(end - start), up: end < start }];
  }));

  return (
    <section className={cx("cf-card cf-lanes", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span role="status" className="cf-muted">{waiting > 0 ? `${waiting} waiting for you` : ""}</span>
      </header>
      <div className="cf-lanes-grid">
        <div className="cf-lanes-names" aria-hidden="true">
          {lanes.map(({ agent, height }) => (
            <div key={agent.id} style={{ height }}>
              <Avatar name={agent.name} kind="agent" size={22} decorative />
              <span><span>{agent.name}</span>{agent.detail && <span className="cf-muted">{agent.detail}</span>}</span>
            </div>
          ))}
        </div>
        <div className="cf-lanes-plot">
          {lanes.map(({ agent, own, rows, height }) => (
            <ul key={agent.id} aria-label={own.length > 0 ? agent.name : `${agent.name}, idle`} style={{ height }}>
              {own.map((task, index) => {
                const start = x(task.startedAt);
                const length = formatDuration(Math.floor((endOf(task) - task.startedAt) / 1000) * 1000);
                const target = agents.find((other) => other.id === task.handedTo);
                return (
                  <li key={task.id} style={{ left: `${start}%`, width: `${x(endOf(task)) - start}%`, top: GAP + rows[index]! * ROW }}>
                    <Popover
                      title={task.title} description={`${agent.name}, ${length}`}
                      open={openId === task.id} onOpenChange={(open) => setOpenId(open ? task.id : null)}
                      trigger={
                        <button
                          type="button" className="cf-lanes-task" data-tone={statusTone[task.status]} data-status={task.status}
                          aria-label={`${task.title}, ${statusLabel[task.status]}, ${length}`}
                        >
                          <span>{task.title}</span>
                        </button>
                      }
                    >
                      <div className="cf-lanes-detail">
                        <StatusBadge status={task.status} />
                        {task.detail && <div>{task.detail}</div>}
                        {target && <p className="cf-muted">Handed to {target.name}</p>}
                        {task.status === "waiting" && onDecide && (
                          <div className="cf-lanes-actions">
                            {(["denied", "approved"] as const).map((decision) => (
                              <Button
                                key={decision} size="sm" variant={decision === "approved" ? "primary" : "secondary"}
                                onClick={() => {
                                  setOpenId(null);
                                  onDecide(task, decision);
                                }}
                              >
                                {decision === "approved" ? "Approve" : "Deny"}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    </Popover>
                  </li>
                );
              })}
            </ul>
          ))}
          {handoffs.map(({ id, up, left, ...place }) => (
            <span key={id} className="cf-lanes-handoff" data-up={up || undefined} style={{ ...place, left: `${left}%` }} aria-hidden="true" />
          ))}
        </div>
        <div className="cf-lanes-axis" aria-hidden="true">
          <span>{formatDuration(spanMs).replace(/ 0[sm]$/, "")} ago</span>
          <span>{formatDuration(spanMs / 2).replace(/ 0[sm]$/, "")}</span>
          <span>Now</span>
        </div>
      </div>
    </section>
  );
}

export interface SwimlaneAgent {
  id: string;
  name: string;
  color?: string;
}

export interface SwimlaneStep {
  id: string;
  agent: string;
  label: string;
  start: number;
  end?: number;
  icon?: ReactNode;
  from?: string | string[];
}

export interface SwimlaneMenuItem {
  id: string;
  label: string;
  danger?: boolean;
  onSelect?: () => void;
}

export interface AgentSwimlaneCardProps {
  title: string;
  icon?: ReactNode;
  color?: string;
  agents: SwimlaneAgent[];
  steps: SwimlaneStep[];
  time?: number;
  running?: boolean;
  progress?: number;
  span?: number;
  priority?: "urgent" | "high" | "medium" | "low";
  menu?: SwimlaneMenuItem[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const SWIMLANE_PALETTE = ["var(--cf-accent)", "#7c3aed", "#0d9488", "#d97706", "#16a34a"];

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m} min` : `${m} min ${rem} s`;
}

/** Task card that unfolds into live agent swimlanes with handoff connectors. */
export function AgentSwimlaneCard({
  title,
  icon,
  color = "var(--cf-accent)",
  agents,
  steps,
  time = 0,
  running = false,
  progress,
  span = 18,
  priority = "medium",
  menu,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  headingLevel = 3,
  className,
}: AgentSwimlaneCardProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [open, setOpen] = useControlled(controlledOpen, defaultOpen, onOpenChange);
  const [elapsed, setElapsed] = useState(time);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setElapsed(time);
  }, [time]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed((t) => t + 0.5), 500);
    return () => clearInterval(id);
  }, [running]);

  const maxPlanEnd = Math.max(span, ...steps.map((s) => s.end ?? s.start + 4));
  const computedProgress = progress ?? (maxPlanEnd > 0 ? Math.min(1, Math.max(0, elapsed / maxPlanEnd)) : 0);
  const pct = Math.round(computedProgress * 100);
  const agentColor = (id: string) => {
    const idx = agents.findIndex((a) => a.id === id);
    return agents[idx]?.color ?? SWIMLANE_PALETTE[Math.max(0, idx) % SWIMLANE_PALETTE.length]!;
  };
  const activeStep = steps.find((s) => s.start <= elapsed && (s.end === undefined || s.end >= elapsed));
  const activeAgent = activeStep ? agents.find((a) => a.id === activeStep.agent) : undefined;
  const priorityLabel = priority[0]!.toUpperCase() + priority.slice(1);
  const windowStart = Math.max(0, elapsed - span * 0.75);
  const windowEnd = windowStart + span;

  const toggleMenu = menu && menu.length > 0 ? (
    <DropdownMenu
      align="end"
      trigger={<IconButton size="sm" label={`Actions for ${title}`} icon={<MoreIcon />} />}
      items={menu.map((m) => ({ type: "item" as const, label: m.label, destructive: m.danger, onSelect: m.onSelect }))}
    />
  ) : null;

  return (
    <section
      className={cx("cf-card cf-swimcard", className)}
      aria-labelledby={titleId}
      data-open={open || undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          setOpen(false);
          toggleRef.current?.focus();
        }
      }}
    >
      <div className="cf-swimcard-head">
        <button
          ref={toggleRef}
          type="button"
          className="cf-swimcard-toggle"
          aria-expanded={open}
          aria-label={`${title}, ${pct}%, ${activeAgent ? `${activeAgent.name} on ${activeStep?.label}, ` : ""}${formatSec(elapsed)}, ${priorityLabel} priority. ${open ? "Hide" : "Show"} the lanes`}
          onClick={() => setOpen(!open)}
        >
          <span className="cf-swimcard-glyph" style={{ "--cf-swim-tone": color } as CSSProperties} aria-hidden="true">
            {icon ?? (
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
                <path d="M8 1.5l5.5 3.2v6.6L8 14.5l-5.5-3.2V4.7z" />
              </svg>
            )}
          </span>
          <span className="cf-fold-text">
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {!open && (
              <span className="cf-muted cf-swimcard-summary">
                {pct}% · {formatSec(elapsed)} · {priorityLabel}
                {activeAgent ? ` · ${activeAgent.name}` : ""}
              </span>
            )}
          </span>
          <span className="cf-swimcard-bar" aria-hidden="true">
            <span style={{ width: `${pct}%`, background: color }} />
          </span>
          <span className="cf-time">{pct}%</span>
        </button>
        {toggleMenu}
      </div>

      {open && (
        <div className="cf-swimcard-body">
          <div className="cf-swimcard-meta">
            <Badge tone={priority === "urgent" ? "danger" : priority === "high" ? "warning" : "neutral"}>{priorityLabel}</Badge>
            <span className="cf-time">Runtime {formatSec(elapsed)}</span>
            <span className="cf-muted">{steps.filter((s) => s.from).length} handoffs</span>
          </div>

          <div className="cf-swimcard-lanes">
            {agents.map((agent) => {
              const own = steps.filter((s) => s.agent === agent.id);
              const tone = agentColor(agent.id);
              return (
                <div key={agent.id} className="cf-swimcard-lane">
                  <button type="button" className="cf-swimcard-agent" title={agent.name} aria-label={agent.name}>
                    <Avatar name={agent.name} kind="agent" size={20} decorative />
                    <span>{agent.name}</span>
                  </button>
                  <div className="cf-swimcard-track">
                    {own.map((s) => {
                      const sEnd = s.end ?? Math.max(elapsed, s.start + 1);
                      const left = Math.max(0, Math.min(100, ((s.start - windowStart) / span) * 100));
                      const right = Math.max(left, Math.min(100, ((sEnd - windowStart) / span) * 100));
                      const width = Math.max(3, right - left);
                      const fillEnd = Math.min(sEnd, elapsed);
                      const fillPct = sEnd > s.start ? Math.max(0, Math.min(100, ((fillEnd - s.start) / (sEnd - s.start)) * 100)) : 0;
                      const fromIds = s.from ? (Array.isArray(s.from) ? s.from : [s.from]) : [];
                      const handoffNames = fromIds.map((fid) => {
                        const src = steps.find((st) => st.id === fid);
                        return src ? agents.find((a) => a.id === src.agent)?.name ?? src.agent : fid;
                      });
                      return (
                        <div
                          key={s.id}
                          className="cf-swimcard-step"
                          style={{ left: `${left}%`, width: `${width}%`, "--cf-step-tone": tone } as CSSProperties}
                          title={`${s.label}${handoffNames.length ? ` (from ${handoffNames.join(", ")})` : ""}`}
                        >
                          <span className="cf-swimcard-step-fill" style={{ width: `${fillPct}%` }} aria-hidden="true" />
                          <span className="cf-swimcard-step-label">{s.icon}{s.label}</span>
                        </div>
                      );
                    })}
                    {elapsed >= windowStart && elapsed <= windowEnd && (
                      <span className="cf-swimcard-now" style={{ left: `${((elapsed - windowStart) / span) * 100}%` }} aria-hidden="true" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <ol className="cf-sr-only" aria-label={`Steps for ${title}`}>
            {steps.map((s) => {
              const ag = agents.find((a) => a.id === s.agent)?.name ?? s.agent;
              const state = s.end !== undefined && elapsed >= s.end ? "done" : elapsed >= s.start ? "in progress" : "upcoming";
              const fromList = s.from ? (Array.isArray(s.from) ? s.from : [s.from]) : [];
              return (
                <li key={s.id}>
                  {ag}: {s.label}, {state}{fromList.length > 0 ? `, handed over from ${fromList.join(", ")}` : ""}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

export interface TimingParticipant {
  id: string;
  name: string;
  kind?: "agent" | "person";
  color?: string;
}

export interface TimingSegment {
  id?: string;
  who: string;
  state: "thinking" | "tool" | "waiting";
  start: number;
  end?: number;
  label?: string;
}

export interface TimingHandoff {
  id?: string;
  from: string;
  to: string;
  at: number;
  label?: string;
}

export interface AgentTimingProps {
  participants: TimingParticipant[];
  segments: TimingSegment[];
  handoffs?: TimingHandoff[];
  now?: number;
  duration?: number;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function fmtClockSec(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = (s % 60).toFixed(1).replace(/\.0$/, "");
  return `${m}:${Number(r) < 10 ? "0" : ""}${r}`;
}

/** Digital-timing style diagram per agent: baseline, thinking, tool call, waiting, and handoff arrows. */
export function AgentTiming({
  participants,
  segments,
  handoffs = [],
  now,
  duration,
  title = "Agent timing",
  headingLevel = 3,
  className,
}: AgentTimingProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const maxSegEnd = Math.max(1, ...segments.map((s) => s.end ?? now ?? s.start + 2), ...handoffs.map((h) => h.at));
  const totalSec = duration ?? Math.max(maxSegEnd * 1.05, now ?? 1);

  const indexedSegments = useMemo(
    () => segments.map((s, i) => ({ ...s, key: s.id ?? `${s.who}-${s.start}-${i}` })),
    [segments],
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(indexedSegments[0]?.key ?? null);
  const segRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectedSeg = indexedSegments.find((s) => s.key === selectedKey) ?? null;

  const onSegKeyDown = (e: KeyboardEvent<HTMLButtonElement>, seg: (typeof indexedSegments)[number]) => {
    const rowSegs = indexedSegments.filter((s) => s.who === seg.who).sort((a, b) => a.start - b.start);
    const idx = rowSegs.findIndex((s) => s.key === seg.key);
    const pIdx = participants.findIndex((p) => p.id === seg.who);

    if (e.key === "Escape" && selectedKey) {
      e.preventDefault();
      setSelectedKey(null);
      return;
    }
    if (e.key === "ArrowRight" && idx < rowSegs.length - 1) {
      e.preventDefault();
      const t = rowSegs[idx + 1]!;
      setFocusKey(t.key);
      segRefs.current[t.key]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      const t = rowSegs[idx - 1]!;
      setFocusKey(t.key);
      segRefs.current[t.key]?.focus();
    } else if (e.key === "Home" && rowSegs[0]) {
      e.preventDefault();
      setFocusKey(rowSegs[0].key);
      segRefs.current[rowSegs[0].key]?.focus();
    } else if (e.key === "End" && rowSegs[rowSegs.length - 1]) {
      e.preventDefault();
      const last = rowSegs[rowSegs.length - 1]!;
      setFocusKey(last.key);
      segRefs.current[last.key]?.focus();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const dir = e.key === "ArrowUp" ? -1 : 1;
      for (let pi = pIdx + dir; pi >= 0 && pi < participants.length; pi += dir) {
        const cand = indexedSegments.filter((s) => s.who === participants[pi]!.id);
        if (cand.length > 0) {
          const nearest = cand.reduce((b, c) => (Math.abs(c.start - seg.start) < Math.abs(b.start - seg.start) ? c : b));
          setFocusKey(nearest.key);
          segRefs.current[nearest.key]?.focus();
          break;
        }
      }
    }
  };

  return (
    <section className={cx("cf-card cf-timing", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-int-head">
          <span className="cf-muted">{segments.length} steps</span>
          {handoffs.length > 0 && <span className="cf-muted">{handoffs.length} handoffs</span>}
          <span className="cf-time">{fmtClockSec(totalSec)}</span>
        </div>
      </header>

      {participants.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No participants" /></div>
      ) : (
        <div className="cf-timing-grid">
          {participants.map((p, pIndex) => {
            const pSegs = indexedSegments.filter((s) => s.who === p.id);
            const tone = p.color ?? (p.kind === "person" ? "var(--cf-fg)" : SWIMLANE_PALETTE[pIndex % SWIMLANE_PALETTE.length]!);
            return (
              <div key={p.id} className="cf-timing-row">
                <div className="cf-timing-who">
                  <Avatar name={p.name} kind={p.kind ?? "agent"} size={22} decorative />
                  <span>{p.name}</span>
                </div>
                <div className="cf-timing-track" role="list" aria-label={p.name}>
                  <span className="cf-timing-base" aria-hidden="true" />
                  {pSegs.map((seg) => {
                    const segEnd = seg.end ?? now ?? seg.start + 1;
                    const left = Math.max(0, Math.min(100, (seg.start / totalSec) * 100));
                    const width = Math.max(2, Math.min(100 - left, ((segEnd - seg.start) / totalSec) * 100));
                    const dur = Math.max(0, segEnd - seg.start);
                    const stateWord = seg.state === "tool" ? "tool call" : seg.state === "waiting" ? "Waiting on you" : "thinking";
                    return (
                      <button
                        key={seg.key}
                        ref={(el) => { segRefs.current[seg.key] = el; }}
                        type="button"
                        role="listitem"
                        tabIndex={(focusKey ?? indexedSegments[0]?.key) === seg.key ? 0 : -1}
                        className="cf-timing-seg"
                        data-state={seg.state}
                        data-live={seg.end === undefined || undefined}
                        aria-expanded={selectedKey === seg.key}
                        aria-label={`${p.name}, ${stateWord}${seg.label ? `, ${seg.label}` : ""}, from ${fmtClockSec(seg.start)} for ${dur.toFixed(1)}s`}
                        style={{ left: `${left}%`, width: `${width}%`, "--cf-timing-tone": tone } as CSSProperties}
                        onFocus={() => setFocusKey(seg.key)}
                        onKeyDown={(e) => onSegKeyDown(e, seg)}
                        onClick={() => setSelectedKey(selectedKey === seg.key ? null : seg.key)}
                      >
                        <span className="cf-timing-seg-label">{seg.label ?? (seg.state === "waiting" ? "Waiting on you" : seg.state)}</span>
                      </button>
                    );
                  })}
                  {handoffs.filter((h) => h.from === p.id && (now === undefined || h.at <= now)).map((h, hi) => (
                    <span
                      key={h.id ?? `${h.from}-${h.to}-${hi}`}
                      className="cf-timing-handoff"
                      style={{ left: `${Math.min(100, Math.max(0, (h.at / totalSec) * 100))}%` }}
                      title={h.label ?? `Handoff to ${participants.find((x) => x.id === h.to)?.name ?? h.to}`}
                      aria-hidden="true"
                    />
                  ))}
                  {now !== undefined && now <= totalSec && (
                    <span className="cf-timing-now" style={{ left: `${(now / totalSec) * 100}%` }} aria-hidden="true" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedSeg && (
        <div className="cf-timing-card" role="region" aria-label={selectedSeg.label ?? selectedSeg.state}>
          <div className="cf-int-head">
            <strong>{participants.find((p) => p.id === selectedSeg.who)?.name ?? selectedSeg.who}</strong>
            <Badge tone={selectedSeg.state === "waiting" ? "warning" : selectedSeg.state === "tool" ? "accent" : "neutral"}>
              {selectedSeg.state === "waiting" ? "Waiting on you" : selectedSeg.state === "tool" ? "Tool call" : "Thinking"}
            </Badge>
            <span className="cf-time">
              {fmtClockSec(selectedSeg.start)} – {selectedSeg.end !== undefined ? fmtClockSec(selectedSeg.end) : "now"}
            </span>
          </div>
          {selectedSeg.label && <p className="cf-muted">{selectedSeg.label}</p>}
        </div>
      )}
    </section>
  );
}

export interface BlockedAgent {
  id: string;
  name: string;
  color?: string;
}

export interface BlockedSpan {
  id: string;
  agent: string;
  kind: "work" | "wait";
  start: number;
  end?: number;
  label?: string;
  detail?: string;
}

export interface BlockedOnYouProps {
  agents: BlockedAgent[];
  spans: BlockedSpan[];
  onResolve?: (span: BlockedSpan) => void;
  now?: number | Date;
  from?: number | Date;
  to?: number | Date;
  formatTime?: (t: number) => string;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function toMs(v: number | Date | undefined): number | undefined {
  if (v === undefined) return undefined;
  return v instanceof Date ? v.getTime() : v;
}

function defaultFormat24h(t: number): string {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Daily lanes showing agent work and pink hatched waits blocked on human approval. */
export function BlockedOnYou({
  agents,
  spans,
  onResolve,
  now: fixedNow,
  from: fromProp,
  to: toProp,
  formatTime = defaultFormat24h,
  title = "Blocked on you",
  headingLevel = 3,
  className,
}: BlockedOnYouProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const live = useNow(fixedNow === undefined);
  const now = toMs(fixedNow) ?? live ?? Math.max(Date.now(), ...spans.map((s) => s.end ?? s.start));
  const minStart = toMs(fromProp) ?? (spans.length ? Math.min(...spans.map((s) => s.start)) : now - 3_600_000);
  const maxEnd = toMs(toProp) ?? Math.max(now + 600_000, ...spans.map((s) => s.end ?? now));
  const spanMs = Math.max(1, maxEnd - minStart);

  const [openId, setOpenId] = useState<string | null>(null);
  const waitRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const approveRef = useRef<HTMLButtonElement | null>(null);

  const openWait = spans.find((s) => s.id === openId && s.kind === "wait") ?? null;
  const activeWaits = spans.filter((s) => s.kind === "wait" && s.end === undefined).length;

  useEffect(() => {
    if (openWait && openWait.end === undefined && onResolve) {
      approveRef.current?.focus();
    }
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      className={cx("cf-card cf-blocked", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && openId) {
          e.preventDefault();
          const prev = openId;
          setOpenId(null);
          waitRefs.current[prev]?.focus();
        }
      }}
    >
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span role="status" className="cf-muted">
          {activeWaits > 0 ? `${activeWaits} waiting on you` : "All clear"}
        </span>
      </header>

      {agents.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No agents" /></div>
      ) : (
        <div className="cf-blocked-wrap">
          <ul className="cf-blocked-list" aria-labelledby={titleId}>
            {agents.map((agent, i) => {
              const color = agent.color ?? SWIMLANE_PALETTE[i % SWIMLANE_PALETTE.length]!;
              const own = spans.filter((s) => s.agent === agent.id);
              return (
                <li key={agent.id} className="cf-blocked-lane">
                  <div className="cf-blocked-agent">
                    <Avatar name={agent.name} kind="agent" size={22} decorative />
                    <span>{agent.name}</span>
                  </div>
                  <div className="cf-blocked-track">
                    {own.map((sp) => {
                      const stop = sp.end ?? now;
                      const left = Math.max(0, Math.min(100, ((sp.start - minStart) / spanMs) * 100));
                      const width = Math.max(2, Math.min(100 - left, ((stop - sp.start) / spanMs) * 100));
                      const dur = formatDuration(Math.max(0, stop - sp.start));
                      if (sp.kind === "work") {
                        return (
                          <div
                            key={sp.id}
                            className="cf-blocked-work"
                            data-live={sp.end === undefined || undefined}
                            style={{ left: `${left}%`, width: `${width}%`, "--cf-blocked-tone": color } as CSSProperties}
                            title={sp.label ? `${sp.label} (${dur})` : dur}
                          >
                            <span>{sp.label ?? "Working"}</span>
                          </div>
                        );
                      }
                      const waitingNow = sp.end === undefined;
                      return (
                        <button
                          key={sp.id}
                          ref={(el) => { waitRefs.current[sp.id] = el; }}
                          type="button"
                          className="cf-blocked-wait"
                          data-open-wait={waitingNow || undefined}
                          aria-expanded={openId === sp.id}
                          aria-label={`${agent.name}, ${waitingNow ? "Waiting" : "Resolved"}, ${dur}${sp.label ? `, ${sp.label}` : ""}`}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          onClick={() => setOpenId(openId === sp.id ? null : sp.id)}
                        >
                          <span>{dur}</span>
                        </button>
                      );
                    })}
                    {now >= minStart && now <= maxEnd && (
                      <span className="cf-blocked-now" style={{ left: `${((now - minStart) / spanMs) * 100}%` }} aria-hidden="true" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="cf-lanes-axis" aria-hidden="true">
            <span>{formatTime(minStart)}</span>
            <span>{formatTime(minStart + spanMs / 2)}</span>
            <span>{formatTime(maxEnd)}</span>
          </div>
        </div>
      )}

      {openWait && (
        <div
          role="dialog"
          aria-label={openWait.label ?? "Blocked wait"}
          className="cf-blocked-dialog"
        >
          <div className="cf-int-head">
            <strong>{agents.find((a) => a.id === openWait.agent)?.name ?? openWait.agent}</strong>
            <Badge tone={openWait.end === undefined ? "warning" : "success"}>
              {openWait.end === undefined ? "Waiting" : "Resolved"}
            </Badge>
          </div>
          {openWait.label && <p>{openWait.label}</p>}
          {openWait.detail && <p className="cf-muted">{openWait.detail}</p>}
          <dl className="cf-blocked-facts">
            <div><dt>Asked</dt><dd>{formatTime(openWait.start)}</dd></div>
            <div><dt>Waited</dt><dd>{formatDuration((openWait.end ?? now) - openWait.start)}</dd></div>
            {openWait.end !== undefined && <div><dt>Answered</dt><dd>{formatTime(openWait.end)}</dd></div>}
          </dl>
          <div className="cf-lanes-actions">
            {openWait.end === undefined && onResolve && (
              <Button
                ref={approveRef}
                size="sm"
                variant="primary"
                onClick={() => {
                  onResolve(openWait);
                  setOpenId(null);
                  waitRefs.current[openWait.id]?.focus();
                }}
              >
                Approve
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setOpenId(null);
                waitRefs.current[openWait.id]?.focus();
              }}
            >
              Close
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export type PhaseKind = "trigger" | "lookup" | "agent" | "approval" | "action" | "wait" | "record";

export interface WorkflowPhase {
  id: string;
  kind: PhaseKind;
  label?: string;
  start: number;
  end?: number;
  waiting?: boolean;
  failed?: boolean;
}

export interface WorkflowRun {
  id: string;
  label: string;
  subject?: string;
  status?: "running" | "waiting" | "done" | "failed" | "scheduled";
  until?: number;
  phases: WorkflowPhase[];
}

export interface WorkflowRunTimelineProps {
  runs: WorkflowRun[];
  title?: string;
  from: number | Date;
  to: number | Date;
  now?: number;
  labels?: Partial<Record<PhaseKind, string>>;
  onShift?: (dir: -1 | 1) => void;
  onOpen?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const DEFAULT_PHASE_LABELS: Record<PhaseKind, string> = {
  trigger: "Trigger",
  lookup: "Lookup",
  agent: "Agent",
  approval: "Approval",
  action: "Action",
  wait: "Wait",
  record: "Record",
};

/** Automation workflow runs on a time axis with colored phase segments and live/waiting indicators. */
export function WorkflowRunTimeline({
  runs,
  title = "Runs",
  from: fromProp,
  to: toProp,
  now: fixedNow,
  labels,
  onShift,
  onOpen,
  headingLevel = 3,
  className,
}: WorkflowRunTimelineProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const live = useNow(fixedNow === undefined);
  const now = fixedNow ?? live ?? Date.now();
  const fromMs = toMs(fromProp) ?? now - 3_600_000;
  const toMsVal = toMs(toProp) ?? now + 600_000;
  const spanMs = Math.max(1, toMsVal - fromMs);

  const [hoveredRunId, setHoveredRunId] = useState<string | null>(null);
  const phaseLabels = { ...DEFAULT_PHASE_LABELS, ...labels };

  const visibleRuns = useMemo(() => {
    return runs.filter((r) => {
      if (r.phases.length === 0) return true;
      const minP = Math.min(...r.phases.map((p) => p.start));
      const maxP = Math.max(r.until ?? 0, ...r.phases.map((p) => p.end ?? now));
      return maxP >= fromMs && minP <= toMsVal;
    });
  }, [runs, fromMs, toMsVal, now]);

  const waitingCount = visibleRuns.filter((r) => r.status === "waiting" || r.phases.some((p) => p.waiting)).length;
  const failedCount = visibleRuns.filter((r) => r.status === "failed" || r.phases.some((p) => p.failed)).length;
  const scheduledCount = visibleRuns.filter((r) => r.status === "scheduled").length;
  const activeRun = visibleRuns.find((r) => r.id === hoveredRunId) ?? null;

  return (
    <section className={cx("cf-card cf-wrt", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted" role="status">
            {visibleRuns.length} runs
            {waitingCount > 0 ? ` · ${waitingCount} needs you` : ""}
            {failedCount > 0 ? ` · ${failedCount} failed` : ""}
            {scheduledCount > 0 ? ` · ${scheduledCount} scheduled` : ""}
          </span>
        </div>
        {onShift && (
          <div className="cf-int-head">
            <Button size="sm" variant="ghost" aria-label="Earlier range" onClick={() => onShift(-1)}>Earlier</Button>
            <Button size="sm" variant="ghost" aria-label="Later range" onClick={() => onShift(1)}>Later</Button>
          </div>
        )}
      </header>

      <div className="cf-wrt-legend" aria-label="Phase types">
        {(Object.keys(DEFAULT_PHASE_LABELS) as PhaseKind[]).map((k) => (
          <span key={k} className="cf-wrt-legend-item" data-kind={k}>
            <span className="cf-dot" aria-hidden="true" />
            <span>{phaseLabels[k]}</span>
          </span>
        ))}
      </div>

      {visibleRuns.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No runs in range" /></div>
      ) : (
        <div className="cf-wrt-scroll">
          <div className="cf-wrt-canvas">
            <div className="cf-wrt-axis" aria-hidden="true">
              <span>{defaultFormat24h(fromMs)}</span>
              <span>{defaultFormat24h(fromMs + spanMs / 2)}</span>
              <span>{defaultFormat24h(toMsVal)}</span>
            </div>
            <ul className="cf-wrt-list" aria-labelledby={titleId}>
              {visibleRuns.map((run) => {
                const startP = run.phases.length ? Math.min(...run.phases.map((p) => p.start)) : fromMs;
                const endP = Math.max(run.until ?? 0, ...run.phases.map((p) => p.end ?? now));
                const isWaiting = run.status === "waiting" || run.phases.some((p) => p.waiting);
                const isFailed = run.status === "failed" || run.phases.some((p) => p.failed);
                const statusWord = isWaiting ? "Needs you" : isFailed ? "Failed" : run.status === "scheduled" ? "Scheduled" : run.status === "running" ? "Running" : "Done";
                const cardId = `${titleId}-tip-${run.id}`;
                return (
                  <li key={run.id} className="cf-wrt-row" data-dim={hoveredRunId && hoveredRunId !== run.id ? "true" : undefined}>
                    <button
                      type="button"
                      className="cf-wrt-run-btn"
                      aria-describedby={hoveredRunId === run.id ? cardId : undefined}
                      aria-label={`${run.label}${run.subject ? `, ${run.subject}` : ""} – ${statusWord}, ${defaultFormat24h(startP)} to ${endP >= now ? "now" : defaultFormat24h(endP)}`}
                      onMouseEnter={() => setHoveredRunId(run.id)}
                      onMouseLeave={() => setHoveredRunId((cur) => (cur === run.id ? null : cur))}
                      onFocus={() => setHoveredRunId(run.id)}
                      onBlur={() => setHoveredRunId((cur) => (cur === run.id ? null : cur))}
                      onClick={() => onOpen?.(run.id)}
                    >
                      <span className="cf-wrt-label">
                        <strong>{run.label}</strong>
                        {run.subject && <span className="cf-muted">{run.subject}</span>}
                        {(isWaiting || isFailed) && (
                          <Badge tone={isFailed ? "danger" : "warning"}>{statusWord}</Badge>
                        )}
                      </span>
                      <span className="cf-wrt-track">
                        {run.phases.map((ph) => {
                          const pStop = ph.end ?? now;
                          const left = Math.max(0, Math.min(100, ((ph.start - fromMs) / spanMs) * 100));
                          const width = Math.max(1.8, Math.min(100 - left, ((pStop - ph.start) / spanMs) * 100));
                          return (
                            <span
                              key={ph.id}
                              className="cf-wrt-phase"
                              data-kind={ph.kind}
                              data-waiting={ph.waiting || undefined}
                              data-failed={ph.failed || undefined}
                              data-live={ph.end === undefined || undefined}
                              style={{ left: `${left}%`, width: `${width}%` }}
                              title={ph.label ?? phaseLabels[ph.kind]}
                            >
                              {width > 8 && <span>{ph.label ?? phaseLabels[ph.kind]}</span>}
                            </span>
                          );
                        })}
                        {now >= fromMs && now <= toMsVal && (
                          <span className="cf-wrt-now" style={{ left: `${((now - fromMs) / spanMs) * 100}%` }} aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {activeRun && (
        <div id={`${titleId}-tip-${activeRun.id}`} role="tooltip" className="cf-wrt-tip">
          <strong>{activeRun.label}{activeRun.subject ? ` · ${activeRun.subject}` : ""}</strong>
          <ul>
            {activeRun.phases.map((ph) => (
              <li key={ph.id}>
                <span>{ph.label ?? phaseLabels[ph.kind]}</span>
                <span className="cf-time">{formatDuration(Math.max(0, (ph.end ?? now) - ph.start))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
