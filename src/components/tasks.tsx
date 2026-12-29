"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, ChevronRightIcon, CloseIcon, PlusIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge } from "./agents.js";
import { Avatar, AvatarGroup, Badge, Spinner } from "./status.js";

export interface Subtask {
  id: string;
  title: string;
  status?: RunStatus;
  agent?: string;
  /** What the agent is doing on it right now. */
  activity?: string;
  /** From 2 on it is shown as a retry. */
  attempts?: number;
}

export interface TaskCardProps {
  title: string;
  status: RunStatus;
  subtasks: Subtask[];
  priority?: "low" | "medium" | "high";
  /** Epoch milliseconds. Drives the live timer while running. */
  startedAt?: number;
  durationMs?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Shown below the subtasks when open. */
  children?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A task in two lines that unfolds into its subtasks and who works on each. */
export function TaskCard({
  title, status, subtasks, priority, startedAt, durationMs, open, defaultOpen = false, onOpenChange, children, headingLevel = 3, className,
}: TaskCardProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const panelId = useId();
  const ticking = status === "running" && durationMs === undefined && startedAt !== undefined;
  const now = useNow(ticking);
  const elapsed = durationMs ?? (ticking && now !== null ? Math.floor(Math.max(0, now - startedAt) / 1000) * 1000 : undefined);
  const done = subtasks.filter((subtask) => subtask.status === "done").length;
  const agents = [...new Set(subtasks.flatMap((subtask) => subtask.agent ?? []))];
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cx("cf-run-card cf-task", className)} aria-label={title}>
      <Heading className="cf-task-heading">
        <button type="button" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined} onClick={() => setExpanded(!expanded)}>
          <span className="cf-task-title">
            <span>{title}</span>
            <span className="cf-muted">
              {done} of {subtasks.length} done{elapsed !== undefined && ` · ${formatDuration(elapsed)}`}{priority && ` · ${priority} priority`}
            </span>
          </span>
          <StatusBadge status={status} />
          <ChevronRightIcon className="cf-disclosure" />
        </button>
      </Heading>
      <span className="cf-task-bar" aria-hidden="true"><span style={{ width: `${subtasks.length > 0 ? (done / subtasks.length) * 100 : 0}%` }} /></span>
      {expanded && (
        <div id={panelId} className="cf-task-panel">
          <ol className="cf-plan-steps">
            {subtasks.map((subtask) => {
              const state = subtask.status ?? "queued";
              return (
                <li key={subtask.id} data-tone={statusTone[state]} data-status={state}>
                  <span className="cf-plan-marker" aria-hidden="true">
                    {state === "running" ? <Spinner /> : state === "done" ? <CheckIcon /> : state === "failed" ? <CloseIcon /> : <span className="cf-dot" />}
                  </span>
                  <span className="cf-plan-text">
                    <span>{subtask.title}</span>
                    <span className="cf-sr-only">, {statusLabel[state]}</span>
                    {subtask.activity && state === "running" && <span className="cf-muted">{subtask.activity}</span>}
                  </span>
                  {(subtask.attempts ?? 1) > 1 && <Badge tone="warning">Attempt {subtask.attempts}</Badge>}
                  {subtask.agent && <Avatar name={subtask.agent} kind="agent" size={20} />}
                </li>
              );
            })}
          </ol>
          {agents.length > 0 && <p className="cf-muted cf-task-agents">Agents: {agents.join(", ")}</p>}
          {children && <div className="cf-task-extra">{children}</div>}
        </div>
      )}
    </section>
  );
}

export interface ColumnTask {
  id: string;
  title: string;
  /** For example "OPS-214". */
  reference?: string;
  /** The latest line of its log. */
  latest?: string;
  status?: RunStatus;
  agents?: string[];
  durationMs?: number;
  unread?: boolean;
}

