"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import { ChevronRightIcon } from "../lib/icons.js";
import type { RunStatus } from "../lib/run.js";
import { StatusBadge } from "./agents.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface TreeAgent {
  id: string;
  name: string;
  /** Who started it or owns it. Without one it is a top-level entry. */
  parentId?: string;
  kind?: "agent" | "person";
  src?: string;
  /** The current task, or a person's role. */
  detail?: string;
  status?: RunStatus;
  /** How full its context is, 0 to 1. */
  context?: number;
}

export interface AgentTreeProps {
  title?: string;
  agents: TreeAgent[];
  /** Ids of the entries folded at the start. */
  defaultFolded?: string[];
  /** Makes each name a button. */
  onSelect?: (agent: TreeAgent) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Who started or owns which agent. A folded branch still says how many below need attention. */
export function AgentTree({ title = "Agents", agents, defaultFolded = [], onSelect, headingLevel = 3, className }: AgentTreeProps) {
  const [folded, setFolded] = useState(defaultFolded);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const childrenOf = (parent: string) => agents.filter((agent) => agent.parentId === parent && agent.id !== parent);
  const below = (parent: string): TreeAgent[] => childrenOf(parent).flatMap((agent) => [agent, ...below(agent.id)]);
  const roots = agents.filter((agent) => agent.parentId === undefined || !agents.some((other) => other.id === agent.parentId));

  const branch = (agent: TreeAgent) => {
    const children = childrenOf(agent.id);
    const open = !folded.includes(agent.id);
    const hidden = open ? [] : below(agent.id);
    const waiting = hidden.filter((other) => other.status === "waiting").length;
    const failed = hidden.filter((other) => other.status === "failed").length;
    const listId = `${id}-${agent.id}`;
    return (
      <li key={agent.id}>
        <div className="cf-tree-row">
          {children.length > 0 ? (
            <button
              type="button" className="cf-tree-toggle" aria-label={`Agents under ${agent.name}`} aria-expanded={open} aria-controls={open ? listId : undefined}
              onClick={() => setFolded(open ? [...folded, agent.id] : folded.filter((other) => other !== agent.id))}
            >
              <ChevronRightIcon className="cf-disclosure" />
            </button>
          ) : <span className="cf-tree-toggle" />}
          <Avatar name={agent.name} src={agent.src} kind={agent.kind ?? "agent"} size={24} decorative />
          <span className="cf-fold-text">
            <span>{onSelect ? <button type="button" className="cf-tree-name" onClick={() => onSelect(agent)}>{agent.name}</button> : agent.name}</span>
            {agent.detail && <span className="cf-muted">{agent.detail}</span>}
          </span>
          {hidden.length > 0 && <span className="cf-muted">{hidden.length} below</span>}
          {waiting > 0 && <Badge tone="warning">{waiting} waiting</Badge>}
          {failed > 0 && <Badge tone="danger">{failed} failed</Badge>}
          {agent.context !== undefined && (
            <span className="cf-tree-context" data-tone={agent.context >= 0.85 ? "warning" : "accent"}>
              <span className="cf-time">{Math.round(agent.context * 100)}%<span className="cf-sr-only"> of context used</span></span>
              <span className="cf-bar" aria-hidden="true"><span style={{ width: `${Math.min(1, Math.max(0, agent.context)) * 100}%` }} /></span>
            </span>
          )}
          {agent.status && <StatusBadge status={agent.status} />}
        </div>
        {children.length > 0 && open && <ul id={listId} aria-label={`Under ${agent.name}`}>{children.map(branch)}</ul>}
      </li>
    );
  };

  return (
    <section className={cx("cf-card cf-tree", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head"><Heading id={`${id}-title`} className="cf-card-title">{title}</Heading></header>
      {roots.length === 0 ? <div className="cf-card-body"><EmptyState title="No agents" /></div> : <ul aria-labelledby={`${id}-title`}>{roots.map(branch)}</ul>}
    </section>
  );
}
