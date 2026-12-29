"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, CloseIcon, MinusIcon } from "../lib/icons.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface HandoffItem {
  id: string;
  label: string;
  /** It did not reach the next agent. */
  lost?: boolean;
  /** Why it was lost, for example "Too long for the context". */
  reason?: string;
}

export interface Handoff {
  id: string;
  /** Names of the agents. */
  from: string;
  to: string;
  /** What the next agent was asked to do. */
  task?: string;
  items: HandoffItem[];
}

export interface HandoffTrailProps {
  title?: string;
  /** In the order they happened. */
  handoffs: Handoff[];
  /** Shows a button to send a lost item after all. If the promise rejects, an error is shown. */
  onResend?: (item: HandoffItem, handoff: Handoff) => void | Promise<unknown>;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Work passed from agent to agent, with what reached the next one and what was lost. */
export function HandoffTrail({ title = "Handoffs", handoffs, onResend, headingLevel = 3, className }: HandoffTrailProps) {
  const [busy, setBusy] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const lost = handoffs.reduce((sum, handoff) => sum + handoff.items.filter((item) => item.lost).length, 0);

  const resend = async (item: HandoffItem, handoff: Handoff) => {
    const key = `${handoff.id}/${item.id}`;
    // The button goes away once the item has arrived.
    root.current?.focus();
    setBusy((list) => [...list, key]);
    setFailed((list) => list.filter((other) => other !== key));
    try {
      await onResend?.(item, handoff);
    } catch {
      setFailed((list) => [...list, key]);
    }
    setBusy((list) => list.filter((other) => other !== key));
  };

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-handoff", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span role="status">{handoffs.length > 0 && <Badge tone={lost > 0 ? "warning" : "success"}>{lost > 0 ? `${lost} lost` : "Nothing lost"}</Badge>}</span>
      </header>
      {handoffs.length === 0 ? <div className="cf-card-body"><EmptyState title="No handoffs yet" /></div> : (
        <ol className="cf-handoff-trail" aria-labelledby={`${id}-title`}>
          {handoffs.map((handoff) => (
            <li key={handoff.id}>
              <Avatar name={handoff.to} kind="agent" size={24} decorative />
              <div>
                <p className="cf-handoff-route">{handoff.from} <span aria-hidden="true">→</span><span className="cf-sr-only">to</span> {handoff.to}</p>
                <p className="cf-muted">{handoff.task && `${handoff.task} · `}{handoff.items.filter((item) => !item.lost).length} of {handoff.items.length} passed on</p>
                <ul aria-label={`Passed from ${handoff.from} to ${handoff.to}`}>
                  {handoff.items.map((item) => {
                    const key = `${handoff.id}/${item.id}`;
                    return (
                      <li key={item.id} data-lost={item.lost || undefined}>
                        {item.lost ? <MinusIcon /> : <CheckIcon />}
                        <span className="cf-fold-text">
                          <span id={`${id}-${key}`}>{item.label}{item.lost && <span className="cf-sr-only">, lost</span>}</span>
                          {item.lost && item.reason && <span className="cf-muted">{item.reason}</span>}
                          {failed.includes(key) && <span className="cf-error-text" role="alert">That did not work. Try again.</span>}
                        </span>
                        {item.lost && onResend && <Button size="sm" loading={busy.includes(key)} aria-describedby={`${id}-${key}`} onClick={() => void resend(item, handoff)}>Send again</Button>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared helpers for handoff.tsx                                      */
/* ------------------------------------------------------------------ */

const HANDOFF_PALETTE = [
  "var(--cf-accent, #2563eb)",
  "var(--cf-purple, #7c3aed)",
  "var(--cf-orange, #ea580c)",
  "var(--cf-success, #16a34a)",
  "var(--cf-teal, #0d9488)",
  "var(--cf-pink, #db2777)",
];

function HandoffPixelMark({ seed, color, active = false, size = 18 }: { seed: string; color?: string; active?: boolean; size?: number }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      if (((hash >> (row * 2 + col)) & 1) === 1) {
        cells.push(row * 4 + col, row * 4 + (3 - col));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span
      className={cx("cf-pixel-mark", active && "cf-pixel-twinkle")}
      style={{ "--cf-mark-color": color ?? "var(--cf-accent)", width: size, height: size } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width={size} height={size}>
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.92" height="0.92" rx="0.15" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 1. HandoffRelay                                                     */
/* ------------------------------------------------------------------ */

export interface RelayAgent {
  id: string;
  name: string;
  role?: string;
  model?: string;
  doing?: string;
  color?: string;
}

export interface RelayEvent {
  at: number;
  agent: string;
  text: string;
  to?: string;
  end?: "approved" | "failed";
  note?: string;
  logo?: ReactNode;
  logoFill?: boolean;
  cost?: number;
}

export interface HandoffRelayProps {
  agents: RelayAgent[];
  events: RelayEvent[];
  formatCost?: (amount: number) => string;
  task?: string;
  time?: number;
  autoPlay?: boolean;
  speed?: number;
  onHandoff?: (from: string, to: string) => void;
  onFinish?: () => void;
  title?: string;
  className?: string;
}

function defaultFormatUsd(amount: number) {
  return `$${amount.toFixed(2)}`;
}

/** Live baton-relay playback showing an agent team handing off work step-by-step with a running log. */
export function HandoffRelay({
  agents,
  events,
  formatCost = defaultFormatUsd,
  task,
  time: controlledTime,
  autoPlay = true,
  speed = 1,
  onHandoff,
  onFinish,
  title = "Handoff Relay",
  className,
}: HandoffRelayProps) {
  const titleId = useId();
  const maxAt = events.reduce((m, e) => Math.max(m, e.at), 0);
  const [internalTime, setInternalTime] = useState(() => (controlledTime !== undefined ? controlledTime : autoPlay ? 0 : maxAt));
  const [playing, setPlaying] = useState(autoPlay && controlledTime === undefined);
  const [openAgentId, setOpenAgentId] = useState<string | null>(null);
  const agentRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifiedHandoffs = useRef<Set<number>>(new Set());
  const finishedRef = useRef(false);

  const currentTime = controlledTime !== undefined ? controlledTime : internalTime;
  const visibleEvents = events.filter((e) => e.at <= currentTime);
  const latestEvent = visibleEvents.at(-1);
  const finished = maxAt > 0 ? currentTime >= maxAt && Boolean(events.find((e) => e.at <= currentTime && e.end)) : false;

  useEffect(() => {
    if (controlledTime !== undefined || !playing) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setInternalTime(maxAt);
      setPlaying(false);
      return;
    }
    const tick = window.setInterval(() => {
      setInternalTime((t) => {
        const next = Math.min(maxAt, t + 250 * Math.max(0.1, speed));
        if (next >= maxAt) {
          setPlaying(false);
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(tick);
  }, [controlledTime, playing, maxAt, speed]);

  useEffect(() => {
    if (controlledTime !== undefined) return;
    visibleEvents.forEach((ev, idx) => {
      if (ev.to && !notifiedHandoffs.current.has(idx)) {
        notifiedHandoffs.current.add(idx);
        onHandoff?.(ev.agent, ev.to);
      }
    });
    if (finished && !finishedRef.current) {
      finishedRef.current = true;
      onFinish?.();
    }
  }, [currentTime, controlledTime, finished, visibleEvents.length]);

  useEffect(() => {
    if (openAgentId) {
      closeBtnRef.current?.focus();
    }
  }, [openAgentId]);

  const holderId = latestEvent?.to ?? latestEvent?.agent ?? agents[0]?.id;
  const holderAgent = agents.find((a) => a.id === holderId) ?? agents[0];
  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const totalCost = visibleEvents.reduce((s, e) => s + (e.cost ?? 0), 0);
  const endEvent = visibleEvents.find((e) => Boolean(e.end));

  const passedAgents = new Set<string>();
  for (const ev of visibleEvents) {
    passedAgents.add(ev.agent);
    if (ev.to) passedAgents.add(ev.to);
  }

  const openAgent = agents.find((a) => a.id === openAgentId) ?? null;

  const onAgentKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      agentRefs.current[agents[Math.min(agents.length - 1, idx + 1)]?.id ?? ""]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      agentRefs.current[agents[Math.max(0, idx - 1)]?.id ?? ""]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      agentRefs.current[agents[0]?.id ?? ""]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      agentRefs.current[agents.at(-1)?.id ?? ""]?.focus();
    }
  };

  const restart = () => {
    notifiedHandoffs.current.clear();
    finishedRef.current = false;
    setInternalTime(0);
    setPlaying(true);
  };

  const announcement = endEvent
    ? `${endEvent.end === "approved" ? "Approved" : "Failed"}: ${endEvent.text}`
    : holderAgent
      ? `Baton with ${holderAgent.name}${holderAgent.doing ? `: ${holderAgent.doing}` : ""}`
      : "";

  return (
    <section
      className={cx("cf-card cf-hrelay", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && openAgentId) {
          e.preventDefault();
          const prev = openAgentId;
          setOpenAgentId(null);
          agentRefs.current[prev]?.focus();
        }
      }}
    >
      <header className="cf-card-head">
        <div>
          <h3 id={titleId} className="cf-card-title">{title}</h3>
          {task && <span className="cf-hrelay-task cf-muted">{task}</span>}
        </div>
        <div className="cf-int-head">
          <span className="cf-time">{formatDuration(currentTime)}</span>
          {totalCost > 0 && <Badge tone="neutral">{formatCost(totalCost)}</Badge>}
          {controlledTime === undefined && (
            <>
              <Button size="sm" variant="ghost" onClick={restart}>Restart</Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (currentTime >= maxAt) {
                    restart();
                  } else {
                    setPlaying(!playing);
                  }
                }}
              >
                {currentTime >= maxAt ? "Replay" : playing ? "Pause" : "Resume"}
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="cf-sr" role="status" aria-live="polite">{announcement}</div>

      <div className="cf-hrelay-lane">
        {agents.map((ag, idx) => {
          const color = ag.color ?? HANDOFF_PALETTE[idx % HANDOFF_PALETTE.length];
          const isHolding = holderId === ag.id;
          const isPassed = passedAgents.has(ag.id);
          const stateWord = isHolding ? "holding baton" : isPassed ? "completed" : "waiting";
          const agEvents = visibleEvents.filter((e) => e.agent === ag.id);
          const lastEv = agEvents.at(-1);
          return (
            <div key={ag.id} className="cf-hrelay-slot">
              <button
                ref={(el) => { agentRefs.current[ag.id] = el; }}
                type="button"
                className="cf-hrelay-agent"
                data-holding={isHolding || undefined}
                data-passed={isPassed || undefined}
                style={{ "--cf-relay-color": color } as CSSProperties}
                aria-expanded={openAgentId === ag.id}
                aria-label={`${ag.name}${ag.role ? `, ${ag.role}` : ""}, ${stateWord}`}
                onClick={() => setOpenAgentId(openAgentId === ag.id ? null : ag.id)}
                onKeyDown={(e) => onAgentKeyDown(e, idx)}
              >
                <div className="cf-int-head">
                  <HandoffPixelMark seed={ag.id} color={color} active={isHolding && !endEvent} />
                  {lastEv?.logo && (
                    <span className="cf-hrelay-tool-tile" data-fill={lastEv.logoFill || undefined}>
                      {lastEv.logo}
                    </span>
                  )}
                </div>
                <strong className="cf-hrelay-name">{ag.name}</strong>
                {ag.role && <span className="cf-time">{ag.role}</span>}
              </button>
              {idx < agents.length - 1 && (
                <span className="cf-hrelay-link" data-active={isPassed || undefined} aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      {openAgent && (
        <div className="cf-hrelay-dialog" role="dialog" aria-label={openAgent.name}>
          <header className="cf-card-head">
            <div>
              <strong>{openAgent.name}</strong>
              {openAgent.model && <Badge tone="neutral">{openAgent.model}</Badge>}
            </div>
            <div className="cf-row-actions">
              {controlledTime === undefined && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const first = events.find((e) => e.to === openAgent.id || e.agent === openAgent.id);
                    if (first) {
                      setInternalTime(first.at);
                      setPlaying(false);
                    }
                  }}
                >
                  Jump to
                </Button>
              )}
              <Button
                ref={closeBtnRef}
                size="sm"
                variant="ghost"
                aria-label="Close"
                onClick={() => {
                  const prev = openAgent.id;
                  setOpenAgentId(null);
                  agentRefs.current[prev]?.focus();
                }}
              >
                <CloseIcon />
              </Button>
            </div>
          </header>
          {openAgent.role && <p className="cf-muted">{openAgent.role}</p>}
          <ul className="cf-rows">
            {events
              .filter((e) => e.agent === openAgent.id || e.to === openAgent.id)
              .map((e, i) => (
                <li key={i} className="cf-change-row">
                  <span className="cf-time">{formatDuration(e.at)}</span>
                  <span>{e.text}</span>
                </li>
              ))}
          </ul>
        </div>
      )}

      <ol className="cf-hrelay-log" tabIndex={0} aria-label="Relay log">
        {visibleEvents.map((ev, idx) => {
          const fromName = agentMap.get(ev.agent)?.name ?? ev.agent;
          const toName = ev.to ? agentMap.get(ev.to)?.name ?? ev.to : undefined;
          return (
            <li key={idx} className="cf-hrelay-log-row" data-end={ev.end}>
              <span className="cf-time">{formatDuration(ev.at)}</span>
              <span className="cf-hrelay-who">
                <strong>{fromName}</strong>
                {toName && (
                  <>
                    <span aria-hidden="true"> → </span>
                    <span className="cf-sr"> to </span>
                    <strong>{toName}</strong>
                  </>
                )}
              </span>
              <span className="cf-hrelay-msg">{ev.text}</span>
              {ev.note && <span className="cf-muted">{ev.note}</span>}
              {ev.end && <Badge tone={ev.end === "approved" ? "success" : "danger"}>{ev.end}</Badge>}
            </li>
          );
        })}
      </ol>

      <footer className="cf-hrelay-foot">
        {endEvent ? (
          <Badge tone={endEvent.end === "approved" ? "success" : "danger"}>{endEvent.text}</Badge>
        ) : holderAgent ? (
          <span className="cf-muted">
            {holderAgent.name}: {holderAgent.doing ?? latestEvent?.text ?? "Waiting"}
          </span>
        ) : null}
      </footer>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. ContextRelay                                                     */
/* ------------------------------------------------------------------ */

export interface RelayInstance {
  id: string;
  name: string;
  model?: string;
  modelLogo?: ReactNode;
  status?: "working" | "handing-off" | "retired" | "idle" | "done";
  activity?: string;
  used: number;
  limit: number;
  color?: string;
}

export interface RelayTask {
  id: string;
  title: string;
  source?: string;
  kind?: "web" | "file" | "reviews" | "table";
  icon?: ReactNode;
  tokens?: number;
  tags?: Array<string | { label: string; color?: string }>;
  owner: string;
  status: string;
}

export interface RelayHandoff {
  from: string;
  to: string;
  summary: string;
  tokens?: number;
}

export interface ContextRelayProps {
  instances: RelayInstance[];
  tasks: RelayTask[];
  handoffs?: RelayHandoff[];
  slots?: number;
  warnAt?: number;
  title?: string;
  className?: string;
}

function formatShortContext(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

/** Multi-instance context window relay handing remaining tasks to fresh instances before overflow. */
export function ContextRelay({
  instances,
  tasks,
  handoffs = [],
  slots,
  warnAt = 0.8,
  title = "Context relay",
  className,
}: ContextRelayProps) {
  const totalSlots = Math.max(instances.length, slots ?? instances.length);
  const activeHandoff = handoffs.at(-1);
  const instanceMap = new Map(instances.map((i) => [i.id, i]));

  const kindGlyph: Record<NonNullable<RelayTask["kind"]>, string> = {
    web: "🌐",
    file: "📄",
    reviews: "💬",
    table: "▦",
  };

  return (
    <section className={cx("cf-card cf-crelay", className)} aria-label={title}>
      <div className="cf-sr" role="status" aria-live="polite">
        {activeHandoff
          ? `${instanceMap.get(activeHandoff.from)?.name ?? activeHandoff.from} handed off to ${instanceMap.get(activeHandoff.to)?.name ?? activeHandoff.to}: ${activeHandoff.summary}`
          : `${instances.length} instances`}
      </div>

      <div className="cf-crelay-lanes">
        {Array.from({ length: totalSlots }).map((_, idx) => {
          const inst = instances[idx];
          if (!inst) {
            return (
              <div key={`slot-${idx}`} className="cf-crelay-lane cf-crelay-empty" aria-hidden="true">
                <div className="cf-crelay-card">
                  <span className="cf-muted">Next instance slot</span>
                </div>
              </div>
            );
          }

          const ratio = inst.limit > 0 ? Math.min(1, Math.max(0, inst.used / inst.limit)) : 0;
          const pct = Math.round(ratio * 100);
          const tone: Tone = ratio >= 0.95 ? "danger" : ratio >= warnAt ? "warning" : "accent";
          const color = inst.color ?? HANDOFF_PALETTE[idx % HANDOFF_PALETTE.length];
          const laneTasks = tasks.filter((t) => t.owner === inst.id);
          const incomingHandoff = handoffs.find((h) => h.to === inst.id);
          const statusWord = inst.status === "handing-off" ? "Handing off" : inst.status ?? "idle";

          return (
            <div
              key={inst.id}
              className="cf-crelay-lane"
              data-status={inst.status ?? "idle"}
              style={{ "--cf-relay-color": color } as CSSProperties}
            >
              <div
                className="cf-crelay-card"
                aria-label={`${inst.name}${inst.model ? `, ${inst.model}` : ""}: ${statusWord}, context ${formatShortContext(inst.used)} of ${formatShortContext(inst.limit)}`}
              >
                <div className="cf-int-head">
                  <HandoffPixelMark seed={inst.id} color={color} active={inst.status === "working"} />
                  <div className="cf-fold-text">
                    <strong>{inst.name}</strong>
                    {inst.model && (
                      <span className="cf-int-head cf-time">
                        {inst.modelLogo}
                        <span>{inst.model}</span>
                      </span>
                    )}
                  </div>
                  <Badge tone={inst.status === "retired" ? "neutral" : inst.status === "handing-off" ? "warning" : inst.status === "working" ? "accent" : "success"}>
                    {statusWord}
                  </Badge>
                </div>

                {inst.activity && <div className="cf-muted">{inst.activity}</div>}

                <div className="cf-crelay-ctx">
                  <div className="cf-int-head">
                    <span className="cf-time">{formatShortContext(inst.used)} / {formatShortContext(inst.limit)}</span>
                    <span className="cf-time" style={{ marginLeft: "auto" }}>{pct}%</span>
                  </div>
                  <div className="cf-crelay-bar" aria-hidden="true">
                    <span className="cf-crelay-warn" style={{ left: `${Math.round(warnAt * 100)}%` }} />
                    <span className="cf-crelay-fill" data-tone={tone} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>

              <ul className="cf-crelay-queue" aria-label={inst.name}>
                {incomingHandoff && (
                  <li className="cf-crelay-note">
                    <Badge tone="accent">Handoff</Badge>
                    <span>{incomingHandoff.summary}</span>
                    {incomingHandoff.tokens !== undefined && (
                      <span className="cf-time">{formatShortContext(incomingHandoff.tokens)}</span>
                    )}
                  </li>
                )}
                {laneTasks.map((t) => (
                  <li key={t.id} className="cf-crelay-task">
                    <div className="cf-int-head">
                      {t.icon ?? (t.kind ? <span aria-hidden="true">{kindGlyph[t.kind]}</span> : null)}
                      <strong className="cf-crelay-task-title">{t.title}</strong>
                    </div>
                    <div className="cf-int-head">
                      {t.source && <span className="cf-time">{t.source}</span>}
                      {t.tokens !== undefined && <span className="cf-time">{formatShortContext(t.tokens)} tok</span>}
                      <span className="cf-time" style={{ marginLeft: "auto" }}>{t.status}</span>
                    </div>
                    {t.tags && t.tags.length > 0 && (
                      <div className="cf-crelay-tags">
                        {t.tags.slice(0, 2).map((tag, i) => {
                          const label = typeof tag === "string" ? tag : tag.label;
                          const tagColor = typeof tag === "string" ? undefined : tag.color;
                          return (
                            <span
                              key={i}
                              className="cf-crelay-tag"
                              style={tagColor ? { "--cf-tag-color": tagColor } as CSSProperties : undefined}
                            >
                              {label}
                            </span>
                          );
                        })}
                      </div>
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

