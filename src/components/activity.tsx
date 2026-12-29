"use client";
import { Fragment, useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import { layoutLanes, type LaneRow } from "../lib/lanes.js";
import { statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge, type ApprovalDecision } from "./agents.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface ActivityEvent {
  id: string;
  /** Who did it. Written before the text. */
  actor: string;
  actorKind?: "agent" | "person";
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
  /** Oldest first. */
  events: ActivityEvent[];
  /** Shows the approve and deny buttons. Set the event's `decision` in response. */
  onDecide?: (event: ActivityEvent, decision: ApprovalDecision) => void;
  /** Scrolls inside this height and follows new events, unless the reader has scrolled up. */
  maxHeight?: number | string;
  formatTime?: (at: number) => string;
  emptyLabel?: string;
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
  title = "Activity", events, onDecide, maxHeight, formatTime = clock, emptyLabel = "No activity yet",
  approveLabel = "Approve", denyLabel = "Deny", headingLevel = 3, className,
}: ActivityLogProps) {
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

  useEffect(() => {
    const node = viewport.current;
    if (scrolls && node && following.current) node.scrollTop = node.scrollHeight;
  }, [events, scrolls]);

  return (
    <section className={cx("cf-card cf-log", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span role="status" className="cf-muted">
          {waiting > 0 ? `${waiting} waiting for you` : running ? "Working" : `${events.length} ${events.length === 1 ? "event" : "events"}`}
        </span>
      </header>
      {events.length === 0 ? (
        <div className="cf-card-body"><EmptyState title={emptyLabel} /></div>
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
                  <li className="cf-log-event" data-tone={status === "done" ? "neutral" : statusTone[status]} data-status={status} tabIndex={-1}>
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
                        <div className="cf-log-actions">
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
