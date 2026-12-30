"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useNow } from "../lib/hooks.js";
import { ArrowDownIcon, CheckIcon, ChevronRightIcon, MinusIcon } from "../lib/icons.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Avatar, Badge, EmptyState, Spinner } from "./status.js";

export interface MultiAgentMember {
  id: string;
  name: string;
  src?: string;
  /** What it was asked to do. */
  task?: string;
  /** Default is "queued". */
  state?: "queued" | "working" | "done";
}

export interface MultiAgentLead {
  id: string;
  /** What this lead works on. */
  title: string;
  lead: { name: string; src?: string };
  /** Its subagents, oldest first. */
  agents: MultiAgentMember[];
  /** Replaces the line under the title once all subagents are done. */
  result?: string;
}

export type MultiAgentRunState = "running" | "done" | "stopped";

export interface MultiAgentRunProps {
  /** The goal they share. */
  title: string;
  /** One entry per lead, oldest first. */
  runs: MultiAgentLead[];
  state?: MultiAgentRunState;
  startedAt?: number | Date;
  /** Stops the clock. Set it once the run is over. */
  endedAt?: number | Date;
  /** Your own numbers next to the clock. Two fit well. */
  stats?: { label: string; value: string; icon?: ReactNode }[];
  /** Height of the list in pixels, at least 120. */
  height?: number;
  /** Shows "Stop" while it runs. */
  onStop?: () => void;
  /** Shows "Run again" once it is over. */
  onRestart?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const STATES: Record<MultiAgentRunState, { label: string; tone: Tone; message: string }> = {
  running: { label: "Running", tone: "accent", message: "" },
  done: { label: "Done", tone: "success", message: "The run is finished." },
  stopped: { label: "Stopped", tone: "neutral", message: "The run was stopped." },
};

/** Above this, agents that are already there when it opens do not animate in. */
const STILL = 60;

/** Several leads working on one goal, each with its subagents, in a list that follows the newest work. */
export function MultiAgentRun({
  title,
  runs,
  state = "running",
  startedAt,
  endedAt,
  stats = [],
  height = 336,
  onStop,
  onRestart,
  headingLevel = 3,
  className,
}: MultiAgentRunProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const [folded, setFolded] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const lastTop = useRef(0);
  const [following, setFollowing] = useState(true);
  const [overflows, setOverflows] = useState(false);
  const count = runs.reduce((sum, run) => sum + 1 + run.agents.length, 0);
  const [still] = useState(() => new Set(count > STILL ? runs.flatMap((run) => [run.id, ...run.agents.map((agent) => `${run.id} ${agent.id}`)]) : []));

  const now = useNow(state === "running" && startedAt !== undefined && endedAt === undefined);
  const end = endedAt ?? (state === "running" ? now : null);
  const elapsed = startedAt !== undefined && end !== null ? Math.max(0, Number(end) - Number(startedAt)) : undefined;

  const toEnd = (smooth: boolean) => {
    const element = list.current;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    element?.scrollTo?.({ top: element.scrollHeight, behavior: smooth && !reduced ? "smooth" : "auto" });
  };

  const opened = useRef(false);
  useEffect(() => {
    if (following) toEnd(opened.current);
    opened.current = true;
    // Only new agents move the list, not a change of state or task.
  }, [count]);

  useLayoutEffect(() => {
    const element = list.current;
    if (element) setOverflows(element.scrollHeight > element.clientHeight + 1);
  }, [count, folded, height]);

  const onScroll = () => {
    const element = list.current!;
    const top = element.scrollTop;
    const focusInside = element !== document.activeElement && element.contains(document.activeElement);
    if (element.scrollHeight - element.clientHeight - top < 8) {
      // Do not start to move again under a focused row.
      if (!focusInside) setFollowing(true);
    } else if (top < lastTop.current) {
      setFollowing(false);
    }
    lastTop.current = top;
  };

  const running = state === "running";
  const action = running ? onStop : onRestart;

  return (
    <section className={cx("cf-card cf-mar", className)} aria-labelledby={`${id}-title`} data-state={state}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title cf-mar-cut" title={title}>{title}</Heading>
        <Badge tone={STATES[state].tone} icon={running ? <Spinner size={10} /> : undefined}>{STATES[state].label}</Badge>
      </header>
      <div className="cf-sr-only" role="status">{STATES[state].message}</div>

      <div className="cf-mar-frame">
        <div
          ref={list}
          className="cf-mar-list"
          style={{ height: Math.max(120, height) }}
          role="group"
          aria-label="Agents"
          tabIndex={overflows ? 0 : undefined}
          onScroll={onScroll}
          onFocus={(event) => { if (event.target !== event.currentTarget) setFollowing(false); }}
        >
          {runs.length === 0 && <EmptyState title="No agents yet" description="They appear here as they start." />}
          {runs.map((run) => {
            const open = !folded.includes(run.id);
            const done = run.agents.filter((agent) => agent.state === "done").length;
            const finished = run.agents.length > 0 && done === run.agents.length;
            const line = finished && run.result
              ? run.result
              : `${run.lead.name} · ${run.agents.length === 0 ? "no subagents yet" : `${done} of ${run.agents.length} done`}`;
            return (
              <div key={run.id} className="cf-mar-run" data-still={still.has(run.id) || undefined}>
                <button
                  type="button"
                  className="cf-mar-lead"
                  aria-expanded={open}
                  aria-controls={open && run.agents.length > 0 ? `${id}-${run.id}` : undefined}
                  onClick={() => setFolded(open ? [...folded, run.id] : folded.filter((other) => other !== run.id))}
                >
                  <Avatar name={run.lead.name} src={run.lead.src} kind="agent" size={26} decorative />
                  <span className="cf-mar-text">
                    <span className="cf-mar-cut" title={run.title}>{run.title}</span>
                    <span className="cf-muted cf-mar-cut" title={line}>{line}</span>
                  </span>
                  <ChevronRightIcon className="cf-mar-arrow" />
                </button>
                {open && run.agents.length > 0 && (
                  <ul id={`${id}-${run.id}`} className="cf-mar-agents" aria-label={`Subagents of ${run.lead.name}`}>
                    {run.agents.map((agent, index) => {
                      const working = agent.state === "working";
                      const word = agent.state === "done" ? "done" : !working ? "queued" : running ? "at work" : "stopped";
                      return (
                        <li
                          key={agent.id}
                          data-state={working && !running ? "stopped" : agent.state ?? "queued"}
                          data-still={still.has(`${run.id} ${agent.id}`) || undefined}
                          style={{ "--cf-mar-wait": `${Math.min(index * 45, 270)}ms` } as CSSProperties}
                        >
                          <span className="cf-sr-only">{agent.name}, {word}{agent.task && `: ${agent.task}`}</span>
                          <Avatar name={agent.name} src={agent.src} kind="agent" size={20} decorative />
                          <span className="cf-mar-name cf-mar-cut" title={agent.name} aria-hidden="true">{agent.name}</span>
                          <span className="cf-mar-task cf-mar-cut" title={agent.task} aria-hidden="true">{agent.task}</span>
                          <span className="cf-mar-mark" aria-hidden="true">
                            {agent.state === "done" ? <CheckIcon /> : !working ? <span className="cf-mar-dot" /> : running ? <Spinner size={12} /> : <MinusIcon />}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        {overflows && !following && (
          <IconButton
            className="cf-mar-jump"
            label="Jump to the newest agents"
            icon={<ArrowDownIcon />}
            variant="secondary"
            size="sm"
            onClick={() => {
              setFollowing(true);
              // The button goes away, so hand its focus to the list.
              list.current?.focus({ preventScroll: true });
              toEnd(true);
            }}
          />
        )}
      </div>

      {(elapsed !== undefined || stats.length > 0 || action) && (
        <footer className="cf-mar-foot">
          <dl className="cf-mar-stats">
            {elapsed !== undefined && <div><dt className="cf-sr-only">Time</dt><dd>{formatDuration(elapsed)}</dd></div>}
            {stats.map((stat) => (
              <div key={stat.label}>
                {stat.icon && <span className="cf-mar-icon" aria-hidden="true">{stat.icon}</span>}
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
          {action && <Button size="sm" onClick={action}>{running ? "Stop" : "Run again"}</Button>}
        </footer>
      )}
    </section>
  );
}
