"use client";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge } from "./agents.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface NetworkNode {
  id: string;
  name: string;
  /** A second line, for example the current task. */
  detail?: string;
  status?: RunStatus;
}

export interface NetworkColumn {
  id: string;
  /** For example "Agents", "Tools" or "Projects". */
  label: string;
  nodes: NetworkNode[];
}

export interface NetworkLink {
  from: string;
  to: string;
  /** How often it was used. Busier links are thicker. */
  calls?: number;
  failed?: number;
  /** In use right now. */
  active?: boolean;
}

export interface AgentNetworkProps {
  title?: string;
  /** From left to right. */
  columns: NetworkColumn[];
  /** Links within one column are listed but not drawn. */
  links: NetworkLink[];
  defaultSelectedId?: string;
  /** Shows a button for the selected node. */
  onOpen?: (node: NetworkNode) => void;
  openLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const ROW = 56;
const GAP = 10;
/** Width of a column compared to the space between two. */
const SHARE = 2.5;

/** Agents, what they use and what they work on, in linked columns. Selecting one shows only its links. */
export function AgentNetwork({
  title = "Network", columns, links, defaultSelectedId, onOpen, openLabel = "Open", headingLevel = 3, className,
}: AgentNetworkProps) {
  const [selectedId, setSelectedId] = useState<string | null>(defaultSelectedId ?? null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const rows = Math.max(1, ...columns.map((column) => column.nodes.length));
  const height = rows * (ROW + GAP) - GAP;
  const total = columns.length * SHARE + Math.max(0, columns.length - 1);
  const places = new Map(columns.flatMap((column, index) => {
    const top = (height - (column.nodes.length * (ROW + GAP) - GAP)) / 2;
    return column.nodes.map((node, row) => [node.id, { node, column: index, y: top + row * (ROW + GAP) + ROW / 2 }] as const);
  }));
  const known = links.filter((link) => places.has(link.from) && places.has(link.to));
  const busiest = Math.max(1, ...known.map((link) => link.calls ?? 0));
  const selected = selectedId === null ? undefined : places.get(selectedId)?.node;
  const touching = selected ? known.filter((link) => link.from === selected.id || link.to === selected.id) : [];
  const near = new Set(touching.flatMap((link) => [link.from, link.to]));

  const curve = (link: NetworkLink) => {
    const from = places.get(link.from)!;
    const to = places.get(link.to)!;
    const [left, right] = from.column < to.column ? [from, to] : [to, from];
    const x1 = ((left.column * (SHARE + 1) + SHARE) / total) * 100;
    const x2 = ((right.column * (SHARE + 1)) / total) * 100;
    const middle = (x1 + x2) / 2;
    return `M${x1} ${left.y}C${middle} ${left.y} ${middle} ${right.y} ${x2} ${right.y}`;
  };
  const usage = (link: NetworkLink) =>
    [link.calls !== undefined && `${link.calls} ${link.calls === 1 ? "call" : "calls"}`, link.failed && `${link.failed} failed`, link.active && "in use"].filter(Boolean).join(", ");

  return (
    <section className={cx("cf-card cf-network", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">Select one to see its links</span>
      </header>
      <div className="cf-network-scroll">
        <div className="cf-network-inner" style={{ minWidth: columns.length * 200 }}>
          <div className="cf-network-columns" style={{ gridTemplateColumns: columns.map(() => `minmax(0, ${SHARE}fr)`).join(" minmax(0, 1fr) ") }}>
            {columns.map((column, index) => (
              <div key={column.id} style={{ gridColumn: index * 2 + 1 }}>
                <p className="cf-muted" id={`${id}-${column.id}`}>{column.label}</p>
                <ul aria-labelledby={`${id}-${column.id}`} style={{ height, gap: GAP }}>
                  {column.nodes.map((node) => (
                    <li key={node.id} style={{ height: ROW }}>
                      <button
                        type="button" aria-pressed={node.id === selectedId} data-tone={node.status && statusTone[node.status]} data-status={node.status}
                        data-far={(selected && node !== selected && !near.has(node.id)) || undefined} onClick={() => setSelectedId(node.id === selectedId ? null : node.id)}
                      >
                        <span className="cf-network-name">{node.status && <span className="cf-dot" data-live={node.status === "running" || undefined} aria-hidden="true" />}<span>{node.name}</span></span>
                        {node.status && <span className="cf-sr-only">, {statusLabel[node.status]}</span>}
                        {node.detail && <span className="cf-muted">{node.detail}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <svg viewBox={`0 0 100 ${height}`} height={height} preserveAspectRatio="none" aria-hidden="true">
            {known.filter((link) => places.get(link.from)!.column !== places.get(link.to)!.column).map((link) => (
              <path
                key={`${link.from}/${link.to}`} d={curve(link)} strokeWidth={1 + ((link.calls ?? 0) / busiest) * 3} data-tone={link.failed ? "danger" : link.active ? "accent" : "neutral"}
                data-active={link.active || undefined} data-far={(selected && !touching.includes(link)) || undefined}
              />
            ))}
          </svg>
        </div>
      </div>
      <div role="status">
        {selected && (
          <div className="cf-network-detail">
            <div className="cf-network-selected">
              <span className="cf-fold-text"><span>{selected.name}</span>{selected.detail && <span className="cf-muted">{selected.detail}</span>}</span>
              {selected.status && <StatusBadge status={selected.status} />}
              {onOpen && <Button size="sm" onClick={() => onOpen(selected)}>{openLabel}</Button>}
            </div>
            {touching.length === 0 ? <p className="cf-muted">No links</p> : (
              <ul aria-label={`Links of ${selected.name}`}>
                {touching.map((link) => (
                  <li key={`${link.from}/${link.to}`}>
                    <span>{places.get(link.from)!.node.name} <span aria-hidden="true">→</span><span className="cf-sr-only">to</span> {places.get(link.to)!.node.name}</span>
                    <span className="cf-time" data-failed={link.failed ? true : undefined}>{usage(link)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export interface GraphNode {
  id: string;
  name: string;
  kind: "agent" | "tool" | "user";
  short?: string;
  icon?: ReactNode;
  detail?: string;
  status?: "idle" | "working" | "waiting" | "error" | "done";
  doing?: string;
  cost?: number;
  lead?: boolean;
}

export interface GraphCall {
  id: string;
  from: string;
  to: string;
  at: number;
  status?: "pending" | "ok" | "error";
  label?: string;
  ms?: number;
}

export interface AgentGraphProps {
  nodes: GraphNode[];
  calls?: GraphCall[];
  edges?: [string, string][];
  now?: number;
  heatWindow?: number;
  onSelect?: (node: GraphNode | null) => void;
  height?: number;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Concentric live orbit network of lead agent, sub-agents, tools, and user with call pulses and heat links. */
export function AgentGraph({
  nodes,
  calls = [],
  edges = [],
  now: fixedNow,
  heatWindow = 20_000,
  onSelect,
  height = 340,
  title = "Agent graph",
  headingLevel = 3,
  className,
}: AgentGraphProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const live = useNow(fixedNow === undefined);
  const now = fixedNow ?? live ?? Math.max(Date.now(), ...calls.map((c) => c.at));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const layout = useMemo(() => {
    const w = 600;
    const h = height;
    const cxPos = w / 2;
    const cyPos = h / 2;
    const agents = nodes.filter((n) => n.kind === "agent");
    const lead = agents.find((a) => a.lead) ?? agents[0];
    const subAgents = agents.filter((a) => a !== lead);
    const outer = nodes.filter((n) => n.kind !== "agent");

    const pos = new Map<string, { x: number; y: number }>();
    if (lead) pos.set(lead.id, { x: cxPos, y: cyPos });
    const innerR = Math.min(w, h) * 0.24;
    subAgents.forEach((a, i) => {
      const ang = (i / Math.max(1, subAgents.length)) * Math.PI * 2 - Math.PI / 2;
      pos.set(a.id, { x: cxPos + Math.cos(ang) * innerR, y: cyPos + Math.sin(ang) * innerR });
    });
    const outerR = Math.min(w, h) * 0.42;
    outer.forEach((o, i) => {
      const ang = (i / Math.max(1, outer.length)) * Math.PI * 2 - Math.PI / 3;
      pos.set(o.id, { x: cxPos + Math.cos(ang) * outerR, y: cyPos + Math.sin(ang) * outerR });
    });
    return { w, h, pos };
  }, [nodes, height]);

  const linkPairs = useMemo(() => {
    const map = new Map<string, { from: string; to: string; recentCount: number; hasError: boolean; active: boolean }>();
    const addKey = (a: string, b: string) => (a < b ? `${a}::${b}` : `${b}::${a}`);
    for (const [a, b] of edges) {
      if (layout.pos.has(a) && layout.pos.has(b)) {
        map.set(addKey(a, b), { from: a, to: b, recentCount: 0, hasError: false, active: false });
      }
    }
    for (const c of calls) {
      if (!layout.pos.has(c.from) || !layout.pos.has(c.to)) continue;
      const key = addKey(c.from, c.to);
      const prev = map.get(key) ?? { from: c.from, to: c.to, recentCount: 0, hasError: false, active: false };
      if (now - c.at <= heatWindow) prev.recentCount += 1;
      if (c.status === "error") prev.hasError = true;
      if (c.status === "pending" || now - c.at < 1500) prev.active = true;
      map.set(key, prev);
    }
    return Array.from(map.values());
  }, [edges, calls, layout.pos, now, heatWindow]);

  const maxHeat = Math.max(1, ...linkPairs.map((l) => l.recentCount));
  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;
  const waitingNodes = nodes.filter((n) => n.status === "waiting");
  const errorNodes = nodes.filter((n) => n.status === "error");
  const totalCost = nodes.reduce((s, n) => s + (n.cost ?? 0), 0);

  const activeHighlight = focusedId ?? selectedId;
  const neighborIds = useMemo(() => {
    if (!activeHighlight) return null;
    const set = new Set<string>([activeHighlight]);
    for (const l of linkPairs) {
      if (l.from === activeHighlight) set.add(l.to);
      if (l.to === activeHighlight) set.add(l.from);
    }
    return set;
  }, [activeHighlight, linkPairs]);

  const selectNode = (node: GraphNode | null) => {
    const next = node && selectedId === node.id ? null : node;
    setSelectedId(next?.id ?? null);
    onSelect?.(next);
  };

  useEffect(() => {
    if (selectedNode) closeRef.current?.focus();
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      className={cx("cf-card cf-agraph", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selectedId) {
          e.preventDefault();
          const prev = selectedId;
          selectNode(null);
          nodeRefs.current[prev]?.focus();
        }
      }}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {totalCost > 0 && <span className="cf-time">${totalCost.toFixed(2)}</span>}
        </div>
        <div className="cf-int-head" role="status" aria-live="polite">
          {waitingNodes.map((n) => (
            <button key={n.id} type="button" className="cf-agraph-chip" data-tone="warning" onClick={() => selectNode(n)}>
              Needs you: {n.short ?? n.name}
            </button>
          ))}
          {errorNodes.map((n) => (
            <button key={n.id} type="button" className="cf-agraph-chip" data-tone="danger" onClick={() => selectNode(n)}>
              Failed: {n.short ?? n.name}
            </button>
          ))}
        </div>
      </header>

      {nodes.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No nodes" /></div>
      ) : (
        <div className="cf-agraph-stage" style={{ minHeight: height }}>
          <svg viewBox={`0 0 ${layout.w} ${layout.h}`} className="cf-agraph-svg" aria-hidden="true">
            {linkPairs.map((l) => {
              const p1 = layout.pos.get(l.from)!;
              const p2 = layout.pos.get(l.to)!;
              const dim = neighborIds && (!neighborIds.has(l.from) || !neighborIds.has(l.to));
              const sw = 1.25 + (l.recentCount / maxHeat) * 2.75;
              return (
                <line
                  key={`${l.from}-${l.to}`}
                  x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                  strokeWidth={sw}
                  className="cf-agraph-link"
                  data-active={l.active || undefined}
                  data-error={l.hasError || undefined}
                  data-dim={dim || undefined}
                />
              );
            })}
          </svg>

          {nodes.map((node) => {
            const pt = layout.pos.get(node.id) ?? { x: layout.w / 2, y: layout.h / 2 };
            const recentOut = calls.filter((c) => c.from === node.id && now - c.at <= 60_000).length;
            const dim = neighborIds && !neighborIds.has(node.id);
            const statusText = node.status === "waiting" ? "Needs you" : node.status === "error" ? "Failed" : node.status === "working" ? "Working" : node.status === "done" ? "Done" : "Idle";
            return (
              <button
                key={node.id}
                ref={(el) => { nodeRefs.current[node.id] = el; }}
                type="button"
                className="cf-agraph-node"
                data-kind={node.kind}
                data-status={node.status ?? "idle"}
                data-lead={node.lead || undefined}
                data-dim={dim || undefined}
                aria-expanded={selectedId === node.id}
                aria-label={`${node.name}, ${node.kind}, ${statusText}${node.doing ? `, ${node.doing}` : ""}, ${recentOut} calls in last minute`}
                style={{ left: `${(pt.x / layout.w) * 100}%`, top: `${(pt.y / layout.h) * 100}%` }}
                onFocus={() => setFocusedId(node.id)}
                onBlur={() => setFocusedId((cur) => (cur === node.id ? null : cur))}
                onClick={() => selectNode(node)}
              >
                <span className="cf-agraph-avatar" aria-hidden="true">
                  {node.icon ?? <Avatar name={node.name} kind={node.kind === "user" ? "person" : "agent"} size={24} decorative />}
                </span>
                <span className="cf-agraph-name">{node.name}</span>
                {node.detail && <span className="cf-muted cf-agraph-detail">{node.detail}</span>}
                {(node.status === "waiting" || node.status === "error") && (
                  <Badge tone={node.status === "waiting" ? "warning" : "danger"}>{statusText}</Badge>
                )}
              </button>
            );
          })}

          {selectedNode && (
            <div role="dialog" aria-label={selectedNode.name} className="cf-agraph-card">
              <div className="cf-int-head">
                <strong>{selectedNode.name}</strong>
                {selectedNode.status && (
                  <Badge tone={selectedNode.status === "waiting" ? "warning" : selectedNode.status === "error" ? "danger" : selectedNode.status === "working" ? "accent" : "neutral"}>
                    {selectedNode.status === "waiting" ? "Needs you" : selectedNode.status}
                  </Badge>
                )}
                <Button
                  ref={closeRef}
                  size="sm"
                  variant="ghost"
                  aria-label="Close node details"
                  onClick={() => {
                    const prev = selectedNode.id;
                    selectNode(null);
                    nodeRefs.current[prev]?.focus();
                  }}
                >
                  Close
                </Button>
              </div>
              {selectedNode.detail && <p className="cf-muted">{selectedNode.detail}</p>}
              {selectedNode.doing && <p>{selectedNode.doing}</p>}
              {selectedNode.cost !== undefined && <p className="cf-time">Cost: ${selectedNode.cost.toFixed(2)}</p>}
            </div>
          )}

          <ul className="cf-sr-only" aria-label={`${title} summary`}>
            {nodes.map((n) => {
              const out = calls.filter((c) => c.from === n.id && now - c.at <= 60_000).length;
              return (
                <li key={n.id}>
                  {n.name} ({n.kind}): {n.status ?? "idle"}, {out} recent calls{n.cost !== undefined ? `, $${n.cost.toFixed(2)}` : ""}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export interface AccessToolCall {
  id: string;
  status: "queued" | "running" | "waiting" | "done" | "failed";
  input: unknown;
  output?: unknown;
  error?: string;
  at?: number;
  duration?: number;
  replay?: boolean;
}

export interface AccessTool {
  id: string;
  name: string;
  icon?: ReactNode;
  description?: string;
}

export interface AccessAgentTool {
  id: string;
  calls?: AccessToolCall[];
}

export interface AccessMapAgent {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
  status: "queued" | "running" | "waiting" | "done" | "failed";
  task?: string;
  tools: AccessAgentTool[];
}

export interface ToolAccessMapProps {
  agents: AccessMapAgent[];
  tools?: AccessTool[];
  agent?: string;
  defaultAgent?: string;
  onAgentChange?: (id: string) => void;
  onReplay?: (call: AccessToolCall, input: unknown, tool: AccessTool, agent: AccessMapAgent) => void;
  formatTime?: (ms: number) => string;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function fmtAccessSec(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Hub-and-spoke tool permissions & live calls per agent, with inspect & replay drawer. */
export function ToolAccessMap({
  agents,
  tools: toolsProp,
  agent: controlledAgent,
  defaultAgent,
  onAgentChange,
  onReplay,
  formatTime = fmtAccessSec,
  title = "Tool access",
  headingLevel = 3,
  className,
}: ToolAccessMapProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [activeAgentId, setActiveAgentId] = useControlled(
    controlledAgent,
    defaultAgent ?? agents[0]?.id ?? "",
    onAgentChange,
  );
  const [openToolId, setOpenToolId] = useState<string | null>(null);
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [draftInput, setDraftInput] = useState<string>("");
  const toolBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const allTools = useMemo<AccessTool[]>(() => {
    if (toolsProp) return toolsProp;
    const seen = new Map<string, AccessTool>();
    for (const a of agents) {
      for (const t of a.tools) {
        if (!seen.has(t.id)) seen.set(t.id, { id: t.id, name: t.id });
      }
    }
    return Array.from(seen.values());
  }, [toolsProp, agents]);

  const currentAgent = agents.find((a) => a.id === activeAgentId) ?? agents[0];
  const agentToolMap = useMemo(() => {
    const m = new Map<string, AccessToolCall[]>();
    currentAgent?.tools.forEach((t) => m.set(t.id, t.calls ?? []));
    return m;
  }, [currentAgent]);

  const runningCount = currentAgent
    ? currentAgent.tools.reduce((s, t) => s + (t.calls?.filter((c) => c.status === "running").length ?? 0), 0)
    : 0;
  const failedCount = currentAgent
    ? currentAgent.tools.reduce((s, t) => s + (t.calls?.filter((c) => c.status === "failed").length ?? 0), 0)
    : 0;

  const openTool = openToolId ? allTools.find((t) => t.id === openToolId) ?? null : null;
  const openCalls = openTool ? agentToolMap.get(openTool.id) ?? [] : [];
  const activeCall = openCalls.find((c) => c.id === selectedCallId) ?? openCalls[0] ?? null;

  const openToolInspector = (tool: AccessTool) => {
    const calls = agentToolMap.get(tool.id) ?? [];
    setOpenToolId(tool.id);
    const first = calls[0] ?? null;
    setSelectedCallId(first?.id ?? null);
    setDraftInput(first ? (typeof first.input === "string" ? first.input : JSON.stringify(first.input, null, 2)) : "");
  };

  const selectCall = (c: AccessToolCall) => {
    setSelectedCallId(c.id);
    setDraftInput(typeof c.input === "string" ? c.input : JSON.stringify(c.input, null, 2));
  };

  const triggerReplay = () => {
    if (!activeCall || !openTool || !currentAgent || !onReplay) return;
    let parsed: unknown = draftInput;
    if (typeof activeCall.input !== "string") {
      try {
        parsed = JSON.parse(draftInput);
      } catch {
        parsed = draftInput;
      }
    }
    onReplay(activeCall, parsed, openTool, currentAgent);
  };

  const half = Math.ceil(allTools.length / 2);
  const leftTools = allTools.slice(0, half);
  const rightTools = allTools.slice(half);

  const renderToolCard = (tool: AccessTool) => {
    const hasAccess = agentToolMap.has(tool.id);
    const calls = agentToolMap.get(tool.id) ?? [];
    const hasRunning = calls.some((c) => c.status === "running");
    const hasFailed = calls.some((c) => c.status === "failed");
    const statusText = !hasAccess ? "No access" : calls.length === 0 ? "Not used yet" : hasRunning ? "Running" : hasFailed ? "Failed" : `${calls.length} calls`;
    return (
      <button
        key={tool.id}
        ref={(el) => { toolBtnRefs.current[tool.id] = el; }}
        type="button"
        className="cf-tmap-tool"
        data-access={hasAccess}
        data-running={hasRunning || undefined}
        data-failed={hasFailed || undefined}
        disabled={!hasAccess}
        aria-expanded={openToolId === tool.id}
        aria-label={`${tool.name}, ${statusText}${hasAccess && calls.length > 0 ? `, ${calls.length} calls` : ""}`}
        onClick={() => openToolInspector(tool)}
      >
        <span className="cf-int-head">
          {tool.icon && <span className="cf-tmap-ico" aria-hidden="true">{tool.icon}</span>}
          <strong>{tool.name}</strong>
        </span>
        <Badge tone={!hasAccess ? "neutral" : hasFailed ? "danger" : hasRunning ? "accent" : calls.length > 0 ? "success" : "neutral"}>
          {statusText}
        </Badge>
      </button>
    );
  };

  return (
    <section className={cx("cf-card cf-tmap", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-int-head" role="status" aria-live="polite">
          {runningCount > 0 && <Badge tone="accent" dot="live">{runningCount} running</Badge>}
          {failedCount > 0 && <Badge tone="danger">{failedCount} failed</Badge>}
          <span className="cf-muted">{currentAgent ? `${currentAgent.tools.length}/${allTools.length} tools` : ""}</span>
        </div>
      </header>

      {agents.length > 1 && (
        <div role="tablist" aria-label="Agents" className="cf-tmap-tabs">
          {agents.map((ag, idx) => (
            <button
              key={ag.id}
              type="button"
              role="tab"
              aria-selected={ag.id === currentAgent?.id}
              tabIndex={ag.id === currentAgent?.id ? 0 : -1}
              className="cf-tmap-tab"
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  const next = agents[(idx + 1) % agents.length]!;
                  setActiveAgentId(next.id);
                  setOpenToolId(null);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  const prev = agents[(idx - 1 + agents.length) % agents.length]!;
                  setActiveAgentId(prev.id);
                  setOpenToolId(null);
                }
              }}
              onClick={() => {
                setActiveAgentId(ag.id);
                setOpenToolId(null);
              }}
            >
              {ag.name}
            </button>
          ))}
        </div>
      )}

      {!currentAgent ? (
        <div className="cf-card-body"><EmptyState title="No agent selected" /></div>
      ) : openTool ? (
        <div
          className="cf-tmap-calls"
          role="region"
          aria-label={`${openTool.name} calls for ${currentAgent.name}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              const prevId = openTool.id;
              setOpenToolId(null);
              toolBtnRefs.current[prevId]?.focus();
            }
          }}
        >
          <div className="cf-tmap-calls-head">
            <div className="cf-int-head">
              <strong>{openTool.name}</strong>
              <span className="cf-muted">{openCalls.length} calls</span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const prevId = openTool.id;
                setOpenToolId(null);
                toolBtnRefs.current[prevId]?.focus();
              }}
            >
              Back to map
            </Button>
          </div>
          {openCalls.length === 0 ? (
            <EmptyState title="Not used yet" />
          ) : (
            <div className="cf-tmap-split">
              <ul className="cf-tmap-call-list" aria-label="Calls">
                {openCalls.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="cf-tmap-call-btn"
                      aria-current={activeCall?.id === c.id ? "true" : undefined}
                      onClick={() => selectCall(c)}
                    >
                      <Badge tone={c.status === "failed" ? "danger" : c.status === "running" ? "accent" : c.status === "waiting" ? "warning" : "success"}>
                        {c.status}
                      </Badge>
                      {c.at !== undefined && <span className="cf-time">{formatTime(c.at)}</span>}
                      {c.duration !== undefined && <span className="cf-muted">{formatDuration(c.duration)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {activeCall && (
                <div className="cf-tmap-inspector">
                  <label className="cf-label">
                    <span>Input</span>
                    <textarea
                      className="cf-textarea cf-mono"
                      rows={4}
                      value={draftInput}
                      onChange={(e) => setDraftInput(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          triggerReplay();
                        }
                      }}
                    />
                  </label>
                  {(activeCall.output !== undefined || activeCall.error) && (
                    <pre className="cf-code">{activeCall.error ?? (typeof activeCall.output === "string" ? activeCall.output : JSON.stringify(activeCall.output, null, 2))}</pre>
                  )}
                  {onReplay && (activeCall.replay ?? true) && (
                    <Button size="sm" variant="primary" onClick={triggerReplay}>Replay</Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div role="tabpanel" aria-label={`Tools for ${currentAgent.name}`} className="cf-tmap-map">
          <div className="cf-tmap-col">{leftTools.map(renderToolCard)}</div>
          <div className="cf-tmap-center">
            {currentAgent.avatar ?? <Avatar name={currentAgent.name} kind="agent" size={28} decorative />}
            <strong>{currentAgent.name}</strong>
            {currentAgent.model && <span className="cf-muted">{currentAgent.model}</span>}
            {currentAgent.task && <span className="cf-muted">{currentAgent.task}</span>}
            <Badge tone={currentAgent.status === "failed" ? "danger" : currentAgent.status === "waiting" ? "warning" : currentAgent.status === "running" ? "accent" : "success"}>
              {currentAgent.status === "waiting" ? "Needs you" : currentAgent.status}
            </Badge>
          </div>
          <div className="cf-tmap-col">{rightTools.map(renderToolCard)}</div>
        </div>
      )}
    </section>
  );
}

export interface OverlapPerson {
  id: string;
  name: string;
  note?: string;
}

export interface OverlapSide {
  personId: string;
  agentName: string;
  harness?: string;
}

export interface OverlapConflict {
  id: string;
  label: string;
  title: string;
  severity: "high" | "medium" | "low";
  sides: OverlapSide[];
}

export interface AgentOverlapMapProps {
  people: OverlapPerson[];
  conflicts: OverlapConflict[];
  harnesses?: Record<string, { name?: string; logo?: ReactNode }>;
  selectedConflictId?: string | null;
  selectedPersonId?: string | null;
  highlightedConflictId?: string | null;
  onSelectConflict?: (id: string | null) => void;
  onSelectPerson?: (id: string | null) => void;
  onHighlightConflict?: (id: string | null) => void;
  height?: number;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Shows where different people's AI agents collide on shared work, ranked by severity. */
export function AgentOverlapMap({
  people,
  conflicts,
  harnesses = {},
  selectedConflictId: controlledConflictId,
  selectedPersonId: controlledPersonId,
  highlightedConflictId: controlledHighlightId,
  onSelectConflict,
  onSelectPerson,
  onHighlightConflict,
  height = 240,
  title = "Agent overlaps",
  headingLevel = 3,
  className,
}: AgentOverlapMapProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [selConflict, setSelConflict] = useControlled<string | null>(controlledConflictId, null, onSelectConflict);
  const [selPerson, setSelPerson] = useControlled<string | null>(controlledPersonId, null, onSelectPerson);
  const [hiConflict, setHiConflict] = useControlled<string | null>(controlledHighlightId, null, onHighlightConflict);

  const peopleMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const validConflicts = useMemo(() => {
    const rank = { high: 0, medium: 1, low: 2 } as const;
    return conflicts
      .map((c) => {
        const seen = new Set<string>();
        const cleanSides = c.sides.filter((s) => {
          if (!peopleMap.has(s.personId)) return false;
          const k = `${s.personId}::${s.agentName}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        return { ...c, sides: cleanSides };
      })
      .filter((c) => c.sides.length > 0)
      .sort((a, b) => rank[a.severity] - rank[b.severity]);
  }, [conflicts, peopleMap]);

  const agentChips = useMemo(() => {
    const map = new Map<string, { key: string; personId: string; personName: string; agentName: string; harness?: string; conflictIds: string[] }>();
    for (const c of validConflicts) {
      for (const s of c.sides) {
        const key = `${s.personId}::${s.agentName}`;
        const cur = map.get(key) ?? {
          key,
          personId: s.personId,
          personName: peopleMap.get(s.personId)!.name,
          agentName: s.agentName,
          harness: s.harness,
          conflictIds: [],
        };
        cur.conflictIds.push(c.id);
        map.set(key, cur);
      }
    }
    return Array.from(map.values());
  }, [validConflicts, peopleMap]);

  const inSyncPeople = people.filter((p) => !validConflicts.some((c) => c.sides.some((s) => s.personId === p.id)));
  const activeConflict = validConflicts.find((c) => c.id === selConflict) ?? null;
  const activePerson = people.find((p) => p.id === selPerson) ?? null;
  const activeHi = hiConflict ?? selConflict;

  const half = Math.ceil(agentChips.length / 2);
  const leftChips = agentChips.slice(0, half);
  const rightChips = agentChips.slice(half);

  const severityLabel = (s: OverlapConflict["severity"]) => (s === "high" ? "High" : s === "medium" ? "Medium" : "Low");

  return (
    <section
      className={cx("cf-card cf-overlap", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setSelConflict(null);
          setSelPerson(null);
        }
      }}
    >
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {validConflicts.length > 0 && (
          <div className="cf-int-head">
            <Badge tone="danger">{validConflicts.filter((c) => c.severity === "high").length} high</Badge>
            <Badge tone="warning">{validConflicts.filter((c) => c.severity === "medium").length} medium</Badge>
            <Badge tone="neutral">{validConflicts.filter((c) => c.severity === "low").length} low</Badge>
          </div>
        )}
      </header>

      {validConflicts.length === 0 ? (
        <div className="cf-card-body">
          <EmptyState title="No overlaps right now" description={inSyncPeople.length > 0 ? "Everyone’s agents are in sync." : undefined} />
        </div>
      ) : (
        <div className="cf-overlap-body" style={{ minHeight: height }}>
          <div className="cf-overlap-col">
            {leftChips.map((chip) => {
              const isDim = activeHi !== null && !chip.conflictIds.includes(activeHi);
              const harnessInfo = chip.harness ? harnesses[chip.harness] : undefined;
              return (
                <button
                  key={chip.key}
                  type="button"
                  className="cf-overlap-chip"
                  data-dim={isDim || undefined}
                  aria-expanded={selPerson === chip.personId}
                  aria-label={`${chip.personName}’s ${chip.agentName}, ${chip.conflictIds.length} ${chip.conflictIds.length === 1 ? "overlap" : "overlaps"}`}
                  onClick={() => {
                    setSelConflict(null);
                    setSelPerson(selPerson === chip.personId ? null : chip.personId);
                  }}
                >
                  <Avatar name={chip.personName} kind="person" size={20} decorative />
                  <span className="cf-fold-text">
                    <strong>{chip.personName}</strong>
                    <span className="cf-muted">
                      {harnessInfo?.logo}
                      {chip.agentName}
                    </span>
                  </span>
                  <Badge tone="neutral">{chip.conflictIds.length}</Badge>
                </button>
              );
            })}
          </div>

          <div className="cf-overlap-center" role="list" aria-label="Conflicts">
            {validConflicts.map((c) => {
              const isDim = activeHi !== null && activeHi !== c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="listitem"
                  className="cf-overlap-badge"
                  data-severity={c.severity}
                  data-dim={isDim || undefined}
                  aria-expanded={selConflict === c.id}
                  aria-label={`${c.label}: ${c.title}, ${severityLabel(c.severity)} severity`}
                  onMouseEnter={() => setHiConflict(c.id)}
                  onMouseLeave={() => setHiConflict(null)}
                  onFocus={() => setHiConflict(c.id)}
                  onBlur={() => setHiConflict(null)}
                  onClick={() => {
                    setSelPerson(null);
                    setSelConflict(selConflict === c.id ? null : c.id);
                  }}
                >
                  <Badge tone={c.severity === "high" ? "danger" : c.severity === "medium" ? "warning" : "neutral"}>
                    {severityLabel(c.severity)}
                  </Badge>
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>

          <div className="cf-overlap-col">
            {rightChips.map((chip) => {
              const isDim = activeHi !== null && !chip.conflictIds.includes(activeHi);
              const harnessInfo = chip.harness ? harnesses[chip.harness] : undefined;
              return (
                <button
                  key={chip.key}
                  type="button"
                  className="cf-overlap-chip"
                  data-dim={isDim || undefined}
                  aria-expanded={selPerson === chip.personId}
                  aria-label={`${chip.personName}’s ${chip.agentName}, ${chip.conflictIds.length} ${chip.conflictIds.length === 1 ? "overlap" : "overlaps"}`}
                  onClick={() => {
                    setSelConflict(null);
                    setSelPerson(selPerson === chip.personId ? null : chip.personId);
                  }}
                >
                  <Avatar name={chip.personName} kind="person" size={20} decorative />
                  <span className="cf-fold-text">
                    <strong>{chip.personName}</strong>
                    <span className="cf-muted">
                      {harnessInfo?.logo}
                      {chip.agentName}
                    </span>
                  </span>
                  <Badge tone="neutral">{chip.conflictIds.length}</Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(activeConflict || activePerson) && (
        <div className="cf-overlap-detail" role="region" aria-label={activeConflict?.title ?? activePerson?.name}>
          {activeConflict && (
            <>
              <div className="cf-int-head">
                <Badge tone={activeConflict.severity === "high" ? "danger" : activeConflict.severity === "medium" ? "warning" : "neutral"}>
                  {severityLabel(activeConflict.severity)}
                </Badge>
                <strong>{activeConflict.label}</strong>
              </div>
              <p>{activeConflict.title}</p>
              <p className="cf-muted">
                Involves {activeConflict.sides.map((s) => `${peopleMap.get(s.personId)?.name ?? s.personId} (${s.agentName})`).join(", ")}
              </p>
            </>
          )}
          {activePerson && (
            <>
              <strong>{activePerson.name}</strong>
              {activePerson.note && <p className="cf-muted">{activePerson.note}</p>}
            </>
          )}
        </div>
      )}

      {inSyncPeople.length > 0 && validConflicts.length > 0 && (
        <footer className="cf-card-foot">
          <span className="cf-muted">In sync: {inSyncPeople.map((p) => p.name).join(", ")}</span>
        </footer>
      )}
    </section>
  );
}
