"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useNow } from "../lib/hooks.js";
import { packRows } from "../lib/operations.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge, type ApprovalDecision } from "./agents.js";
import { Popover } from "./overlays.js";
import { Avatar } from "./status.js";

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
