"use client";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export type BoardAgentStatus = "working" | "running" | "idle" | "waiting" | "failed" | "done";

export interface BoardLead {
  id: string;
  name: string;
  logo?: ReactNode;
  tone?: string;
  /** Ids of agents this lead dispatches work to. */
  agents: string[];
}

export interface BoardAgent {
  id: string;
  name: string;
  logo?: ReactNode;
  /** CSS color or named palette key ("blue" | "purple" | "teal" | "orange" | "pink") for lines and sparks. */
  tone?: string;
  status?: BoardAgentStatus;
}

export interface BoardProjectNeed {
  agent?: string;
  text: string;
}

export interface BoardProject {
  id: string;
  name: string;
  /** Repository, workspace, or system name shown quietly under/beside the project. */
  source?: string;
  /** Flags the project in red as needing human sign-off. */
  needs?: BoardProjectNeed;
}

export interface BoardOutput {
  id: string;
  name: string;
  icon?: ReactNode;
}

export interface BoardDestination {
  id: string;
  name: string;
  icon?: ReactNode;
  /** Output ids that flow into this destination. */
  from: string[];
}

export interface BoardUpdate {
  id: string;
  agent: string;
  project: string;
  text: string;
  output?: string;
  /** Short reference such as "#604" or "v2.4". */
  ref?: string;
}

export type BoardOpenTarget =
  | { kind: "lead"; id: string; item: BoardLead }
  | { kind: "agent"; id: string; item: BoardAgent }
  | { kind: "project"; id: string; item: BoardProject }
  | { kind: "output"; id: string; item: BoardOutput }
  | { kind: "destination"; id: string; item: BoardDestination };

export interface AgentBoardProps {
  /** Top row of agents. */
  agents: BoardAgent[];
  /** Middle row of projects. */
  projects: BoardProject[];
  /** Optional bottom row of outputs; omit for a two-row board. */
  outputs?: BoardOutput[];
  /** Optional row above agents showing leads who hand them work. */
  leads?: BoardLead[];
  /** Optional row below outputs showing final destinations. */
  destinations?: BoardDestination[];
  /** Chronological updates (oldest first) driving links, sparks, counts and activity bars. */
  updates?: BoardUpdate[];
  /** Called when Review is pressed on a project flagged with `needs`. */
  onReview?: (project: BoardProject) => void;
  /** Makes every card interactive via click, Enter or Space. */
  onOpen?: (target: BoardOpenTarget) => void;
  /** Controlled highlighted card id — isolates its connected cards and lines. */
  highlight?: string | null;
  /** Initial highlighted card id when uncontrolled. */
  defaultHighlight?: string | null;
  /** Fired on pointer hover or keyboard focus of a card (null on leave/blur). */
  onHighlight?: (id: string | null) => void;
  /** Optional heading shown in the board header. */
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const DEFAULT_PALETTE = [
  "#0b63c4", // blue
  "#7c3aed", // purple
  "#0d9488", // teal
  "#d97706", // orange
  "#db2777", // pink
];

const NAMED_TONES: Record<string, string> = {
  blue: "#0b63c4",
  accent: "var(--cf-accent)",
  purple: "#7c3aed",
  violet: "#7c3aed",
  teal: "#0d9488",
  green: "var(--cf-success)",
  success: "var(--cf-success)",
  orange: "#d97706",
  amber: "var(--cf-warning)",
  warning: "var(--cf-warning)",
  pink: "#db2777",
  red: "var(--cf-danger)",
  danger: "var(--cf-danger)",
};

function resolveTone(tone: string | undefined, index: number): string {
  if (!tone) return DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]!;
  return NAMED_TONES[tone] ?? tone;
}

