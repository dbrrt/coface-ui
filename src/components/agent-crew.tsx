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
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "../lib/icons.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export type CrewAgentStatus = "active" | "idle" | "paused" | "waiting" | "done" | "failed";

export type CrewSteerAction =
  | "message"
  | "pause"
  | "stop"
  | "resume"
  | "approve"
  | "decline"
  | "retry";

export interface CrewTool {
  name: string;
  logo?: ReactNode;
}

export interface CrewHandoffNote {
  from: string;
  text: string;
}

export interface CrewAgent {
  id: string;
  name: string;
  status?: CrewAgentStatus;
  /** One-line current or last activity. */
  activity?: string;
  /** Context fullness ratio 0–1 (clamped safely if out of range or NaN). */
  context?: number;
  /** Context window limit in tokens, e.g. 200000 for "136k / 200k". */
  contextLimit?: number;
  /** Optional explicit token count used so far. */
  tokens?: number;
  model?: string;
  modelLogo?: ReactNode;
  tools?: (CrewTool | string)[];
  last?: CrewHandoffNote;
  task?: string;
  logo?: ReactNode;
  color?: string;
  /** Epoch ms when the agent started working. */
  started?: number;
  /** Epoch ms when the agent finished or paused. */
  ended?: number;
  /** Cost accrued by this agent; NaN values are omitted. */
  cost?: number;
  children?: CrewAgent[];
}