export interface TaskColumnProps {
  title: string;
  tasks: ColumnTask[];
  /** Makes each title a button. */
  onSelect?: (task: ColumnTask) => void;
  /** Shows a field to add a task. */
  onAdd?: (title: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** One board column. Each card shows the latest line of its log; folded, only the agents stay visible. */
export function TaskColumn({
  title, tasks, onSelect, onAdd, open, defaultOpen = true, onOpenChange, headingLevel = 3, className,
}: TaskColumnProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const [draft, setDraft] = useState("");
  const panelId = useId();
  const Heading = `h${headingLevel}` as const;
  const agents = [...new Set(tasks.flatMap((task) => task.agents ?? []))];
  return (
    <section className={cx("cf-column", className)} aria-label={title}>
      <header>
        <Heading className="cf-column-heading">
          <button type="button" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined} onClick={() => setExpanded(!expanded)}>
            <ChevronRightIcon className="cf-disclosure" />
            {title}
            <span className="cf-muted">{tasks.length}</span>
          </button>
        </Heading>
        {!expanded && agents.length > 0 && <AvatarGroup aria-label={`Agents in ${title}`} size={20} people={agents.map((name) => ({ name, kind: "agent" }))} />}
      </header>
      {expanded && (
        <div id={panelId} className="cf-column-panel">
          {tasks.length === 0 ? <p className="cf-muted">No tasks</p> : (
            <ul>
              {tasks.map((task) => (
                <li key={task.id} className="cf-run-card">
                  <div className="cf-column-title">
                    {onSelect ? <button type="button" onClick={() => onSelect(task)}>{task.title}</button> : <span>{task.title}</span>}
                    {task.unread && <span className="cf-column-unread"><span className="cf-sr-only">New activity</span></span>}
                  </div>
                  {task.latest && <p className="cf-column-latest">{task.latest}</p>}
                  <div className="cf-column-meta">
                    {task.status && <StatusBadge status={task.status} />}
                    {task.reference && <span className="cf-time">{task.reference}</span>}
                    {task.durationMs !== undefined && <span className="cf-time">{formatDuration(task.durationMs)}</span>}
                    {task.agents && <AvatarGroup aria-label="Agents" size={20} max={3} people={task.agents.map((name) => ({ name, kind: "agent" }))} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {onAdd && (
            <form
              className="cf-column-add"
              onSubmit={(event) => {
                event.preventDefault();
                if (!draft.trim()) return;
                onAdd(draft.trim());
                setDraft("");
              }}
            >
              <input aria-label={`New task in ${title}`} placeholder="New task" value={draft} onChange={(event) => setDraft(event.target.value)} />
              <Button size="sm" type="submit" icon={<PlusIcon />} disabled={!draft.trim()}>Add</Button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

export interface AgentIssue {
  id: string;
  key?: string;
  title: string;
  summary?: string;
  severity?: "low" | "medium" | "high";
  status?: RunStatus;
  agent?: string;
  unread?: boolean;
}

export interface AgentIssueStackProps {
  title?: string;
  issues: AgentIssue[];
  layout?: "stack" | "strip";
  defaultLayout?: "stack" | "strip";
  onLayoutChange?: (layout: "stack" | "strip") => void;
  onSelect?: (issue: AgentIssue) => void;
  onDismiss?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const severityTone = { low: "neutral", medium: "warning", high: "danger" } as const;

/** Issue cards arranged as a vertical stack or horizontal strip with quick selection and dismiss. */
export function AgentIssueStack({
  title = "Issues", issues, layout, defaultLayout = "stack", onLayoutChange, onSelect, onDismiss, headingLevel = 3, className,
}: AgentIssueStackProps) {
  const [mode, setMode] = useControlled(layout, defaultLayout, onLayoutChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-fold-text">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted" role="status">{issues.length} {issues.length === 1 ? "issue" : "issues"}</span>
        </div>
        <div className="cf-row-actions" role="group" aria-label="Layout">
          <Button size="sm" variant={mode === "stack" ? "primary" : "ghost"} onClick={() => setMode("stack")}>Stack</Button>
          <Button size="sm" variant={mode === "strip" ? "primary" : "ghost"} onClick={() => setMode("strip")}>Strip</Button>
        </div>
      </header>
      <div className="cf-card-body">
        {issues.length === 0 ? <p className="cf-muted">No open issues.</p> : (
          <ul className={cx("cf-issue-list", mode === "strip" && "cf-issue-strip")} aria-labelledby={titleId}>
            {issues.map((issue) => (
              <li key={issue.id} className="cf-run-card cf-issue-card" data-tone={issue.severity ? severityTone[issue.severity] : undefined}>
                <div className="cf-issue-head">
                  {issue.key && <span className="cf-time">{issue.key}</span>}
                  {issue.severity && <Badge tone={severityTone[issue.severity]}>{issue.severity}</Badge>}
                  {issue.status && <StatusBadge status={issue.status} />}
                  {issue.unread && <span className="cf-column-unread"><span className="cf-sr-only">Unread</span></span>}
                </div>
                <div className="cf-issue-title">
                  {onSelect ? (
                    <button type="button" className="cf-inline-link" onClick={() => onSelect(issue)}>{issue.title}</button>
                  ) : (
                    <strong>{issue.title}</strong>
                  )}
                </div>
                {issue.summary && <p className="cf-muted">{issue.summary}</p>}
                {(issue.agent || onDismiss) && (
                  <div className="cf-issue-foot">
                    {issue.agent && <span className="cf-muted">{issue.agent}</span>}
                    {onDismiss && <Button size="sm" variant="ghost" onClick={() => onDismiss(issue.id)}>Dismiss</Button>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
