"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { ChevronDownIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone, type RunStatus, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Popover } from "./overlays.js";
import { Avatar, Badge } from "./status.js";

export interface AgentIslandProps {
  agent: string;
  status: RunStatus;
  step: string;
  elapsedMs?: number;
  cost?: string;
  detail?: ReactNode;
  onStop?: () => void;
  defaultOpen?: boolean;
  className?: string;
}

/** Compact live status pill for an active agent run that expands to show step details. */
export function AgentIsland({
  agent,
  status,
  step,
  elapsedMs,
  cost,
  detail,
  onStop,
  defaultOpen = false,
  className,
}: AgentIslandProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const tone = statusTone[status];

  return (
    <div className={cx("cf-card cf-island", className)} data-tone={tone} data-open={open || undefined}>
      <div className="cf-island-bar">
        <button
          type="button"
          className="cf-island-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          <span className="cf-dot" data-live={status === "running" || undefined} aria-hidden="true" />
          <Avatar name={agent} kind="agent" size={20} decorative />
          <strong className="cf-island-agent">{agent}</strong>
          <span className="cf-island-step">{step}</span>
          {elapsedMs !== undefined && <span className="cf-time">{formatDuration(elapsedMs)}</span>}
          {cost && <span className="cf-time">{cost}</span>}
          <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
        </button>
        {onStop && status === "running" && (
          <Button size="sm" variant="ghost" onClick={onStop}>Stop</Button>
        )}
      </div>
      {open && (
        <div id={panelId} className="cf-island-panel">
          <div className="cf-int-head">
            <Badge tone={tone} dot={status === "running"}>{statusLabel[status]}</Badge>
            <span className="cf-muted">{step}</span>
          </div>
          {detail && <div>{detail}</div>}
        </div>
      )}
    </div>
  );
}

export interface RunningTaskItem {
  id: string;
  title: string;
  agent: string;
  elapsedMs: number;
  status?: RunStatus;
}

export interface RunningNowProps {
  tasks: RunningTaskItem[];
  onSelect?: (task: RunningTaskItem) => void;
  onStop?: (id: string) => void;
  className?: string;
}

