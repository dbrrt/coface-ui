"use client";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, ChevronRightIcon, CloseIcon } from "../lib/icons.js";
import { layoutLanes, type LaneRow } from "../lib/lanes.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge, type ApprovalDecision } from "./agents.js";
import { Avatar, Badge, EmptyState, Spinner } from "./status.js";

export interface ActivityEvent {
  id: string;
  /** Who did it. Written before the text. */
  actor: string;
  actorKind?: "agent" | "person";
  /** Optional category / type for filtering. */
  type?: string;
  /** What happened, continuing from the actor: "matched 318 invoices in". */
  text: string;
  /** The file, tool or record involved. */
  target?: { label: string; href?: string };
  /** A message, reason or result shown under the sentence. */
  detail?: ReactNode;
  /** Epoch milliseconds. */
  at?: number;
  /** Defaults to "done", or "waiting" for an unanswered request. */
  status?: RunStatus;
  /** Asks for a decision. Null while unanswered. */
  decision?: ApprovalDecision | null;
  /** Work done beside the main run, on a lane of its own. Leave out for the main run. */
  branch?: string;
  /** Branches that return to the main run here. Only for events on the main run. */
  joins?: string[];
  /** A heading is shown where this changes. */
  section?: string;
}

export interface ActivityLogProps {
  title?: string;
  /** Optional task subtitle shown under the title. */
  task?: ReactNode;
  /** Oldest first. */
  events?: ActivityEvent[];
  /** Alias for `events`. */
  entries?: ActivityEvent[];
  /** Shows the approve and deny buttons. Set the event's `decision` in response. */
  onDecide?: (event: ActivityEvent, decision: ApprovalDecision) => void;
  onSelectEvent?: (event: ActivityEvent) => void;
  searchable?: boolean;
  filterTypes?: string[];
  live?: boolean;
  /** Scrolls inside this height and follows new events, unless the reader has scrolled up. */
  maxHeight?: number | string;
  formatTime?: (at: number) => string;
  emptyLabel?: string;
  /** Alias for `emptyLabel`. */
  empty?: string;
  approveLabel?: string;
  denyLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const LANE = 14;
const DOT = 18;
const laneX = (lane: number) => lane * LANE + LANE / 2;
const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function Rail({ row, width }: { row: LaneRow; width: number }) {
  const curve = (from: number, to: number) =>
    `M${laneX(from)} 0C${laneX(from)} ${DOT * 0.7} ${laneX(to)} ${DOT * 0.3} ${laneX(to)} ${DOT}`;
  return (
    <span className="cf-log-rail" style={{ width }} aria-hidden="true">
      {row.above.map((lane) => <span key={`a${lane}`} className="cf-log-line" style={{ left: laneX(lane), top: 0, height: DOT }} />)}
      {row.below.map((lane) => <span key={`b${lane}`} className="cf-log-line" style={{ left: laneX(lane), top: DOT, bottom: 0 }} />)}
      <svg width={width} height={DOT} fill="none">
        {row.fork !== undefined && <path d={curve(0, row.fork)} />}
        {row.joins.map((lane) => <path key={lane} d={curve(lane, 0)} />)}
      </svg>
      <span className="cf-log-dot" style={{ left: laneX(row.lane), top: DOT }} />
    </span>
  );
}

/** What an agent did, as sentences in order. Work handed to other agents runs on lanes beside the main run. */
export function ActivityLog({
  title = "Activity", task, events: eventsProp, entries, onDecide, onSelectEvent,
  searchable = false, filterTypes = [], live = false,
  maxHeight, formatTime = clock, emptyLabel = "No activity yet", empty,
  approveLabel = "Approve", denyLabel = "Deny", headingLevel = 3, className,
}: ActivityLogProps) {
  const allEvents = eventsProp ?? entries ?? [];
  const [query, setQuery] = useState("");
  const [activeType, setActiveType] = useState("all");
  const events = useMemo(() => {
    return allEvents.filter((ev) => {
      if (activeType !== "all" && ev.type !== activeType && (ev.status ?? "done") !== activeType) return false;
      if (searchable && query.trim()) {
        const q = query.trim().toLowerCase();
        return ev.actor.toLowerCase().includes(q) || ev.text.toLowerCase().includes(q) || Boolean(ev.target?.label.toLowerCase().includes(q));
      }
      return true;
    });
  }, [allEvents, activeType, searchable, query]);

  const { rows, laneCount } = useMemo(() => layoutLanes(events), [events]);
  const viewport = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const SectionHeading = `h${headingLevel + 1}` as "h3" | "h4" | "h5";
  const railWidth = laneCount * LANE;
  const scrolls = maxHeight !== undefined;
  const statusOf = (event: ActivityEvent): RunStatus => event.status ?? (event.decision === null ? "waiting" : "done");
  const waiting = events.filter((event) => event.decision === null).length;
  const running = events.some((event) => statusOf(event) === "running");
  const resolvedEmpty = empty ?? emptyLabel;

  useEffect(() => {
    const node = viewport.current;
    if (scrolls && node && following.current) node.scrollTop = node.scrollHeight;
  }, [events, scrolls]);

  return (
    <section className={cx("cf-card cf-log", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <div>
          <div className="cf-int-head">
            <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
            {live && <Badge tone="accent" dot="live">Live</Badge>}
          </div>
          {task && <p className="cf-muted" style={{ margin: 0 }}>{task}</p>}
        </div>
        <div className="cf-fold-actions">
          {searchable && (
            <div className="cf-input cf-table-search">
              <input
                type="search"
                aria-label={`Search ${title}`}
                placeholder="Filter activity…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          <span role="status" className="cf-muted">
            {waiting > 0 ? `${waiting} waiting for you` : running ? "Working" : `${events.length} ${events.length === 1 ? "event" : "events"}`}
          </span>
        </div>
      </header>
      {filterTypes.length > 0 && (
        <div className="cf-card-head" role="group" aria-label="Filter activity by type">
          <Button size="sm" variant={activeType === "all" ? "primary" : "ghost"} onClick={() => setActiveType("all")}>All</Button>
          {filterTypes.map((ft) => (
            <Button key={ft} size="sm" variant={activeType === ft ? "primary" : "ghost"} onClick={() => setActiveType(ft)}>{ft}</Button>
          ))}
        </div>
      )}
      {events.length === 0 ? (
        <div className="cf-card-body"><EmptyState title={resolvedEmpty} /></div>
      ) : (
        <div
          ref={viewport} className="cf-log-viewport" style={{ maxHeight }}
          {...(scrolls && { tabIndex: 0, role: "region", "aria-label": `${title} events` })}
          onScroll={({ currentTarget: node }) => {
            following.current = node.scrollHeight - node.scrollTop - node.clientHeight < 24;
          }}
        >
          <ol className="cf-log-events" style={{ "--cf-log-rail": `${railWidth}px` } as CSSProperties}>
            {events.map((event, index) => {
              const row = rows[index]!;
              const status = statusOf(event);
              const textId = `${id}-${index}`;
              const passing = [...new Set([...row.above, ...row.joins, ...(row.fork === undefined ? [] : [0])])];
              const decide = (decision: ApprovalDecision, target: HTMLElement) => {
                // The buttons are about to go away, so keep focus on the event.
                target.closest("li")?.focus();
                onDecide?.(event, decision);
              };
              return (
                <Fragment key={event.id}>
                  {event.section && event.section !== events[index - 1]?.section && (
                    <li className="cf-log-section">
                      <span className="cf-log-rail" style={{ width: railWidth }} aria-hidden="true">
                        {passing.map((lane) => <span key={lane} className="cf-log-line" style={{ left: laneX(lane), top: 0, bottom: 0 }} />)}
                      </span>
                      <SectionHeading>{event.section}</SectionHeading>
                    </li>
                  )}
                  <li
                    className="cf-log-event"
                    data-tone={status === "done" ? "neutral" : statusTone[status]}
                    data-status={status}
                    data-clickable={Boolean(onSelectEvent) || undefined}
                    tabIndex={-1}
                    onClick={onSelectEvent ? () => onSelectEvent(event) : undefined}
                  >
                    <Rail row={row} width={railWidth} />
                    <div className="cf-log-body">
                      <p id={textId} className="cf-log-text">
                        <Avatar name={event.actor} kind={event.actorKind ?? "agent"} size={18} decorative />{" "}
                        <strong>{event.actor}</strong> {event.text}
                        {event.target && (
                          <>
                            {" "}
                            {event.target.href
                              ? <a className="cf-log-target" href={event.target.href}>{event.target.label}</a>
                              : <span className="cf-log-target">{event.target.label}</span>}
                          </>
                        )}
                      </p>
                      {event.detail && <div className="cf-log-detail">{event.detail}</div>}
                      {event.decision === null && onDecide && (
                        <div className="cf-log-actions" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="primary" aria-describedby={textId} onClick={(press) => decide("approved", press.currentTarget)}>{approveLabel}</Button>
                          <Button size="sm" aria-describedby={textId} onClick={(press) => decide("denied", press.currentTarget)}>{denyLabel}</Button>
                        </div>
                      )}
                    </div>
                    <span className="cf-log-meta">
                      {event.decision ? (
                        <Badge tone={event.decision === "approved" ? "success" : "neutral"} icon={event.decision === "approved" ? <CheckIcon /> : <CloseIcon />}>
                          {event.decision === "approved" ? "Approved" : "Denied"}
                        </Badge>
                      ) : status !== "done" && <StatusBadge status={status} />}
                      {event.at !== undefined && (
                        // The server's locale and time zone can differ from the reader's.
                        <time className="cf-time" dateTime={new Date(event.at).toISOString()} suppressHydrationWarning>{formatTime(event.at)}</time>
                      )}
                    </span>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

export interface TrailStep {
  id: string;
  title: string;
  detail?: ReactNode;
  status: RunStatus;
  startedAt?: number;
  durationMs?: number;
  agent?: string;
  tokens?: number;
  cost?: string;
  children?: TrailStep[];
}

export interface AgentTrailProps {
  title?: string;
  steps: TrailStep[];
  openIds?: string[];
  defaultOpenIds?: string[];
  onOpenIdsChange?: (ids: string[]) => void;
  expandAll?: boolean;
  live?: boolean;
  onSelectStep?: (step: TrailStep) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function collectBranchIds(items: TrailStep[]): string[] {
  const out: string[] = [];
  for (const s of items) {
    if (s.children && s.children.length > 0) {
      out.push(s.id, ...collectBranchIds(s.children));
    }
  }
  return out;
}

function TrailMarker({ status }: { status: RunStatus }) {
  if (status === "running") return <Spinner size={12} />;
  if (status === "done") return <CheckIcon />;
  if (status === "failed") return <CloseIcon />;
  return <span className="cf-dot" aria-hidden="true" />;
}

function TrailNode({
  step, openSet, onToggle, onSelectStep, now,
}: {
  step: TrailStep;
  openSet: Set<string>;
  onToggle: (id: string) => void;
  onSelectStep?: (step: TrailStep) => void;
  now: number | null;
}) {
  const hasChildren = Boolean(step.children && step.children.length > 0);
  const open = openSet.has(step.id);
  const panelId = useId();
  const elapsed = step.durationMs ?? (step.status === "running" && step.startedAt !== undefined && now !== null ? Math.max(0, now - step.startedAt) : undefined);

  return (
    <li className="cf-trail-item" data-tone={statusTone[step.status]} data-status={step.status}>
      <div className="cf-trail-row">
        <span className="cf-trail-node" aria-hidden="true"><TrailMarker status={step.status} /></span>
        <div className="cf-trail-main">
          {hasChildren ? (
            <button
              type="button"
              className="cf-trail-toggle"
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              onClick={() => {
                onToggle(step.id);
                onSelectStep?.(step);
              }}
            >
              <ChevronRightIcon className="cf-disclosure" />
              <span>{step.title}</span>
              <span className="cf-sr-only">, {statusLabel[step.status]}</span>
            </button>
          ) : onSelectStep ? (
            <button type="button" className="cf-trail-toggle" onClick={() => onSelectStep(step)}>
              <span>{step.title}</span>
              <span className="cf-sr-only">, {statusLabel[step.status]}</span>
            </button>
          ) : (
            <span className="cf-trail-title">
              {step.title}
              <span className="cf-sr-only">, {statusLabel[step.status]}</span>
            </span>
          )}
          {step.detail && <div className="cf-muted">{step.detail}</div>}
        </div>
        <span className="cf-trail-meta">
          {step.agent && <Badge tone="neutral">{step.agent}</Badge>}
          {step.tokens !== undefined && <span className="cf-time">{step.tokens.toLocaleString()} tok</span>}
          {step.cost && <span className="cf-time">{step.cost}</span>}
          {elapsed !== undefined && <span className="cf-time">{formatDuration(step.status === "running" ? Math.floor(elapsed / 1000) * 1000 : elapsed)}</span>}
        </span>
      </div>
      {hasChildren && open && (
        <ol id={panelId} className="cf-trail-sub">
          {step.children!.map((child) => (
            <TrailNode key={child.id} step={child} openSet={openSet} onToggle={onToggle} onSelectStep={onSelectStep} now={now} />
          ))}
        </ol>
      )}
    </li>
  );
}

/** Vertical steps with nested live sub-agent work, elapsed durations, and collapsible branches. */
export function AgentTrail({
  title = "Run trail", steps, openIds, defaultOpenIds, onOpenIdsChange,
  expandAll = false, live = false, onSelectStep, headingLevel = 3, className,
}: AgentTrailProps) {
  const initialOpen = defaultOpenIds ?? (expandAll ? collectBranchIds(steps) : []);
  const [openList, setOpenList] = useControlled(openIds, initialOpen, onOpenIdsChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const hasLive = (items: TrailStep[]): boolean => items.some((s) => (s.status === "running" && s.startedAt !== undefined) || (s.children ? hasLive(s.children) : false));
  const now = useNow(hasLive(steps));
  const openSet = useMemo(() => new Set(openList), [openList]);
  const toggle = (id: string) => {
    const next = new Set(openSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpenList([...next]);
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {live && <Badge tone="accent" dot="live">Live</Badge>}
        </div>
        <span className="cf-muted" role="status">{steps.filter((s) => s.status === "done").length} of {steps.length} done</span>
      </header>
      <div className="cf-card-body">
        {steps.length === 0 ? <EmptyState title="No steps recorded" /> : (
          <ol className="cf-trail-list" aria-labelledby={titleId}>
            {steps.map((step) => (
              <TrailNode key={step.id} step={step} openSet={openSet} onToggle={toggle} onSelectStep={onSelectStep} now={now} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export interface StreamParticipant {
  id: string;
  name: string;
  kind: "agent" | "person";
  role?: string;
  active?: boolean;
}

export interface StreamMessage {
  id: string;
  fromId: string;
  toId?: string;
  text: string;
  at?: number;
  kind?: "message" | "handoff" | "decision";
  tags?: string[];
}

export interface CollaborationStreamProps {
  title?: string;
  participants: StreamParticipant[];
  messages: StreamMessage[];
  onSend?: (text: string, toId?: string) => void;
  formatTime?: (at: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Multi-party stream of messages and handoffs between agents and people. */
export function CollaborationStream({
  title = "Collaboration", participants, messages, onSend, formatTime = clock, headingLevel = 3, className,
}: CollaborationStreamProps) {
  const [filterId, setFilterId] = useState<string>("all");
  const [draft, setDraft] = useState("");
  const [targetId, setTargetId] = useState<string>("");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const byId = useMemo(() => new Map(participants.map((p) => [p.id, p])), [participants]);
  const visible = filterId === "all" ? messages : messages.filter((m) => m.fromId === filterId || m.toId === filterId);

  const submit = () => {
    const trimmed = draft.trim();
    if (!trimmed || !onSend) return;
    onSend(trimmed, targetId || undefined);
    setDraft("");
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-collab-filters" role="group" aria-label="Filter by participant">
          <Button size="sm" variant={filterId === "all" ? "primary" : "ghost"} onClick={() => setFilterId("all")}>All</Button>
          {participants.map((p) => (
            <Button key={p.id} size="sm" variant={filterId === p.id ? "primary" : "ghost"} onClick={() => setFilterId(p.id)}>
              {p.name}
            </Button>
          ))}
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        {visible.length === 0 ? <EmptyState title="No messages yet" /> : (
          <ol className="cf-collab-list" aria-labelledby={titleId}>
            {visible.map((m) => {
              const from = byId.get(m.fromId);
              const to = m.toId ? byId.get(m.toId) : undefined;
              return (
                <li key={m.id} className="cf-collab-msg" data-kind={m.kind ?? "message"}>
                  <Avatar name={from?.name ?? m.fromId} kind={from?.kind ?? "agent"} size={24} decorative />
                  <div className="cf-fold-text">
                    <div className="cf-collab-meta">
                      <strong>{from?.name ?? m.fromId}</strong>
                      {from?.role && <span className="cf-muted">({from.role})</span>}
                      {to && <span className="cf-muted">to {to.name}</span>}
                      {m.kind && m.kind !== "message" && <Badge tone={m.kind === "decision" ? "success" : "accent"}>{m.kind}</Badge>}
                      {m.at !== undefined && (
                        <time className="cf-time" dateTime={new Date(m.at).toISOString()} suppressHydrationWarning>{formatTime(m.at)}</time>
                      )}
                    </div>
                    <p className="cf-collab-text">{m.text}</p>
                    {m.tags && m.tags.length > 0 && (
                      <div className="cf-collab-tags">
                        {m.tags.map((t) => <Badge key={t} tone="neutral">{t}</Badge>)}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {onSend && (
        <form
          className="cf-card-foot cf-collab-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <select
            aria-label="Recipient"
            className="cf-select cf-collab-to"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
          >
            <option value="">Everyone</option>
            {participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input
            aria-label="Message"
            className="cf-input cf-collab-input"
            placeholder="Write a message or mention…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button size="sm" variant="primary" type="submit" disabled={!draft.trim()}>Send</Button>
        </form>
      )}
    </section>
  );
}
