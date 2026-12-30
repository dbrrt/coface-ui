"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";
import { layoutSwimlanes, roundedPath, routeHandoff } from "../lib/swimlanes.js";
import { Button } from "./actions.js";
import { Popover } from "./overlays.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export type HandoffTaskStatus = "queued" | "active" | "waiting" | "done" | "failed" | "skipped";

export interface HandoffLane {
  id: string;
  name: string;
  /** Default is "agent". */
  kind?: "person" | "agent" | "tool";
  /** What this participant is responsible for. */
  role?: string;
  src?: string;
  description?: string;
}

export interface HandoffTask {
  id: string;
  /** The id of the lane that does it. */
  lane: string;
  title: string;
  /** Default is "queued". */
  status?: HandoffTaskStatus;
  /** A box, an approval, or where the run starts and ends. Default is "task". */
  kind?: "task" | "gate" | "start" | "end";
  /** Ids that hand over to this one. Default is the task before it; `[]` starts a new branch. */
  after?: string[];
  description?: string;
  /** Short facts for the card, such as a duration or a cost. */
  facts?: string[];
}

export interface HandoffSwimlanesProps {
  /** One row per participant, top to bottom. */
  lanes: HandoffLane[];
  tasks: HandoffTask[];
  title?: string;
  /** A task's card opened, or null when it closed. */
  onSelect?: (task: HandoffTask | null) => void;
  /** Shows Approve in the card of a gate that is waiting. */
  onApprove?: (task: HandoffTask) => void;
  /** Shows Reject in the card of a gate that is waiting. */
  onReject?: (task: HandoffTask) => void;
  /** Height of a lane in pixels, at least 60. */
  laneHeight?: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const STATES: Record<HandoffTaskStatus, { label: string; tone: Tone }> = {
  queued: { label: "Queued", tone: "neutral" },
  active: { label: "Running", tone: "accent" },
  waiting: { label: "Waiting", tone: "warning" },
  done: { label: "Done", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  skipped: { label: "Skipped", tone: "neutral" },
};

const COLUMN = 112;
const GAP = 28;
const BOX = 180;
const statusOf = (task: HandoffTask) => task.status ?? "queued";
const kindOf = (task: HandoffTask) => task.kind ?? "task";

function runState(tasks: HandoffTask[], edges: { from: string; to: string }[]): { label: string; tone: Tone } {
  const has = (status: HandoffTaskStatus) => tasks.some((task) => statusOf(task) === status);
  if (has("waiting")) return { label: "Waiting for you", tone: "warning" };
  if (has("active")) return { label: "Running", tone: "accent" };
  // A failed task whose work was handed on does not fail the run.
  const reached = new Set(tasks.filter((task) => !["queued", "skipped"].includes(statusOf(task))).map((task) => task.id));
  const stuck = tasks.some((task) => statusOf(task) === "failed" && !edges.some((edge) => edge.from === task.id && reached.has(edge.to)));
  if (stuck) return { label: "Failed", tone: "danger" };
  if (!has("queued")) return { label: "Done", tone: "success" };
  return reached.size === 0 ? { label: "Not started", tone: "neutral" } : { label: "Running", tone: "accent" };
}

/** Who does what in a run, and where work changes hands. Approvals can be answered in place. */
export function HandoffSwimlanes({
  lanes,
  tasks,
  title = "Handoffs",
  onSelect,
  onApprove,
  onReject,
  laneHeight = 68,
  headingLevel = 3,
  className,
}: HandoffSwimlanesProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const rowHeight = Math.max(60, laneHeight);
  const { nodes, edges, columns } = useMemo(() => layoutSwimlanes(lanes.map((lane) => lane.id), tasks), [lanes, tasks]);
  const byId = useMemo(() => new Map(nodes.map((node) => [node.task.id, node])), [nodes]);
  const state = runState(nodes.map((node) => node.task), edges);

  // Boxes are placed in percent; only the lines need the width in pixels.
  const map = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = map.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [columns === 0]);

  const [open, setOpen] = useState<string | null>(null);
  const current = useRef<string | null>(null);
  const card = (key: string, task: HandoffTask | null, trigger: ReactElement, name: string, body: ReactElement) => (
    <Popover
      key={key}
      trigger={trigger}
      title={name}
      className="cf-hs-card"
      open={open === key}
      onOpenChange={(next) => {
        // Pressing another box can open its card before this one reports that it closed.
        if (!next && current.current !== key) return;
        const wasTask = current.current?.startsWith("task ");
        current.current = next ? key : null;
        setOpen(current.current);
        if (task || wasTask) onSelect?.(next ? task : null);
      }}
    >
      {body}
    </Popover>
  );
  const close = () => {
    current.current = null;
    setOpen(null);
    onSelect?.(null);
  };

  const names = (ids: string[]) => ids.map((other) => byId.get(other)!.task.title).join(", ");
  const columnWidth = columns === 0 ? 0 : width / columns;
  const reach = (task: HandoffTask) =>
    kindOf(task) === "task" ? Math.min(BOX, columnWidth - GAP) / 2 : kindOf(task) === "gate" ? 17 : 11;

  return (
    <section
      className={cx("cf-card cf-hs", className)}
      aria-labelledby={`${id}-title`}
      style={{ "--cf-hs-lane": `${rowHeight}px`, "--cf-hs-gap": `${GAP}px`, "--cf-hs-box": `${BOX}px` } as CSSProperties}
    >
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span role="status">{nodes.length > 0 && <Badge tone={state.tone} dot>{state.label}</Badge>}</span>
      </header>

      {nodes.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="Nothing to hand over yet" description="Tasks appear here once the run is planned." /></div>
      ) : (
        <div className="cf-hs-scroll">
          <div className="cf-hs-lanes" role="group" aria-label="Lanes">
            {lanes.map((lane) => {
              const own = nodes.filter((node) => node.task.lane === lane.id);
              const done = own.filter((node) => statusOf(node.task) === "done").length;
              const kind = lane.kind ?? "agent";
              return card(
                `lane ${lane.id}`,
                null,
                <button type="button" className="cf-hs-lane">
                  <Avatar name={lane.name} src={lane.src} kind={kind === "tool" ? "workspace" : kind} size={26} decorative />
                  <span className="cf-hs-lane-text">
                    <span>{lane.name}</span>
                    {lane.role && <span className="cf-muted">{lane.role}</span>}
                  </span>
                </button>,
                lane.name,
                <>
                  <p className="cf-muted">
                    {[kind[0]!.toUpperCase() + kind.slice(1), lane.role, `${done} of ${own.length} done`].filter(Boolean).join(" · ")}
                  </p>
                  {lane.description && <p className="cf-hs-card-text">{lane.description}</p>}
                </>,
              );
            })}
          </div>

          <div
            ref={map}
            className="cf-hs-map"
            role="group"
            aria-label="Tasks"
            style={{ height: rowHeight * lanes.length, minWidth: columns * COLUMN }}
          >
            {width > 0 && (
              <svg className="cf-hs-lines" width={width} height={rowHeight * lanes.length} aria-hidden="true">
                {edges.map((edge) => {
                  const from = byId.get(edge.from)!;
                  const to = byId.get(edge.to)!;
                  const points = routeHandoff(
                    { ...from, reach: reach(from.task) + 2 },
                    { ...to, reach: reach(to.task) + 3 },
                    columnWidth,
                    rowHeight,
                  );
                  const path = roundedPath(points);
                  const [x, y] = points[points.length - 1]!;
                  const status = statusOf(to.task);
                  const reached = status !== "queued" && status !== "skipped";
                  const live = (status === "active" || status === "waiting") && ["done", "failed"].includes(statusOf(from.task));
                  return (
                    <g
                      key={`${edge.from} ${edge.to}`}
                      data-reached={reached || undefined}
                      data-tone={live ? STATES[status].tone : undefined}
                      style={{ "--cf-hs-wait": `${Math.min(from.column * 70, 560)}ms` } as CSSProperties}
                    >
                      <path className="cf-hs-line" d={path} />
                      <path className="cf-hs-head" d={`M${x - 4} ${y - 3.5}L${x} ${y}L${x - 4} ${y + 3.5}`} />
                      {live && <path className="cf-hs-light" d={path} pathLength={100} />}
                    </g>
                  );
                })}
              </svg>
            )}

            {nodes.map(({ task, column, row }) => {
              const status = statusOf(task);
              const kind = kindOf(task);
              const lane = lanes[row]!;
              const before = edges.filter((edge) => edge.to === task.id).map((edge) => edge.from);
              const after = edges.filter((edge) => edge.from === task.id).map((edge) => edge.to);
              const asks = kind === "gate" && status === "waiting";
              return card(
                `task ${task.id}`,
                task,
                <button
                  type="button"
                  className="cf-hs-node"
                  data-kind={kind}
                  data-status={status}
                  data-tone={STATES[status].tone}
                  aria-label={`${task.title} – ${lane.name}, ${kind === "gate" ? "approval, " : ""}${STATES[status].label.toLowerCase()}`}
                  style={{
                    insetInlineStart: `${(column / columns) * 100}%`,
                    top: row * rowHeight,
                    width: `${100 / columns}%`,
                    "--cf-hs-wait": `${Math.min(column * 70, 560)}ms`,
                  } as CSSProperties}
                >
                  <span className="cf-hs-shape">
                    {kind === "task" ? <span className="cf-hs-name">{task.title}</span> : status === "done" ? <CheckIcon /> : status === "failed" ? <CloseIcon /> : null}
                  </span>
                  {kind !== "task" && <span className="cf-hs-name">{task.title}</span>}
                </button>,
                task.title,
                <>
                  <p className="cf-hs-card-state">
                    <Badge tone={STATES[status].tone}>{STATES[status].label}</Badge>
                    <span className="cf-muted">{[lane.name, ...(task.facts ?? [])].join(" · ")}</span>
                  </p>
                  {task.description && <p className="cf-hs-card-text">{task.description}</p>}
                  {(before.length > 0 || after.length > 0) && (
                    <dl className="cf-hs-card-links">
                      {before.length > 0 && <div><dt>From</dt><dd>{names(before)}</dd></div>}
                      {after.length > 0 && <div><dt>Goes to</dt><dd>{names(after)}</dd></div>}
                    </dl>
                  )}
                  {asks && (onApprove || onReject) && (
                    <div className="cf-hs-card-actions">
                      {onApprove && <Button size="sm" variant="primary" onClick={() => { close(); onApprove(task); }}>Approve</Button>}
                      {onReject && <Button size="sm" onClick={() => { close(); onReject(task); }}>Reject</Button>}
                    </div>
                  )}
                </>,
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
