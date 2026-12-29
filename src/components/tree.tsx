"use client";
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { ChevronRightIcon } from "../lib/icons.js";
import type { RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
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

export interface OrgTool {
  name: string;
  logo?: ReactNode;
}

export interface OrgNode {
  id: string;
  kind: "person" | "agent";
  name: string;
  parent?: string;
  role?: string;
  avatar?: string;
  model?: string;
  logo?: ReactNode;
  tools?: OrgTool[];
  status?: "working" | "waiting" | "idle";
  task?: string;
  color?: string;
}

export interface OrgEscalation {
  id: string;
  from: string;
  to?: string;
  label?: string;
}

export interface AgentOrgChartProps {
  title?: string;
  nodes: OrgNode[];
  escalations?: OrgEscalation[];
  onApprove?: (escalation: OrgEscalation) => void;
  onReply?: (escalation: OrgEscalation) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Org chart of people and AI agents with reporting hierarchy and live escalations. */
export function AgentOrgChart({
  title = "Org chart", nodes, escalations = [], onApprove, onReply, headingLevel = 3, className,
}: AgentOrgChartProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const titleId = useId();
  const treeRef = useRef<HTMLUListElement>(null);
  const Heading = `h${headingLevel}` as const;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const childrenOf = (id: string) => nodes.filter((n) => n.parent === id && n.id !== id);
  const roots = nodes.filter((n) => !n.parent || !byId.has(n.parent));

  const nearestPerson = (fromId: string): string | undefined => {
    let cur = byId.get(fromId);
    const seen = new Set<string>();
    while (cur?.parent && !seen.has(cur.parent)) {
      seen.add(cur.parent);
      const parent = byId.get(cur.parent);
      if (!parent) break;
      if (parent.kind === "person") return parent.id;
      cur = parent;
    }
    return undefined;
  };

  const resolvedEscalations = escalations.map((esc) => ({
    ...esc,
    targetId: esc.to ?? nearestPerson(esc.from),
  }));

  const escalatedAgentIds = new Set(resolvedEscalations.map((e) => e.from));
  const escalationsForTarget = (id: string) => resolvedEscalations.filter((e) => e.targetId === id);

  const chainToRoot = (id: string | null) => {
    const set = new Set<string>();
    let cur = id ? byId.get(id) : undefined;
    while (cur && !set.has(cur.id)) {
      set.add(cur.id);
      cur = cur.parent ? byId.get(cur.parent) : undefined;
    }
    return set;
  };
  const highlightedChain = chainToRoot(selectedId);

  const onTreeKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const buttons = [...(treeRef.current?.querySelectorAll<HTMLButtonElement>("button.cf-org-card-btn") ?? [])];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index === -1) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      buttons[Math.min(buttons.length - 1, index + 1)]?.focus();
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      buttons[Math.max(0, index - 1)]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      buttons[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      buttons[buttons.length - 1]?.focus();
    } else if (event.key === "Escape" && selectedId) {
      event.preventDefault();
      const target = buttons.find((btn) => btn.dataset.nodeId === selectedId);
      setSelectedId(null);
      target?.focus();
    }
  };

  const renderBranch = (node: OrgNode, depth: number, siblingIndex: number, siblingCount: number) => {
    const kids = childrenOf(node.id);
    const ownedAgents = kids.filter((k) => k.kind === "agent").length;
    const isOpen = selectedId === node.id;
    const pendingForPerson = node.kind === "person" ? escalationsForTarget(node.id) : [];
    const isEscalating = escalatedAgentIds.has(node.id) || pendingForPerson.length > 0;
    const effectiveStatus = escalatedAgentIds.has(node.id) ? "waiting" : node.status;
    const dimmed = selectedId !== null && !highlightedChain.has(node.id);
    const statusText = effectiveStatus === "working" ? "Working" : effectiveStatus === "waiting" ? "Waiting" : effectiveStatus === "idle" ? "Idle" : undefined;

    return (
      <li
        key={node.id}
        role="treeitem"
        aria-level={depth}
        aria-posinset={siblingIndex + 1}
        aria-setsize={siblingCount}
        aria-expanded={kids.length > 0 ? true : undefined}
        className="cf-org-item"
        data-escalated={isEscalating || undefined}
        data-dimmed={dimmed || undefined}
      >
        <div className="cf-org-card" data-kind={node.kind} data-selected={isOpen || undefined} style={node.color ? ({ "--cf-org-tone": node.color } as CSSProperties) : undefined}>
          <button
            type="button"
            data-node-id={node.id}
            className="cf-org-card-btn"
            aria-expanded={isOpen}
            aria-label={[
              node.name,
              node.kind === "person" ? node.role : node.model,
              node.kind === "person" && ownedAgents > 0 ? `owns ${ownedAgents} ${ownedAgents === 1 ? "agent" : "agents"}` : undefined,
              statusText,
              pendingForPerson.length > 0 ? `${pendingForPerson.length} escalation waiting` : undefined,
            ].filter(Boolean).join(", ")}
            onClick={() => setSelectedId(isOpen ? null : node.id)}
          >
            <div className="cf-org-top">
              <Avatar name={node.name} src={node.avatar} kind={node.kind} size={26} decorative />
              <div className="cf-fold-text">
                <strong>{node.name}</strong>
                <span className="cf-muted">
                  {node.kind === "person" ? (node.role ?? `${ownedAgents} ${ownedAgents === 1 ? "agent" : "agents"}`) : (
                    <span className="cf-int-head">
                      {node.logo && <span className="cf-org-logo" aria-hidden="true">{node.logo}</span>}
                      <span>{node.model ?? "Agent"}</span>
                    </span>
                  )}
                </span>
              </div>
              {effectiveStatus && (
                <Badge tone={effectiveStatus === "waiting" ? "warning" : effectiveStatus === "working" ? "accent" : "neutral"} dot={effectiveStatus === "working" ? "live" : undefined}>
                  {statusText}
                </Badge>
              )}
            </div>
            {node.task && <p className="cf-org-task">{node.task}</p>}
            {node.tools && node.tools.length > 0 && (
              <div className="cf-org-tools">
                {node.tools.slice(0, 3).map((t) => (
                  <span key={t.name} className="cf-org-tool-chip" title={t.name}>
                    {t.logo ?? t.name.slice(0, 1).toUpperCase()}
                  </span>
                ))}
                {node.tools.length > 3 && <span className="cf-time">+{node.tools.length - 3}</span>}
              </div>
            )}
          </button>
          {pendingForPerson.length > 0 && (
            <div className="cf-org-esc-strip">
              {pendingForPerson.map((esc) => (
                <div key={esc.id} className="cf-org-esc-row">
                  <span className="cf-muted">
                    <strong>{byId.get(esc.from)?.name ?? esc.from}:</strong> {esc.label ?? "Needs approval"}
                  </span>
                  {(onApprove || onReply) && (
                    <div className="cf-org-esc-actions">
                      {onReply && <Button size="sm" variant="ghost" onClick={() => onReply(esc)}>Reply</Button>}
                      {onApprove && <Button size="sm" variant="primary" onClick={() => onApprove(esc)}>Approve</Button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {isOpen && (
            <div className="cf-org-detail" role="region" aria-label={`Details for ${node.name}`}>
              {node.tools && node.tools.length > 0 && (
                <p className="cf-muted">Tools: {node.tools.map((t) => t.name).join(", ")}</p>
              )}
              {node.parent && byId.get(node.parent) && (
                <p className="cf-muted">Reports to: {byId.get(node.parent)!.name}</p>
              )}
            </div>
          )}
        </div>
        {kids.length > 0 && (
          <ul role="group" className="cf-org-children">
            {kids.map((kid, idx) => renderBranch(kid, depth + 1, idx, kids.length))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <section className={cx("cf-card cf-org-chart", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-int-head">
          <span className="cf-time">{nodes.length} members</span>
          {resolvedEscalations.length > 0 && (
            <span role="status"><Badge tone="warning">{resolvedEscalations.length} escalating</Badge></span>
          )}
        </div>
      </header>
      <div className="cf-card-body cf-org-scroll">
        {roots.length === 0 ? (
          <EmptyState title="No org members" />
        ) : (
          <ul ref={treeRef} role="tree" aria-labelledby={titleId} className="cf-org-tree" onKeyDown={onTreeKeyDown}>
            {roots.map((r, idx) => renderBranch(r, 1, idx, roots.length))}
          </ul>
        )}
      </div>
    </section>
  );
}