/** Header trigger pill summarizing active runs and opening a live task popover. */
export function RunningNow({ tasks, onSelect, onStop, className }: RunningNowProps) {
  const activeCount = tasks.filter((t) => (t.status ?? "running") === "running").length;

  return (
    <Popover
      aria-label="Running tasks"
      trigger={
        <Button size="sm" variant="secondary" className={cx("cf-running-pill", className)}>
          <span className="cf-dot" data-live={activeCount > 0 || undefined} data-tone="accent" aria-hidden="true" />
          <span>{tasks.length} running</span>
        </Button>
      }
    >
      <div className="cf-running-pop">
        <p className="cf-muted">{tasks.length === 0 ? "No active runs." : `${tasks.length} active background runs`}</p>
        {tasks.length > 0 && (
          <ul className="cf-rows">
            {tasks.map((task) => {
              const st = task.status ?? "running";
              return (
                <li key={task.id} className="cf-change-row" data-tone={statusTone[st]}>
                  <span className="cf-dot" data-live={st === "running" || undefined} aria-hidden="true" />
                  <span className="cf-fold-text">
                    {onSelect ? (
                      <button type="button" className="cf-inline-link" onClick={() => onSelect(task)}>{task.title}</button>
                    ) : <strong>{task.title}</strong>}
                    <span className="cf-muted">{task.agent}</span>
                  </span>
                  <span className="cf-time">{formatDuration(task.elapsedMs)}</span>
                  {onStop && <Button size="sm" variant="ghost" onClick={() => onStop(task.id)}>Stop</Button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Popover>
  );
}

export interface TransitStage {
  id: string;
  label: string;
  status: RunStatus;
  eta?: string;
  detail?: string;
}

export interface RunTransitProps {
  title?: string;
  stages: TransitStage[];
  summary?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Journey-style progress line showing completed, active, and upcoming run legs. */
export function RunTransit({ title = "Run progress", stages, summary, headingLevel = 3, className }: RunTransitProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {summary && <span className="cf-time">{summary}</span>}
      </header>
      <div className="cf-card-body">
        <ol className="cf-transit" aria-labelledby={titleId}>
          {stages.map((stage) => {
            const tone: Tone = statusTone[stage.status];
            return (
              <li key={stage.id} className="cf-transit-stop" data-status={stage.status} data-tone={tone}>
                <span className="cf-transit-node" aria-hidden="true">
                  <span className="cf-dot" data-live={stage.status === "running" || undefined} />
                </span>
                <div className="cf-fold-text">
                  <div className="cf-int-head">
                    <strong>{stage.label}</strong>
                    <Badge tone={tone}>{statusLabel[stage.status]}</Badge>
                  </div>
                  {stage.detail && <span className="cf-muted">{stage.detail}</span>}
                </div>
                {stage.eta && <span className="cf-time">{stage.eta}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export interface BrowserAction {
  id: string;
  label: string;
  target: string;
  time: string;
}

export interface SessionBrowserProps {
  url: string;
  agent: string;
  status: RunStatus;
  takeover?: boolean;
  onToggleTakeover?: () => void;
  actions: BrowserAction[];
  viewport?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Remote browser / computer-use session card with URL bar, viewport preview, and takeover control. */
export function SessionBrowser({
  url,
  agent,
  status,
  takeover = false,
  onToggleTakeover,
  actions,
  viewport,
  headingLevel = 3,
  className,
}: SessionBrowserProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Avatar name={agent} kind="agent" size={24} decorative />
          <Heading id={titleId} className="cf-card-title">{agent} session</Heading>
          <Badge tone={takeover ? "warning" : statusTone[status]} dot={status === "running" && !takeover}>
            {takeover ? "Human control" : statusLabel[status]}
          </Badge>
        </div>
        {onToggleTakeover && (
          <Button size="sm" variant={takeover ? "primary" : "secondary"} onClick={onToggleTakeover}>
            {takeover ? "Hand back to agent" : "Take over"}
          </Button>
        )}
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-browser-bar">
          <span className="cf-dot" data-tone={statusTone[status]} aria-hidden="true" />
          <span className="cf-mono cf-browser-url">{url}</span>
        </div>
        {viewport && <div className="cf-browser-viewport">{viewport}</div>}
        <ol className="cf-rows" aria-label="Browser actions">
          {actions.map((act) => (
            <li key={act.id} className="cf-change-row">
              <span>{act.label}</span>
              <span className="cf-mono cf-muted">{act.target}</span>
              <span className="cf-time">{act.time}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export interface ResearchSourceItem {
  id: string;
  title: string;
  domain: string;
  status: "reading" | "indexed" | "cited";
}

export interface ResearchProgressProps {
  title?: string;
  query: string;
  sources: ResearchSourceItem[];
  sections: { id: string; title: string; done: boolean }[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Deep-research progress view linking gathered sources to emerging report sections. */
export function ResearchProgress({ title = "Deep research", query, sources, sections, headingLevel = 3, className }: ResearchProgressProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const doneCount = sections.filter((s) => s.done).length;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">{query}</span>
        </div>
        <span className="cf-time">{sources.length} sources · {doneCount}/{sections.length} sections</span>
      </header>
      <div className="cf-card-body cf-prompt-lib">
        <div>
          <p className="cf-muted" style={{ marginBottom: 6 }}>Sources</p>
          <ul className="cf-rows">
            {sources.map((src) => (
              <li key={src.id} className="cf-change-row">
                <span className="cf-fold-text">
                  <span>{src.title}</span>
                  <span className="cf-muted">{src.domain}</span>
                </span>
                <Badge tone={src.status === "cited" ? "success" : src.status === "reading" ? "accent" : "neutral"}>{src.status}</Badge>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="cf-muted" style={{ marginBottom: 6 }}>Report outline</p>
          <ul className="cf-tracker-list" style={{ marginTop: 0 }}>
            {sections.map((sec) => (
              <li key={sec.id} className="cf-tracker-static" data-done={sec.done || undefined}>
                <span className="cf-tracker-mark" aria-hidden="true">{sec.done ? "✓" : "○"}</span>
                <span className="cf-choice-label">{sec.title}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