export interface CrewHandoff {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface CrewProject {
  id: string;
  name: string;
  working?: number;
  needsYou?: number;
}

export interface AgentCrewProps {
  /** Lead agent at the root of the crew tree. */
  root: CrewAgent;
  /** Live handoff events; new ids after mount animate along connectors and light up the recipient card. */
  handoffs?: CrewHandoff[];
  /** Optional project switcher list in the header. */
  projects?: CrewProject[];
  /** Controlled active project id. */
  project?: string;
  /** Initial active project id when uncontrolled. */
  defaultProject?: string;
  onProjectChange?: (projectId: string) => void;
  /** Enables steering actions and message input inside an agent's details dialog. */
  onSteer?: (agent: CrewAgent, action: CrewSteerAction, message?: string) => void;
  /** Called when an agent card is clicked or activated with Enter/Space. */
  onSelect?: (agent: CrewAgent) => void;
  /** Formats cost values (defaults to "$0.52" / "<$0.01"). */
  formatCost?: (amount: number) => string;
  /** Optional deterministic clock (epoch ms) for elapsed time readouts. */
  now?: number;
  /** Title shown when no `projects` switcher is supplied. */
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const CREW_PALETTE = ["#0b63c4", "#7c3aed", "#0d9488", "#d97706", "#db2777"];

const STATUS_LABELS: Record<CrewAgentStatus, string> = {
  active: "Working",
  idle: "Idle",
  paused: "Paused",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
};

function defaultFormatCost(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "";
  if (amount > 0 && amount < 0.01) return "<$0.01";
  return `$${amount.toFixed(2)}`;
}

function clampContext(value: number | undefined): number | null {
  if (value === undefined) return null;
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function formatCompactTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens < 0) return "0";
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (tokens >= 1_000) {
    return `${Math.round(tokens / 1_000)}k`;
  }
  return `${Math.round(tokens)}`;
}

export function formatCrewElapsed(started: number, endOrNow: number): string {
  if (!Number.isFinite(started) || !Number.isFinite(endOrNow)) return "0s";
  const diffSec = Math.max(0, Math.floor((endOrNow - started) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    const remSec = diffSec % 60;
    return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const remMin = mins % 60;
    return `${hours}h ${remMin}m`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `${days}d ${remHours}h`;
}

function normalizeTools(tools: (CrewTool | string)[] | undefined): CrewTool[] {
  if (!tools) return [];
  return tools.map((t) => (typeof t === "string" ? { name: t } : t));
}

function CrewPixelMark({ seed, color, active }: { seed: string; color: string; active?: boolean }) {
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
      className={cx("cf-crew-mark", active && "cf-crew-mark-active")}
      style={{ "--cf-crew-color": color } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width="14" height="14">
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.9" height="0.9" rx="0.15" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

interface FlatCrewNode {
  agent: CrewAgent;
  parentId: string | null;
  depth: number;
  color: string;
}

function flattenCrew(root: CrewAgent): FlatCrewNode[] {
  const out: FlatCrewNode[] = [];
  let colorIdx = 0;
  const walk = (node: CrewAgent, parentId: string | null, depth: number, inheritedColor?: string) => {
    const color = node.color ?? inheritedColor ?? CREW_PALETTE[colorIdx++ % CREW_PALETTE.length]!;
    out.push({ agent: node, parentId, depth, color });
    for (const child of node.children ?? []) {
      walk(child, node.id, depth + 1, depth === 0 ? undefined : color);
    }
  };
  walk(root, null, 0);
  return out;
}

/** Finds shortest undirected tree path of agent ids from `fromId` to `toId`. */
function findTreePath(nodes: FlatCrewNode[], fromId: string, toId: string): string[] {
  if (fromId === toId) return [fromId];
  const parentMap = new Map<string, string | null>();
  for (const n of nodes) parentMap.set(n.agent.id, n.parentId);
  if (!parentMap.has(fromId) || !parentMap.has(toId)) return [];

  const ancestorsFrom: string[] = [];
  let cur: string | null | undefined = fromId;
  while (cur) {
    ancestorsFrom.push(cur);
    cur = parentMap.get(cur) ?? null;
  }

  const ancestorsTo: string[] = [];
  cur = toId;
  while (cur) {
    ancestorsTo.push(cur);
    cur = parentMap.get(cur) ?? null;
  }

  const fromSet = new Set(ancestorsFrom);
  let lca: string | null = null;
  for (const id of ancestorsTo) {
    if (fromSet.has(id)) {
      lca = id;
      break;
    }
  }
  if (!lca) return [];

  const up = ancestorsFrom.slice(0, ancestorsFrom.indexOf(lca) + 1);
  const down = ancestorsTo.slice(0, ancestorsTo.indexOf(lca)).reverse();
  return [...up, ...down];
}

interface ConnectorLine {
  key: string;
  parentId: string;
  childId: string;
  d: string;
  color: string;
}

/** Live tree of a lead and its sub-agents with context bars, animated handoffs, project switcher and steering details. */
export function AgentCrew({
  root,
  handoffs = [],
  projects,
  project,
  defaultProject,
  onProjectChange,
  onSteer,
  onSelect,
  formatCost = defaultFormatCost,
  now: nowOverride,
  title = "Agent Crew",
  headingLevel = 3,
  className,
}: AgentCrewProps) {
  const [selectedProjectId, setSelectedProjectId] = useControlled<string>(
    project,
    defaultProject ?? projects?.[0]?.id ?? "",
    onProjectChange,
  );
  const titleId = useId();
  const listboxId = useId();
  const Heading = `h${headingLevel}` as const;

  const flatNodes = useMemo(() => flattenCrew(root), [root]);
  const nodeById = useMemo(() => new Map(flatNodes.map((n) => [n.agent.id, n])), [flatNodes]);

  const anyActive = useMemo(
    () => flatNodes.some((n) => (n.agent.status ?? "idle") === "active" && n.agent.started !== undefined && n.agent.ended === undefined),
    [flatNodes],
  );
  const liveClock = useNow(nowOverride === undefined && anyActive, 1000);
  const clock = nowOverride ?? liveClock ?? Date.now();

  const [focusedId, setFocusedId] = useState<string>(root.id);
  const [openDetailId, setOpenDetailId] = useState<string | null>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageDraft, setMessageDraft] = useState("");
  const [announcement, setAnnouncement] = useState("");

  // Project switcher state
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherActiveIdx, setSwitcherActiveIdx] = useState(0);
  const switcherBtnRef = useRef<HTMLButtonElement | null>(null);
  const switcherWrapRef = useRef<HTMLDivElement | null>(null);

  // Refs for DOM measurements and focus restoration
  const rootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const detailRef = useRef<HTMLDivElement | null>(null);
  const detailCloseRef = useRef<HTMLButtonElement | null>(null);
  const messageInputRef = useRef<HTMLInputElement | null>(null);

  const [isNarrow, setIsNarrow] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 760, height: 360 });
  const [connectors, setConnectors] = useState<ConnectorLine[]>([]);
  const [detailAnchor, setDetailAnchor] = useState<CSSProperties>({});

  // Handoff pulse & recipient glow tracking
  const seenHandoffsRef = useRef<Set<string> | null>(null);
  const [glowingCard, setGlowingCard] = useState<{ id: string; edge: "top" | "bottom"; color: string } | null>(null);
  const [pulsePath, setPulsePath] = useState<{ key: string; d: string; color: string } | null>(null);

  // Keep focusedId valid when root/project changes
  useEffect(() => {
    if (!nodeById.has(focusedId)) {
      setFocusedId(root.id);
    }
    if (openDetailId && !nodeById.has(openDetailId)) {
      setOpenDetailId(null);
      setMessageOpen(false);
    }
  }, [nodeById, focusedId, openDetailId, root.id]);

  // Measure connectors & responsive breakpoint
  const measureLayout = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const narrow = rect.width < 560;
    setIsNarrow(narrow);
    setStageSize({ width: rect.width, height: rect.height });

    if (narrow) {
      setConnectors([]);
    } else {
      const lines: ConnectorLine[] = [];
      for (const n of flatNodes) {
        if (!n.parentId) continue;
        const parentEl = cardRefs.current.get(n.parentId);
        const childEl = cardRefs.current.get(n.agent.id);
        if (!parentEl || !childEl) continue;
        const pr = parentEl.getBoundingClientRect();
        const cr = childEl.getBoundingClientRect();
        if (pr.width === 0 && cr.width === 0) continue;

        const x1 = pr.left - rect.left + pr.width / 2;
        const y1 = pr.bottom - rect.top;
        const x2 = cr.left - rect.left + cr.width / 2;
        const y2 = cr.top - rect.top;
        const midY = y1 + Math.max(12, (y2 - y1) * 0.5);
        const parentNode = nodeById.get(n.parentId);
        lines.push({
          key: `${n.parentId}->${n.agent.id}`,
          parentId: n.parentId,
          childId: n.agent.id,
          color: parentNode?.color ?? n.color,
          d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        });
      }
      setConnectors(lines);
    }

    if (openDetailId) {
      const cardEl = cardRefs.current.get(openDetailId);
      if (cardEl && rect.width > 0) {
        const cr = cardEl.getBoundingClientRect();
        const cardWidth = Math.min(Math.max(cr.width, 256), Math.max(220, rect.width - 24));
        const left = Math.max(12, Math.min(rect.width - cardWidth - 12, cr.left - rect.left));
        const belowTop = cr.bottom - rect.top + 8;
        const placeAbove = belowTop + 210 > rect.height && cr.top - rect.top > 220;
        setDetailAnchor(
          placeAbove
            ? { left, bottom: rect.height - (cr.top - rect.top) + 8, width: cardWidth }
            : { left, top: belowTop, width: cardWidth },
        );
      }
    }
  }, [flatNodes, nodeById, openDetailId]);

  useLayoutEffect(() => {
    measureLayout();
  }, [measureLayout]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureLayout());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measureLayout]);

  // Detect new handoff ids after mount
  useEffect(() => {
    if (seenHandoffsRef.current === null) {
      seenHandoffsRef.current = new Set(handoffs.map((h) => h.id));
      return;
    }

    const newlyAdded: CrewHandoff[] = [];
    for (const h of handoffs) {
      if (!seenHandoffsRef.current.has(h.id)) {
        seenHandoffsRef.current.add(h.id);
        newlyAdded.push(h);
      }
    }
    if (newlyAdded.length === 0) return;

    const latest = newlyAdded[newlyAdded.length - 1]!;
    const fromNode = nodeById.get(latest.from);
    const toNode = nodeById.get(latest.to);
    const fromName = fromNode?.agent.name ?? latest.from;
    const toName = toNode?.agent.name ?? latest.to;
    setAnnouncement(
      latest.label
        ? `${fromName} handed to ${toName}: ${latest.label}`
        : `${fromName} handed to ${toName}`,
    );

    if (toNode) {
      const pathIds = findTreePath(flatNodes, latest.from, latest.to);
      const prevId = pathIds.length >= 2 ? pathIds[pathIds.length - 2]! : null;
      const incomingFromParent = prevId === toNode.parentId;
      setGlowingCard({
        id: latest.to,
        edge: incomingFromParent ? "top" : "bottom",
        color: toNode.color,
      });

      const stage = stageRef.current;
      const rect = stage?.getBoundingClientRect();
      if (rect && rect.width > 0 && pathIds.length >= 2) {
        const pts = pathIds
          .map((id) => cardRefs.current.get(id)?.getBoundingClientRect())
          .filter((r): r is DOMRect => Boolean(r && r.width > 0))
          .map((r) => ({
            x: r.left - rect.left + r.width / 2,
            y: r.top - rect.top + r.height / 2,
          }));
        if (pts.length >= 2) {
          const d = pts
            .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(" ");
          setPulsePath({
            key: `${latest.id}-${Date.now()}`,
            d,
            color: fromNode?.color ?? toNode.color,
          });
        }
      }
    }

    const timer = window.setTimeout(() => {
      setGlowingCard(null);
      setPulsePath(null);
    }, 950);
    return () => window.clearTimeout(timer);
  }, [handoffs, nodeById, flatNodes]);

  // Close project switcher or detail dialog on outside pointer down
  useEffect(() => {
    if (!switcherOpen && !openDetailId) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (switcherOpen && !switcherWrapRef.current?.contains(target)) {
        setSwitcherOpen(false);
      }
      if (
        openDetailId &&
        !detailRef.current?.contains(target) &&
        !cardRefs.current.get(openDetailId)?.contains(target)
      ) {
        setOpenDetailId(null);
        setMessageOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [switcherOpen, openDetailId]);

  const closeDetails = useCallback((returnFocus = true) => {
    const prevId = openDetailId;
    setOpenDetailId(null);
    setMessageOpen(false);
    setMessageDraft("");
    if (returnFocus && prevId) {
      window.requestAnimationFrame(() => cardRefs.current.get(prevId)?.focus());
    }
  }, [openDetailId]);

  const openOrToggleCard = (agent: CrewAgent) => {
    setFocusedId(agent.id);
    onSelect?.(agent);
    if (openDetailId === agent.id) {
      closeDetails(true);
    } else {
      setOpenDetailId(agent.id);
      setMessageOpen(false);
      setMessageDraft("");
      window.requestAnimationFrame(() => detailCloseRef.current?.focus());
    }
  };

  const focusTreeCard = (id: string) => {
    setFocusedId(id);
    cardRefs.current.get(id)?.focus();
  };

  const handleTreeKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = flatNodes.findIndex((n) => n.agent.id === focusedId);
    if (idx === -1) return;

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = flatNodes[(idx + 1) % flatNodes.length];
      if (next) focusTreeCard(next.agent.id);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const prev = flatNodes[(idx - 1 + flatNodes.length) % flatNodes.length];
      if (prev) focusTreeCard(prev.agent.id);
    } else if (e.key === "Home") {
      e.preventDefault();
      if (flatNodes[0]) focusTreeCard(flatNodes[0].agent.id);
    } else if (e.key === "End") {
      e.preventDefault();
      const last = flatNodes[flatNodes.length - 1];
      if (last) focusTreeCard(last.agent.id);
    } else if (e.key === "Escape" && openDetailId) {
      e.preventDefault();
      closeDetails(true);
    }
  };

  const handleDetailKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (messageOpen) {
        setMessageOpen(false);
        setMessageDraft("");
        window.requestAnimationFrame(() => detailCloseRef.current?.focus());
      } else {
        closeDetails(true);
      }
    }
  };

  const triggerSteer = (agent: CrewAgent, action: CrewSteerAction, msg?: string) => {
    onSteer?.(agent, action, msg);
    const verb: Record<CrewSteerAction, string> = {
      message: "Messaged",
      pause: "Paused",
      stop: "Stopped",
      resume: "Resumed",
      approve: "Approved",
      decline: "Declined",
      retry: "Retried",
    };
    setAnnouncement(
      action === "message" && msg
        ? `${verb[action]} ${agent.name}: ${msg}`
        : `${verb[action]} ${agent.name}`,
    );
  };

  const activeProject = projects?.find((p) => p.id === selectedProjectId) ?? projects?.[0];
  const openDetailNode = openDetailId ? nodeById.get(openDetailId) ?? null : null;

  const workingCount = flatNodes.filter((n) => (n.agent.status ?? "idle") === "active").length;
  const waitingCount = flatNodes.filter((n) => n.agent.status === "waiting").length;

  const renderCardButton = (flatNode: FlatCrewNode, compact = false) => {
    const { agent, depth, color } = flatNode;
    const status = agent.status ?? "idle";
    const statusText = STATUS_LABELS[status];
    const ctx = clampContext(agent.context);
    const ctxPct = ctx !== null ? Math.round(ctx * 100) : null;
    const ctxLevel = ctx === null ? "normal" : ctx >= 0.95 ? "critical" : ctx >= 0.8 ? "warn" : "normal";
    const tools = normalizeTools(agent.tools);
    const shownTools = tools.length > 4 ? tools.slice(0, 3) : tools;
    const extraTools = tools.length > 4 ? tools.length - 3 : 0;
    const isFocused = focusedId === agent.id;
    const isDetailOpen = openDetailId === agent.id;
    const glow = glowingCard?.id === agent.id ? glowingCard : null;

    const ariaParts = [`${agent.name}: ${statusText}`];
    if (agent.activity) ariaParts.push(agent.activity);
    if (ctxPct !== null) ariaParts.push(`context ${ctxPct}%`);

    return (
      <button
        key={agent.id}
        ref={(el) => {
          if (el) cardRefs.current.set(agent.id, el);
          else cardRefs.current.delete(agent.id);
        }}
        type="button"
        role="treeitem"
        aria-level={depth + 1}
        aria-selected={isDetailOpen}
        aria-haspopup="dialog"
        aria-expanded={isDetailOpen}
        aria-label={ariaParts.join(", ")}
        tabIndex={isFocused ? 0 : -1}
        className={cx("cf-crew-unit", compact && "cf-crew-unit-compact")}
        data-status={status}
        data-glow={glow ? glow.edge : undefined}
        style={
          {
            "--cf-crew-color": color,
            "--cf-crew-indent": `${depth * 18}px`,
          } as CSSProperties
        }
        onFocus={() => setFocusedId(agent.id)}
        onClick={() => openOrToggleCard(agent)}
      >
        <span className="cf-crew-surface">
          {glow && <span className="cf-crew-glow-floor" aria-hidden="true" />}
          <span className="cf-crew-card-top">
            {agent.logo ? (
              <span className="cf-crew-logo" aria-hidden="true">{agent.logo}</span>
            ) : (
              <CrewPixelMark seed={agent.id} color={color} active={status === "active"} />
            )}
            <span className="cf-crew-name" title={agent.name}>{agent.name}</span>
            <span className="cf-crew-status-pill" data-status={status}>
              {statusText}
            </span>
          </span>

          {agent.model && (
            <span className="cf-crew-model" title={agent.model}>
              {agent.model}
            </span>
          )}

          <span
            className={cx("cf-crew-activity", status === "active" && "cf-crew-shimmer")}
            title={agent.activity ?? statusText}
          >
            {agent.activity ?? statusText}
          </span>

          {ctx !== null && (
            <span className="cf-crew-ctx" aria-hidden="true">
              <span className="cf-crew-ctx-track">
                <span
                  className="cf-crew-ctx-fill"
                  data-level={ctxLevel}
                  style={{ width: `${ctx * 100}%` }}
                />
              </span>
              <span className="cf-crew-ctx-label">
                {agent.contextLimit
                  ? `${formatCompactTokens(agent.tokens ?? ctx * agent.contextLimit)} / ${formatCompactTokens(agent.contextLimit)}`
                  : `${ctxPct}%`}
              </span>
            </span>
          )}
        </span>

        {(tools.length > 0 || agent.last) && (
          <span className="cf-crew-tray-meta" aria-hidden="true">
            {tools.length > 0 && (
              <span className="cf-crew-tools">
                {shownTools.map((tool) => (
                  <span key={tool.name} className="cf-crew-tool-tile" title={tool.name}>
                    {tool.logo ?? tool.name}
                  </span>
                ))}
                {extraTools > 0 && (
                  <span className="cf-crew-tool-more" title={tools.slice(3).map((t) => t.name).join(", ")}>
                    +{extraTools}
                  </span>
                )}
              </span>
            )}
            {agent.last && (
              <span className="cf-crew-last" title={`${agent.last.from}: ${agent.last.text}`}>
                <span className="cf-crew-last-from">{agent.last.from}</span>
                <span className="cf-crew-last-text">{agent.last.text}</span>
              </span>
            )}
          </span>
        )}
      </button>
    );
  };

  // Recursive visual hierarchy using `role="group"` wrappers so every ARIA child inside `role="tree"` is valid!
  const renderSubtree = (agent: CrewAgent, depth: number): ReactNode => {
    const fn = nodeById.get(agent.id);
    if (!fn) return null;
    const children = agent.children ?? [];
    if (children.length === 0) {
      return renderCardButton(fn, depth >= 2);
    }
    return (
      <div key={agent.id} role="group" className={cx("cf-crew-branch", depth === 0 && "cf-crew-root-branch")}>
        {renderCardButton(fn, depth >= 2)}
        <div
          role="group"
          className={cx(
            "cf-crew-children",
            depth === 0 ? "cf-crew-children-row" : "cf-crew-children-stack",
          )}
        >
          {children.map((child) => renderSubtree(child, depth + 1))}
        </div>
      </div>
    );
  };

  return (
    <section
      ref={rootRef}
      className={cx("cf-card cf-crew", className)}
      aria-labelledby={projects && projects.length > 0 ? undefined : titleId}
      aria-label={projects && projects.length > 0 ? activeProject?.name ?? title : undefined}
    >
      <header className="cf-card-head cf-crew-header">
        {projects && projects.length > 0 ? (
          <div ref={switcherWrapRef} className="cf-crew-switcher">
            <button
              ref={switcherBtnRef}
              type="button"
              className="cf-crew-switcher-btn"
              aria-haspopup="listbox"
              aria-expanded={switcherOpen}
              aria-controls={switcherOpen ? listboxId : undefined}
              onClick={() => {
                const idx = Math.max(0, projects.findIndex((p) => p.id === activeProject?.id));
                setSwitcherActiveIdx(idx);
                setSwitcherOpen((prev) => !prev);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const idx = Math.max(0, projects.findIndex((p) => p.id === activeProject?.id));
                  setSwitcherActiveIdx(idx);
                  setSwitcherOpen(true);
                } else if (e.key === "Escape" && switcherOpen) {
                  e.preventDefault();
                  setSwitcherOpen(false);
                }
              }}
            >
              <span className="cf-crew-switcher-name">{activeProject?.name ?? title}</span>
              <ChevronDownIcon />
            </button>

            {switcherOpen && (
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Projects"
                tabIndex={-1}
                className="cf-crew-listbox"
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSwitcherActiveIdx((i) => (i + 1) % projects.length);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSwitcherActiveIdx((i) => (i - 1 + projects.length) % projects.length);
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    setSwitcherActiveIdx(0);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    setSwitcherActiveIdx(projects.length - 1);
                  } else if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    const picked = projects[switcherActiveIdx];
                    if (picked) setSelectedProjectId(picked.id);
                    setSwitcherOpen(false);
                    switcherBtnRef.current?.focus();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setSwitcherOpen(false);
                    switcherBtnRef.current?.focus();
                  }
                }}
              >
                {projects.map((proj, pIdx) => {
                  const isSelected = proj.id === activeProject?.id;
                  const isHighlighted = pIdx === switcherActiveIdx;
                  return (
                    <li
                      key={proj.id}
                      role="option"
                      aria-selected={isSelected}
                      className="cf-crew-option"
                      data-active={isHighlighted || undefined}
                      onMouseEnter={() => setSwitcherActiveIdx(pIdx)}
                      onClick={() => {
                        setSelectedProjectId(proj.id);
                        setSwitcherOpen(false);
                        switcherBtnRef.current?.focus();
                      }}
                    >
                      <span className="cf-crew-option-name">
                        {isSelected ? <CheckIcon /> : <span className="cf-crew-option-spacer" />}
                        <span>{proj.name}</span>
                      </span>
                      <span className="cf-crew-option-badges">
                        {proj.working !== undefined && proj.working > 0 && (
                          <span className="cf-time">{proj.working} working</span>
                        )}
                        {proj.needsYou !== undefined && proj.needsYou > 0 && (
                          <Badge tone="warning">{proj.needsYou} needs you</Badge>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <Heading id={titleId} className="cf-card-title">
            {title}
          </Heading>
        )}

        <div className="cf-crew-summary">
          <span className="cf-time">{flatNodes.length} {flatNodes.length === 1 ? "agent" : "agents"}</span>
          {workingCount > 0 && <span className="cf-time">{workingCount} working</span>}
          {waitingCount > 0 && <Badge tone="warning">{waitingCount} needs you</Badge>}
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div ref={stageRef} className="cf-crew-stage" data-narrow={isNarrow || undefined}>
        {!isNarrow && (
          <svg
            className="cf-crew-svg"
            viewBox={`0 0 ${Math.max(1, stageSize.width)} ${Math.max(1, stageSize.height)}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {connectors.map((c) => (
              <path
                key={c.key}
                d={c.d}
                className="cf-crew-connector"
                style={{ "--cf-crew-color": c.color } as CSSProperties}
              />
            ))}
            {pulsePath && (
              <path
                key={pulsePath.key}
                d={pulsePath.d}
                pathLength={100}
                className="cf-crew-pulse"
                style={{ "--cf-crew-color": pulsePath.color } as CSSProperties}
              />
            )}
          </svg>
        )}

        <div
          role="tree"
          aria-label={activeProject ? `${activeProject.name} crew` : title}
          className={cx("cf-crew-tree", isNarrow && "cf-crew-tree-narrow")}
          onKeyDown={handleTreeKeyDown}
        >
          {isNarrow
            ? flatNodes.map((fn) => renderCardButton(fn, false))
            : renderSubtree(root, 0)}
        </div>

        {/* Floating Details Dialog (rendered outside role="tree" for clean ARIA hierarchy) */}
        {openDetailNode && (() => {
          const dAgent = openDetailNode.agent;
          const dStatus = dAgent.status ?? "idle";
          const dTools = normalizeTools(dAgent.tools);
          const dCtx = clampContext(dAgent.context);
          const dTokens =
            dAgent.tokens ??
            (dCtx !== null && dAgent.contextLimit ? Math.round(dCtx * dAgent.contextLimit) : undefined);
          const dCostText =
            dAgent.cost !== undefined && Number.isFinite(dAgent.cost) ? formatCost(dAgent.cost) : "";
          const dElapsed =
            dAgent.started !== undefined
              ? formatCrewElapsed(dAgent.started, dAgent.ended ?? clock)
              : null;

          return (
            <div
              ref={detailRef}
              role="dialog"
              aria-label={dAgent.name}
              className="cf-crew-detail"
              style={detailAnchor}
              onKeyDown={handleDetailKeyDown}
            >
              <div className="cf-crew-detail-head">
                <div className="cf-crew-detail-title">
                  {dAgent.logo ? (
                    <span className="cf-crew-logo" aria-hidden="true">{dAgent.logo}</span>
                  ) : (
                    <CrewPixelMark seed={dAgent.id} color={openDetailNode.color} active={dStatus === "active"} />
                  )}
                  <strong>{dAgent.name}</strong>
                  <span className="cf-crew-status-pill" data-status={dStatus}>
                    {STATUS_LABELS[dStatus]}
                  </span>
                </div>
                <button
                  ref={detailCloseRef}
                  type="button"
                  className="cf-crew-detail-close"
                  aria-label={`Close ${dAgent.name} details`}
                  onClick={() => closeDetails(true)}
                >
                  <CloseIcon />
                </button>
              </div>

              {dAgent.task && (
                <p className="cf-crew-detail-task">{dAgent.task}</p>
              )}

              <dl className="cf-crew-detail-facts">
                {dAgent.model && (
                  <div>
                    <dt>Model</dt>
                    <dd>
                      {dAgent.modelLogo && <span className="cf-crew-model-logo" aria-hidden="true">{dAgent.modelLogo}</span>}
                      <span>{dAgent.model}</span>
                    </dd>
                  </div>
                )}
                {dElapsed !== null && (
                  <div>
                    <dt>Elapsed</dt>
                    <dd className="cf-time">{dElapsed}</dd>
                  </div>
                )}
                {dCostText && (
                  <div>
                    <dt>Cost</dt>
                    <dd className="cf-time">{dCostText}</dd>
                  </div>
                )}
                {dTokens !== undefined && Number.isFinite(dTokens) && (
                  <div>
                    <dt>Tokens</dt>
                    <dd className="cf-time">
                      {formatCompactTokens(dTokens)}
                      {dAgent.contextLimit ? ` / ${formatCompactTokens(dAgent.contextLimit)}` : ""}
                    </dd>
                  </div>
                )}
              </dl>

              {dTools.length > 0 && (
                <div className="cf-crew-detail-section">
                  <span className="cf-crew-detail-label">Tools</span>
                  <div className="cf-crew-detail-tools">
                    {dTools.map((t) => (
                      <span key={t.name} className="cf-crew-tool-chip">
                        {t.logo && <span aria-hidden="true">{t.logo}</span>}
                        <span>{t.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {dAgent.last && (
                <div className="cf-crew-detail-section">
                  <span className="cf-crew-detail-label">Last handoff from {dAgent.last.from}</span>
                  <p className="cf-crew-detail-handoff">{dAgent.last.text}</p>
                </div>
              )}

              {onSteer && (
                <div className="cf-crew-steer">
                  <div className="cf-crew-steer-actions">
                    <Button
                      size="sm"
                      variant={messageOpen ? "primary" : "secondary"}
                      onClick={() => {
                        setMessageOpen((prev) => {
                          const next = !prev;
                          if (next) {
                            window.requestAnimationFrame(() => messageInputRef.current?.focus());
                          }
                          return next;
                        });
                      }}
                    >
                      Message
                    </Button>
                    {dStatus === "active" && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => triggerSteer(dAgent, "pause")}>
                          Pause
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => triggerSteer(dAgent, "stop")}>
                          Stop
                        </Button>
                      </>
                    )}
                    {dStatus === "paused" && (
                      <>
                        <Button size="sm" variant="primary" onClick={() => triggerSteer(dAgent, "resume")}>
                          Resume
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => triggerSteer(dAgent, "stop")}>
                          Stop
                        </Button>
                      </>
                    )}
                    {dStatus === "waiting" && (
                      <>
                        <Button size="sm" variant="primary" onClick={() => triggerSteer(dAgent, "approve")}>
                          Approve
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => triggerSteer(dAgent, "decline")}>
                          Decline
                        </Button>
                      </>
                    )}
                    {dStatus === "failed" && (
                      <Button size="sm" variant="primary" onClick={() => triggerSteer(dAgent, "retry")}>
                        Retry
                      </Button>
                    )}
                  </div>

                  {messageOpen && (
                    <form
                      className="cf-crew-msg-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = messageDraft.trim();
                        if (!trimmed) return;
                        triggerSteer(dAgent, "message", trimmed);
                        setMessageDraft("");
                        setMessageOpen(false);
                        window.requestAnimationFrame(() => detailCloseRef.current?.focus());
                      }}
                    >
                      <input
                        ref={messageInputRef}
                        type="text"
                        className="cf-crew-msg-input"
                        aria-label={`Message ${dAgent.name}`}
                        placeholder={`Instruction for ${dAgent.name}…`}
                        value={messageDraft}
                        onChange={(e) => setMessageDraft(e.target.value)}
                      />
                      <Button size="sm" type="submit" variant="primary" disabled={!messageDraft.trim()}>
                        Send
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </section>
  );
}
