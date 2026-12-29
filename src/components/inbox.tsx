"use client";
import { useId, useRef, useState } from "react";
import { cx } from "../lib/cx.js";
import { useNow } from "../lib/hooks.js";
import { ChevronRightIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge, type ApprovalDecision } from "./agents.js";
import { SegmentedControl } from "./navigation.js";
import { Avatar, EmptyState } from "./status.js";

export interface InboxTask {
  id: string;
  title: string;
  agent: string;
  status: RunStatus;
  /** Epoch milliseconds of the last change. */
  updatedAt?: number;
  /** What was done, or what is being asked. */
  summary?: string;
  /** The last few steps, oldest first. */
  steps?: { id: string; label: string; status?: RunStatus }[];
}

export type InboxFilter = "all" | "attention" | "active" | "finished";

export interface AgentInboxProps {
  title?: string;
  tasks: InboxTask[];
  defaultFilter?: InboxFilter;
  /** Shows Approve and Deny on waiting tasks. If the promise rejects, an error is shown. */
  onDecide?: (task: InboxTask, decision: ApprovalDecision) => void | Promise<unknown>;
  /** Shows Retry on failed tasks. */
  onRetry?: (task: InboxTask) => void | Promise<unknown>;
  /** Shows Open on every task. */
  onOpen?: (task: InboxTask) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const filters: { value: InboxFilter; label: string; statuses: RunStatus[] }[] = [
  { value: "all", label: "All", statuses: ["waiting", "failed", "running", "queued", "done", "cancelled"] },
  { value: "attention", label: "Needs you", statuses: ["waiting", "failed"] },
  { value: "active", label: "Active", statuses: ["running", "queued"] },
  { value: "finished", label: "Finished", statuses: ["done", "cancelled"] },
];
const matching = (tasks: InboxTask[], filter: InboxFilter) =>
  tasks.filter((task) => filters.find((other) => other.value === filter)!.statuses.includes(task.status));

/** Background tasks in one list. Each row unfolds to its last steps and what can be done about it. */
export function AgentInbox({
  title = "Inbox", tasks, defaultFilter = "all", onDecide, onRetry, onOpen, headingLevel = 3, className,
}: AgentInboxProps) {
  const [filter, setFilter] = useState(defaultFilter);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const root = useRef<HTMLElement>(null);
  const now = useNow(true, 30_000);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const visible = matching(tasks, filter);
  const attention = matching(tasks, "attention").length;

  const act = async (task: InboxTask, action: () => void | Promise<unknown>) => {
    // The row may leave the current filter, so keep focus on the list.
    root.current?.focus();
    setBusy((list) => [...list, task.id]);
    setFailed((list) => list.filter((other) => other !== task.id));
    try {
      await action();
    } catch {
      setFailed((list) => [...list, task.id]);
    }
    setBusy((list) => list.filter((other) => other !== task.id));
  };

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-inbox", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-muted" role="status">{attention === 0 ? "Nothing needs you" : attention === 1 ? "1 needs you" : `${attention} need you`}</span>
      </header>
      <div className="cf-inbox-filter">
        <SegmentedControl
          aria-label="Show" value={filter} onChange={(value) => setFilter(value as InboxFilter)}
          options={filters.map(({ value, label }) => ({ value, label, count: matching(tasks, value).length }))}
        />
      </div>
      {visible.length === 0 ? <div className="cf-card-body"><EmptyState title="No tasks here" /></div> : (
        <ul className="cf-rows" aria-labelledby={`${id}-title`}>
          {visible.map((task) => {
            const open = openId === task.id;
            const loading = busy.includes(task.id);
            const titleId = `${id}-${task.id}`;
            return (
              <li key={task.id}>
                <button type="button" className="cf-fold" aria-expanded={open} aria-controls={open ? `${titleId}-panel` : undefined} onClick={() => setOpenId(open ? null : task.id)}>
                  <Avatar name={task.agent} kind="agent" size={24} decorative />
                  <span className="cf-fold-text">
                    <span id={titleId}>{task.title}</span>
                    <span className="cf-muted">
                      {task.agent}
                      {now !== null && task.updatedAt !== undefined && ` · ${now - task.updatedAt < 60_000 ? "just now" : `${formatDuration(Math.floor((now - task.updatedAt) / 60_000) * 60_000).replace(/ 0[sm]$/, "")} ago`}`}
                    </span>
                  </span>
                  <StatusBadge status={task.status} />
                  <ChevronRightIcon className="cf-disclosure" />
                </button>
                {open && (
                  <div id={`${titleId}-panel`} className="cf-fold-panel">
                    {task.summary && <p>{task.summary}</p>}
                    {task.steps && task.steps.length > 0 && (
                      <ol className="cf-inbox-steps" aria-label="Last steps">
                        {task.steps.map((step) => (
                          <li key={step.id} data-tone={statusTone[step.status ?? "done"]}>
                            <span className="cf-dot" aria-hidden="true" />{step.label}<span className="cf-sr-only">, {statusLabel[step.status ?? "done"]}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                    {failed.includes(task.id) && <p className="cf-error-text" role="alert">That did not work. Try again.</p>}
                    <div className="cf-fold-actions">
                      {task.status === "waiting" && onDecide && (
                        <>
                          <Button size="sm" variant="primary" loading={loading} aria-describedby={titleId} onClick={() => void act(task, () => onDecide(task, "approved"))}>Approve</Button>
                          <Button size="sm" disabled={loading} aria-describedby={titleId} onClick={() => void act(task, () => onDecide(task, "denied"))}>Deny</Button>
                        </>
                      )}
                      {task.status === "failed" && onRetry && <Button size="sm" loading={loading} aria-describedby={titleId} onClick={() => void act(task, () => onRetry(task))}>Retry</Button>}
                      {onOpen && <Button size="sm" variant="ghost" aria-describedby={titleId} onClick={() => onOpen(task)}>Open</Button>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