function BoardPixelMark({ seed, color, working }: { seed: string; color: string; working?: boolean }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      if (((hash >> (row * 2 + col)) & 1) === 1) {
        cells.push(row * 4 + col, row * 4 + (3 - col));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span
      className={cx("cf-board-mark", working && "cf-board-mark-working")}
      style={{ "--cf-board-tone": color } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width="14" height="14">
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.9" height="0.9" rx="0.16" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

interface BoardLink {
  key: string;
  fromId: string;
  toId: string;
  color: string;
  weight: number;
  nodes: string[];
}

interface MeasuredLine {
  link: BoardLink;
  d: string;
}

interface ActiveSpark {
  key: string;
  d: string;
  color: string;
}

function verticalBezier(x1: number, y1: number, x2: number, y2: number): string {
  const dy = Math.max(20, (y2 - y1) * 0.52);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

// One shared list: a new default on every render would measure and set state without end.
const NONE: never[] = [];

/** Stacked overview of leads, agents, projects, outputs and destinations connected by live update sparks. */
export function AgentBoard({
  agents,
  projects,
  outputs = NONE,
  leads = NONE,
  destinations = NONE,
  updates = NONE,
  onReview,
  onOpen,
  highlight,
  defaultHighlight = null,
  onHighlight,
  title,
  headingLevel = 3,
  className,
}: AgentBoardProps) {
  const [activeHighlight, setActiveHighlight] = useControlled<string | null>(
    highlight,
    defaultHighlight,
    onHighlight,
  );
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [stageSize, setStageSize] = useState({ width: 760, height: 360 });
  const [measuredLines, setMeasuredLines] = useState<MeasuredLine[]>([]);

  // Track seen update ids so only updates added after initial mount emit sparks and live announcements.
  const seenUpdatesRef = useRef<Set<string> | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [sparks, setSparks] = useState<ActiveSpark[]>([]);
  const [recentTargets, setRecentTargets] = useState<Set<string>>(() => new Set());

  const agentColors = useMemo(() => {
    const map = new Map<string, string>();
    agents.forEach((a, i) => map.set(a.id, resolveTone(a.tone, i)));
    leads.forEach((l, i) => map.set(l.id, resolveTone(l.tone, i)));
    return map;
  }, [agents, leads]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  // Aggregate counts, latest update, and activity bar series per card.
  const stats = useMemo(() => {
    const agentCounts = new Map<string, number>();
    const agentLast = new Map<string, BoardUpdate>();
    const projectCounts = new Map<string, number>();
    const projectLast = new Map<string, BoardUpdate>();
    const projectBars = new Map<string, { id: string; color: string }[]>();
    const outputCounts = new Map<string, number>();
    const outputLast = new Map<string, BoardUpdate>();
    const outputBars = new Map<string, { id: string; color: string }[]>();
    const destinationCounts = new Map<string, number>();
    const destinationLast = new Map<string, BoardUpdate>();

    const destByOutput = new Map<string, BoardDestination[]>();
    for (const dest of destinations) {
      for (const outId of dest.from) {
        const list = destByOutput.get(outId) ?? [];
        list.push(dest);
        destByOutput.set(outId, list);
      }
    }

    for (const upd of updates) {
      const color = agentColors.get(upd.agent) ?? DEFAULT_PALETTE[0]!;
      agentCounts.set(upd.agent, (agentCounts.get(upd.agent) ?? 0) + 1);
      agentLast.set(upd.agent, upd);

      projectCounts.set(upd.project, (projectCounts.get(upd.project) ?? 0) + 1);
      projectLast.set(upd.project, upd);
      const pBars = projectBars.get(upd.project) ?? [];
      pBars.push({ id: upd.id, color });
      projectBars.set(upd.project, pBars.slice(-10));

      if (upd.output) {
        outputCounts.set(upd.output, (outputCounts.get(upd.output) ?? 0) + 1);
        outputLast.set(upd.output, upd);
        const oBars = outputBars.get(upd.output) ?? [];
        oBars.push({ id: upd.id, color });
        outputBars.set(upd.output, oBars.slice(-10));

        for (const dest of destByOutput.get(upd.output) ?? []) {
          destinationCounts.set(dest.id, (destinationCounts.get(dest.id) ?? 0) + 1);
          destinationLast.set(dest.id, upd);
        }
      }
    }

    return {
      agentCounts,
      agentLast,
      projectCounts,
      projectLast,
      projectBars,
      outputCounts,
      outputLast,
      outputBars,
      destinationCounts,
      destinationLast,
    };
  }, [updates, agentColors, destinations]);

  // Logical edges derived from leads, updates, and destinations.
  const links = useMemo<BoardLink[]>(() => {
    const map = new Map<string, BoardLink>();

    const addEdge = (fromId: string, toId: string, color: string, chain: string[]) => {
      const key = `${fromId}->${toId}`;
      const existing = map.get(key);
      if (existing) {
        existing.weight += 1;
        for (const id of chain) {
          if (!existing.nodes.includes(id)) existing.nodes.push(id);
        }
      } else {
        map.set(key, { key, fromId, toId, color, weight: 1, nodes: [...chain] });
      }
    };

    const leadByAgent = new Map<string, BoardLead[]>();
    for (const lead of leads) {
      const leadColor = agentColors.get(lead.id) ?? DEFAULT_PALETTE[0]!;
      for (const agentId of lead.agents) {
        if (!agentById.has(agentId)) continue;
        addEdge(lead.id, agentId, leadColor, [lead.id, agentId]);
        const list = leadByAgent.get(agentId) ?? [];
        list.push(lead);
        leadByAgent.set(agentId, list);
      }
    }

    const destByOutput = new Map<string, BoardDestination[]>();
    for (const dest of destinations) {
      for (const outId of dest.from) {
        const list = destByOutput.get(outId) ?? [];
        list.push(dest);
        destByOutput.set(outId, list);
      }
    }

    const hasOutputs = outputs.length > 0;
    const outputSet = new Set(outputs.map((o) => o.id));

    for (const upd of updates) {
      if (!agentById.has(upd.agent) || !projectById.has(upd.project)) continue;
      const color = agentColors.get(upd.agent) ?? DEFAULT_PALETTE[0]!;
      const agentLeads = (leadByAgent.get(upd.agent) ?? []).map((l) => l.id);
      const validOut = hasOutputs && upd.output && outputSet.has(upd.output) ? upd.output : undefined;
      const outDests = validOut ? (destByOutput.get(validOut) ?? []).map((d) => d.id) : [];
      const chain = [...agentLeads, upd.agent, upd.project, ...(validOut ? [validOut] : []), ...outDests];

      for (const lid of agentLeads) {
        addEdge(lid, upd.agent, agentColors.get(lid) ?? color, chain);
      }
      addEdge(upd.agent, upd.project, color, chain);
      if (validOut) {
        addEdge(upd.project, validOut, color, chain);
        for (const did of outDests) {
          addEdge(validOut, did, color, chain);
        }
      }
    }

    for (const dest of destinations) {
      for (const outId of dest.from) {
        if (outputSet.has(outId) && !map.has(`${outId}->${dest.id}`)) {
          addEdge(outId, dest.id, "var(--cf-line-strong)", [outId, dest.id]);
        }
      }
    }

    return [...map.values()];
  }, [leads, agents, outputs, destinations, updates, agentColors, agentById, projectById]);

  // Connected card & link sets when `activeHighlight` is set.
  const highlightGraph = useMemo(() => {
    if (!activeHighlight) return null;
    const keepCards = new Set<string>([activeHighlight]);
    const keepLinks = new Set<string>();

    // Keep chains that pass through the highlighted card so an agent highlights its projects and outputs.
    for (const link of links) {
      if (link.fromId === activeHighlight || link.toId === activeHighlight || link.nodes.includes(activeHighlight)) {
        // Check if this link is along a path containing activeHighlight.
        const idx = link.nodes.indexOf(activeHighlight);
        const fIdx = link.nodes.indexOf(link.fromId);
        const tIdx = link.nodes.indexOf(link.toId);
        if (link.fromId === activeHighlight || link.toId === activeHighlight || (idx !== -1 && fIdx !== -1 && tIdx !== -1)) {
          keepLinks.add(link.key);
          keepCards.add(link.fromId);
          keepCards.add(link.toId);
        }
      }
    }

    return { keepCards, keepLinks };
  }, [activeHighlight, links]);

  const measureGeometry = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) return;

    setStageSize({ width: stageRect.width, height: stageRect.height });

    const lines: MeasuredLine[] = [];
    for (const link of links) {
      const fromEl = cardRefs.current.get(link.fromId);
      const toEl = cardRefs.current.get(link.toId);
      if (!fromEl || !toEl) continue;
      const r1 = fromEl.getBoundingClientRect();
      const r2 = toEl.getBoundingClientRect();
      if (r1.width === 0 && r2.width === 0) continue;
      const x1 = r1.left - stageRect.left + r1.width / 2;
      const y1 = r1.bottom - stageRect.top;
      const x2 = r2.left - stageRect.left + r2.width / 2;
      const y2 = r2.top - stageRect.top;
      lines.push({ link, d: verticalBezier(x1, y1, x2, y2) });
    }
    setMeasuredLines(lines);
  }, [links]);

  useLayoutEffect(() => {
    measureGeometry();
  }, [measureGeometry, agents.length, projects.length, outputs.length, leads.length, destinations.length]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureGeometry());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measureGeometry]);

  // Detect newly arrived updates after initial mount for sparks + screen-reader announcements.
  useEffect(() => {
    if (seenUpdatesRef.current === null) {
      seenUpdatesRef.current = new Set(updates.map((u) => u.id));
      return;
    }

    const newlyAdded: BoardUpdate[] = [];
    for (const u of updates) {
      if (!seenUpdatesRef.current.has(u.id)) {
        seenUpdatesRef.current.add(u.id);
        newlyAdded.push(u);
      }
    }
    if (newlyAdded.length === 0) return;

    const latest = newlyAdded[newlyAdded.length - 1]!;
    const agentName = agentById.get(latest.agent)?.name ?? latest.agent;
    const projectName = projectById.get(latest.project)?.name ?? latest.project;
    setAnnouncement(`${agentName}: ${latest.text} in ${projectName}`);

    const touched = new Set<string>();
    const newSparks: ActiveSpark[] = [];
    const stage = stageRef.current;
    const stageRect = stage?.getBoundingClientRect();

    for (const u of newlyAdded) {
      touched.add(u.project);
      if (u.output) touched.add(u.output);
      const color = agentColors.get(u.agent) ?? DEFAULT_PALETTE[0]!;

      if (stageRect && stageRect.width > 0) {
        const leadForAgent = leads.find((l) => l.agents.includes(u.agent));
        const destForOutput = u.output ? destinations.find((d) => d.from.includes(u.output!)) : undefined;
        const stops = [
          leadForAgent?.id,
          u.agent,
          u.project,
          outputs.some((o) => o.id === u.output) ? u.output : undefined,
          destForOutput?.id,
        ].filter((id): id is string => Boolean(id));

        const pts: { topX: number; topY: number; botX: number; botY: number }[] = [];
        for (const id of stops) {
          const el = cardRefs.current.get(id);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          pts.push({
            topX: r.left - stageRect.left + r.width / 2,
            topY: r.top - stageRect.top,
            botX: r.left - stageRect.left + r.width / 2,
            botY: r.bottom - stageRect.top,
          });
        }
        if (pts.length >= 2) {
          let path = `M ${pts[0]!.botX.toFixed(1)} ${pts[0]!.botY.toFixed(1)}`;
          for (let i = 1; i < pts.length; i++) {
            const prev = pts[i - 1]!;
            const curr = pts[i]!;
            const dy = Math.max(18, (curr.topY - prev.botY) * 0.5);
            path += ` C ${prev.botX.toFixed(1)} ${(prev.botY + dy).toFixed(1)}, ${curr.topX.toFixed(1)} ${(curr.topY - dy).toFixed(1)}, ${curr.topX.toFixed(1)} ${curr.topY.toFixed(1)}`;
            if (i < pts.length - 1) {
              path += ` L ${curr.botX.toFixed(1)} ${curr.botY.toFixed(1)}`;
            }
          }
          newSparks.push({ key: `${u.id}-${Date.now()}`, d: path, color });
        }
      }
    }

    setRecentTargets(touched);
    if (newSparks.length > 0) {
      setSparks((prev) => [...prev, ...newSparks]);
    }

    const timer = window.setTimeout(() => {
      setRecentTargets(new Set());
      if (newSparks.length > 0) {
        const sparkKeys = new Set(newSparks.map((s) => s.key));
        setSparks((prev) => prev.filter((s) => !sparkKeys.has(s.key)));
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [updates, agentById, projectById, agentColors, leads, outputs, destinations]);

  const registerCard = (id: string) => (el: HTMLElement | null) => {
    if (el) cardRefs.current.set(id, el);
    else cardRefs.current.delete(id);
  };

  const isDimmedCard = (id: string) => Boolean(highlightGraph && !highlightGraph.keepCards.has(id));
  const isHighlightedCard = (id: string) => Boolean(highlightGraph && highlightGraph.keepCards.has(id));

  const flaggedCount = projects.filter((p) => Boolean(p.needs)).length;
  const workingCount = agents.filter((a) => a.status === "working" || a.status === "running").length;

  return (
    <section
      className={cx("cf-card cf-board", className)}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : "Agent board"}
    >
      {title && (
        <header className="cf-card-head cf-board-head">
          <Heading id={titleId} className="cf-card-title">
            {title}
          </Heading>
          <div className="cf-board-summary">
            {workingCount > 0 && <span className="cf-time">{workingCount} working</span>}
            {flaggedCount > 0 && <Badge tone="danger">{flaggedCount} needs you</Badge>}
            <span className="cf-time">{updates.length} {updates.length === 1 ? "update" : "updates"}</span>
          </div>
        </header>
      )}

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div
        ref={stageRef}
        className="cf-board-stage"
        onMouseLeave={() => setActiveHighlight(null)}
        onBlur={(e) => {
          if (!stageRef.current?.contains(e.relatedTarget as Node | null)) {
            setActiveHighlight(null);
          }
        }}
      >
        <svg
          className="cf-board-svg"
          viewBox={`0 0 ${Math.max(1, stageSize.width)} ${Math.max(1, stageSize.height)}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {measuredLines.map(({ link, d }) => {
            const kept = highlightGraph ? highlightGraph.keepLinks.has(link.key) : false;
            const dimmed = highlightGraph ? !kept : false;
            return (
              <path
                key={link.key}
                d={d}
                className="cf-board-line"
                data-highlighted={kept || undefined}
                data-dimmed={dimmed || undefined}
                style={
                  {
                    "--cf-board-tone": link.color,
                    strokeWidth: kept ? Math.min(2.75, 1.45 + link.weight * 0.2) : Math.min(2.2, 1.15 + link.weight * 0.15),
                  } as CSSProperties
                }
              />
            );
          })}
          {sparks.map((spark) => (
            <path
              key={spark.key}
              d={spark.d}
              pathLength={100}
              className="cf-board-spark"
              style={{ "--cf-board-tone": spark.color } as CSSProperties}
            />
          ))}
        </svg>

        {/* Optional Row 0: Leads */}
        {leads.length > 0 && (
          <ul
            className="cf-board-row cf-board-row-leads"
            aria-label="Leads"
            style={{ "--cf-board-cols": leads.length } as CSSProperties}
          >
            {leads.map((lead, idx) => {
              const color = agentColors.get(lead.id) ?? resolveTone(lead.tone, idx);
              const label = `${lead.name}: leads ${lead.agents.length} ${lead.agents.length === 1 ? "agent" : "agents"}`;
              const dimmed = isDimmedCard(lead.id);
              const active = isHighlightedCard(lead.id);
              const body = (
                <>
                  <div className="cf-board-card-top">
                    {lead.logo ? (
                      <span className="cf-board-logo" aria-hidden="true">{lead.logo}</span>
                    ) : (
                      <BoardPixelMark seed={lead.id} color={color} />
                    )}
                    <span className="cf-board-name" title={lead.name}>{lead.name}</span>
                  </div>
                  <span className="cf-board-sub">
                    {lead.agents.length} {lead.agents.length === 1 ? "agent" : "agents"}
                  </span>
                </>
              );

              return (
                <li key={lead.id} className="cf-board-cell">
                  {onOpen ? (
                    <button
                      ref={registerCard(lead.id)}
                      type="button"
                      className="cf-board-card cf-board-card-btn"
                      aria-label={label}
                      data-dimmed={dimmed || undefined}
                      data-highlighted={active || undefined}
                      onMouseEnter={() => setActiveHighlight(lead.id)}
                      onFocus={() => setActiveHighlight(lead.id)}
                      onClick={() => onOpen({ kind: "lead", id: lead.id, item: lead })}
                    >
                      {body}
                    </button>
                  ) : (
                    <div
                      ref={registerCard(lead.id)}
                      tabIndex={0}
                      role="group"
                      aria-label={label}
                      className="cf-board-card"
                      data-dimmed={dimmed || undefined}
                      data-highlighted={active || undefined}
                      onMouseEnter={() => setActiveHighlight(lead.id)}
                      onFocus={() => setActiveHighlight(lead.id)}
                    >
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Row 1: Agents */}
        <ul
          className="cf-board-row cf-board-row-agents"
          aria-label="Agents"
          style={{ "--cf-board-cols": Math.max(1, agents.length) } as CSSProperties}
        >
          {agents.map((agent, idx) => {
            const color = agentColors.get(agent.id) ?? resolveTone(agent.tone, idx);
            const count = stats.agentCounts.get(agent.id) ?? 0;
            const last = stats.agentLast.get(agent.id);
            const isWorking = agent.status === "working" || agent.status === "running";
            const statusWord = isWorking
              ? "working"
              : agent.status === "waiting"
                ? "needs you"
                : agent.status === "failed"
                  ? "failed"
                  : agent.status === "done"
                    ? "done"
                    : "idle";
            const label = `${agent.name}: ${statusWord}, ${count} ${count === 1 ? "update" : "updates"}`;
            const dimmed = isDimmedCard(agent.id);
            const active = isHighlightedCard(agent.id);

            const body = (
              <>
                <div className="cf-board-card-top">
                  {agent.logo ? (
                    <span className="cf-board-logo" aria-hidden="true">{agent.logo}</span>
                  ) : (
                    <BoardPixelMark seed={agent.id} color={color} working={isWorking} />
                  )}
                  <span className="cf-board-name" title={agent.name}>{agent.name}</span>
                  <span
                    className="cf-board-status-dot"
                    data-status={isWorking ? "working" : agent.status ?? "idle"}
                    aria-hidden="true"
                  />
                </div>
                <div className="cf-board-meta-row">
                  <span className="cf-board-status-text">{statusWord}</span>
                  <span className="cf-time">{count}</span>
                </div>
                {last && (
                  <p className="cf-board-latest" title={last.text}>
                    {last.text}
                  </p>
                )}
              </>
            );

            return (
              <li key={agent.id} className="cf-board-cell">
                {onOpen ? (
                  <button
                    ref={registerCard(agent.id)}
                    type="button"
                    className="cf-board-card cf-board-card-btn"
                    aria-label={label}
                    data-dimmed={dimmed || undefined}
                    data-highlighted={active || undefined}
                    onMouseEnter={() => setActiveHighlight(agent.id)}
                    onFocus={() => setActiveHighlight(agent.id)}
                    onClick={() => onOpen({ kind: "agent", id: agent.id, item: agent })}
                  >
                    {body}
                  </button>
                ) : (
                  <div
                    ref={registerCard(agent.id)}
                    tabIndex={0}
                    role="group"
                    aria-label={label}
                    className="cf-board-card"
                    data-dimmed={dimmed || undefined}
                    data-highlighted={active || undefined}
                    onMouseEnter={() => setActiveHighlight(agent.id)}
                    onFocus={() => setActiveHighlight(agent.id)}
                  >
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {/* Row 2: Projects */}
        <ul
          className="cf-board-row cf-board-row-projects"
          aria-label="Projects"
          style={{ "--cf-board-cols": Math.max(1, projects.length) } as CSSProperties}
        >
          {projects.map((project) => {
            const count = stats.projectCounts.get(project.id) ?? 0;
            const last = stats.projectLast.get(project.id);
            const bars = stats.projectBars.get(project.id) ?? [];
            const flagged = Boolean(project.needs);
            const label = project.needs
              ? `${project.name}, needs you: ${project.needs.text}`
              : `${project.name}: ${count} ${count === 1 ? "update" : "updates"}${last ? `, latest ${last.ref ?? last.text}` : ""}`;
            const dimmed = isDimmedCard(project.id);
            const active = isHighlightedCard(project.id);
            const landed = recentTargets.has(project.id);

            const mainContent = (
              <>
                <div className="cf-board-card-top">
                  <span className="cf-board-name" title={project.name}>{project.name}</span>
                  {flagged ? (
                    <Badge tone="danger">Needs you</Badge>
                  ) : (
                    <span className="cf-time">{count}</span>
                  )}
                </div>
                {project.source && (
                  <span className="cf-board-sub" title={project.source}>{project.source}</span>
                )}
                {project.needs ? (
                  <p className="cf-board-need-text" title={project.needs.text}>
                    {project.needs.text}
                  </p>
                ) : last ? (
                  <p className="cf-board-latest" data-fresh={landed || undefined} title={last.text}>
                    {last.ref ? `${last.ref} · ${last.text}` : last.text}
                  </p>
                ) : (
                  <p className="cf-board-latest cf-muted">No updates yet</p>
                )}
                {bars.length > 0 && (
                  <div className="cf-board-bars" aria-hidden="true">
                    {bars.map((bar, bIdx) => (
                      <span
                        key={bar.id}
                        className="cf-board-bar"
                        style={
                          {
                            "--cf-board-tone": bar.color,
                            height: `${45 + ((bIdx * 17 + 23) % 55)}%`,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}
              </>
            );

            return (
              <li key={project.id} className="cf-board-cell">
                <div
                  ref={registerCard(project.id)}
                  className="cf-board-card cf-board-project-card"
                  data-flagged={flagged || undefined}
                  data-dimmed={dimmed || undefined}
                  data-highlighted={active || undefined}
                  onMouseEnter={() => setActiveHighlight(project.id)}
                >
                  {onOpen ? (
                    <button
                      type="button"
                      className="cf-board-card-hit"
                      aria-label={label}
                      onFocus={() => setActiveHighlight(project.id)}
                      onClick={() => onOpen({ kind: "project", id: project.id, item: project })}
                    >
                      {mainContent}
                    </button>
                  ) : (
                    <div
                      tabIndex={0}
                      role="group"
                      aria-label={label}
                      className="cf-board-card-body"
                      onFocus={() => setActiveHighlight(project.id)}
                    >
                      {mainContent}
                    </div>
                  )}
                  {project.needs && onReview && (
                    <div className="cf-board-project-actions">
                      <Button
                        size="sm"
                        variant="danger"
                        onFocus={() => setActiveHighlight(project.id)}
                        onClick={() => onReview(project)}
                      >
                        Review
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {/* Optional Row 3: Outputs */}
        {outputs.length > 0 && (
          <ul
            className="cf-board-row cf-board-row-outputs"
            aria-label="Outputs"
            style={{ "--cf-board-cols": outputs.length } as CSSProperties}
          >
            {outputs.map((output) => {
              const count = stats.outputCounts.get(output.id) ?? 0;
              const last = stats.outputLast.get(output.id);
              const bars = stats.outputBars.get(output.id) ?? [];
              const latestText = last?.ref ?? last?.text;
              const label = `${output.name}: ${count}${latestText ? `, latest ${latestText}` : ""}`;
              const dimmed = isDimmedCard(output.id);
              const active = isHighlightedCard(output.id);
              const landed = recentTargets.has(output.id);

              const body = (
                <>
                  <div className="cf-board-card-top">
                    {output.icon && <span className="cf-board-icon" aria-hidden="true">{output.icon}</span>}
                    <span className="cf-board-name" title={output.name}>{output.name}</span>
                    <span className="cf-time cf-board-count">{count}</span>
                  </div>
                  {last ? (
                    <p className="cf-board-latest" data-fresh={landed || undefined} title={last.text}>
                      {last.ref ? `${last.ref} · ${last.text}` : last.text}
                    </p>
                  ) : (
                    <p className="cf-board-latest cf-muted">Waiting for output</p>
                  )}
                  {bars.length > 0 && (
                    <div className="cf-board-bars" aria-hidden="true">
                      {bars.map((bar, bIdx) => (
                        <span
                          key={bar.id}
                          className="cf-board-bar"
                          style={
                            {
                              "--cf-board-tone": bar.color,
                              height: `${50 + ((bIdx * 19 + 11) % 50)}%`,
                            } as CSSProperties
                          }
                        />
                      ))}
                    </div>
                  )}
                </>
              );

              return (
                <li key={output.id} className="cf-board-cell">
                  {onOpen ? (
                    <button
                      ref={registerCard(output.id)}
                      type="button"
                      className="cf-board-card cf-board-card-btn"
                      aria-label={label}
                      data-dimmed={dimmed || undefined}
                      data-highlighted={active || undefined}
                      onMouseEnter={() => setActiveHighlight(output.id)}
                      onFocus={() => setActiveHighlight(output.id)}
                      onClick={() => onOpen({ kind: "output", id: output.id, item: output })}
                    >
                      {body}
                    </button>
                  ) : (
                    <div
                      ref={registerCard(output.id)}
                      tabIndex={0}
                      role="group"
                      aria-label={label}
                      className="cf-board-card"
                      data-dimmed={dimmed || undefined}
                      data-highlighted={active || undefined}
                      onMouseEnter={() => setActiveHighlight(output.id)}
                      onFocus={() => setActiveHighlight(output.id)}
                    >
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Optional Row 4: Destinations */}
        {destinations.length > 0 && (
          <ul
            className="cf-board-row cf-board-row-destinations"
            aria-label="Destinations"
            style={{ "--cf-board-cols": destinations.length } as CSSProperties}
          >
            {destinations.map((dest) => {
              const count = stats.destinationCounts.get(dest.id) ?? 0;
              const last = stats.destinationLast.get(dest.id);
              const label = `${dest.name}: ${count} delivered${last?.ref ? `, latest ${last.ref}` : ""}`;
              const dimmed = isDimmedCard(dest.id);
              const active = isHighlightedCard(dest.id);

              const body = (
                <>
                  <div className="cf-board-card-top">
                    {dest.icon && <span className="cf-board-icon" aria-hidden="true">{dest.icon}</span>}
                    <span className="cf-board-name" title={dest.name}>{dest.name}</span>
                    <span className="cf-time">{count}</span>
                  </div>
                  {last && (
                    <p className="cf-board-latest" title={last.text}>
                      {last.ref ?? last.text}
                    </p>
                  )}
                </>
              );

              return (
                <li key={dest.id} className="cf-board-cell">
                  {onOpen ? (
                    <button
                      ref={registerCard(dest.id)}
                      type="button"
                      className="cf-board-card cf-board-card-btn"
                      aria-label={label}
                      data-dimmed={dimmed || undefined}
                      data-highlighted={active || undefined}
                      onMouseEnter={() => setActiveHighlight(dest.id)}
                      onFocus={() => setActiveHighlight(dest.id)}
                      onClick={() => onOpen({ kind: "destination", id: dest.id, item: dest })}
                    >
                      {body}
                    </button>
                  ) : (
                    <div
                      ref={registerCard(dest.id)}
                      tabIndex={0}
                      role="group"
                      aria-label={label}
                      className="cf-board-card"
                      data-dimmed={dimmed || undefined}
                      data-highlighted={active || undefined}
                      onMouseEnter={() => setActiveHighlight(dest.id)}
                      onFocus={() => setActiveHighlight(dest.id)}
                    >
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
