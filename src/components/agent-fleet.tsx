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
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export type FleetAgentStatus = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

export type FleetResolveAction = "approve" | "reject" | "retry" | "dismiss";

export interface FleetTool {
  name: string;
  logo?: ReactNode;
}

export interface FleetStep {
  id?: string;
  title: string;
  status?: "queued" | "running" | "done" | "failed";
  tool?: string;
  /** Duration string (e.g. "1.4s") or milliseconds. */
  took?: string | number;
}

export interface FleetAgent {
  id: string;
  name: string;
  status?: FleetAgentStatus;
  task?: string;
  model?: string;
  tools?: (FleetTool | string)[];
  steps?: FleetStep[];
  /** Optional explicit progress 0–1 for the main card ring. */
  progress?: number;
  /** Agent's own cost; main agent cards display rolled-up branch totals. */
  cost?: number;
  /** Epoch ms when work started. */
  started?: number;
  /** Epoch ms when work ended or paused. */
  ended?: number;
  /** Prompt shown at the top of a waiting sub-agent's window. */
  ask?: string;
  /** Error summary shown at the top of a failed sub-agent's window. */
  error?: string;
  logo?: ReactNode;
  color?: string;
  children?: FleetAgent[];
}

export interface AgentFleetProps {
  /** Top-level main agents compared side-by-side in the left column. */
  agents: FleetAgent[];
  /** Controlled id of the main agent whose sub-agent tree is open (null folds all). */
  open?: string | null;
  /** Initial open main agent id when uncontrolled (defaults to the first agent). */
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** Called when any main agent or sub-agent card is activated. */
  onSelect?: (agent: FleetAgent) => void;
  /** Enables Answer / Resolve actions on waiting or failed sub-agents. */
  onResolve?: (agent: FleetAgent, action: FleetResolveAction) => void;
  /** Deterministic clock (epoch ms) for elapsed time readouts. */
  now?: number;
  /** Formats cost readouts (defaults to "$0.42"). */
  formatCost?: (amount: number) => string;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const FLEET_PALETTE = ["#0b63c4", "#7c3aed", "#0d9488", "#d97706", "#db2777"];

const STATUS_LABELS: Record<FleetAgentStatus, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

function defaultFormatCost(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "$0.00";
  if (amount > 0 && amount < 0.01) return "<$0.01";
  return `$${amount.toFixed(2)}`;
}

function formatElapsedMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  if (mins < 60) {
    const rem = sec % 60;
    return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  }
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function formatStepTook(took: string | number | undefined): string | null {
  if (took === undefined) return null;
  if (typeof took === "string") return took;
  if (!Number.isFinite(took) || took < 0) return null;
  if (took < 1000) return `${Math.round(took)}ms`;
  return `${(took / 1000).toFixed(1)}s`;
}

function normalizeTools(tools?: (FleetTool | string)[]): FleetTool[] {
  if (!tools) return [];
  return tools.map((t) => (typeof t === "string" ? { name: t } : t));
}

interface BranchRollup {
  totalAgents: number;
  subAgents: number;
  doneSubs: number;
  runningCount: number;
  waitingCount: number;
  failedCount: number;
  totalCost: number;
  hasCost: boolean;
  stepsDone: number;
  stepsTotal: number;
  progress: number;
  earliestStart: number | null;
  latestEnd: number | null;
}

function computeRollup(agent: FleetAgent): BranchRollup {
  let totalAgents = 1;
  let subAgents = 0;
  let doneSubs = 0;
  const st = agent.status ?? "queued";
  let runningCount = st === "running" ? 1 : 0;
  let waitingCount = st === "waiting" ? 1 : 0;
  let failedCount = st === "failed" ? 1 : 0;
  let totalCost = Number.isFinite(agent.cost) && (agent.cost ?? 0) >= 0 ? (agent.cost ?? 0) : 0;
  let hasCost = Number.isFinite(agent.cost) && (agent.cost ?? 0) >= 0;

  const ownSteps = agent.steps ?? [];
  let stepsTotal = ownSteps.length;
  let stepsDone = ownSteps.filter((s) => s.status === "done").length;

  let earliestStart = Number.isFinite(agent.started) ? agent.started! : null;
  let latestEnd = Number.isFinite(agent.ended) ? agent.ended! : null;

  const walk = (children: FleetAgent[] | undefined) => {
    if (!children) return;
    for (const child of children) {
      totalAgents += 1;
      subAgents += 1;
      const cst = child.status ?? "queued";
      if (cst === "done") doneSubs += 1;
      if (cst === "running") runningCount += 1;
      if (cst === "waiting") waitingCount += 1;
      if (cst === "failed") failedCount += 1;
      if (Number.isFinite(child.cost) && (child.cost ?? 0) >= 0) {
        totalCost += child.cost!;
        hasCost = true;
      }
      if (child.steps && child.steps.length > 0) {
        stepsTotal += child.steps.length;
        stepsDone += child.steps.filter((s) => s.status === "done").length;
      }
      if (Number.isFinite(child.started)) {
        earliestStart = earliestStart === null ? child.started! : Math.min(earliestStart, child.started!);
      }
      if (Number.isFinite(child.ended)) {
        latestEnd = latestEnd === null ? child.ended! : Math.max(latestEnd, child.ended!);
      }
      walk(child.children);
    }
  };

  walk(agent.children);

  let progress = 0;
  if (agent.progress !== undefined && Number.isFinite(agent.progress)) {
    progress = Math.max(0, Math.min(1, agent.progress));
  } else if (st === "done") {
    progress = 1;
  } else if (stepsTotal > 0) {
    progress = stepsDone / stepsTotal;
  } else if (subAgents > 0) {
    progress = doneSubs / subAgents;
  } else if (st === "running") {
    progress = 0.35;
  }

  return {
    totalAgents,
    subAgents,
    doneSubs,
    runningCount,
    waitingCount,
    failedCount,
    totalCost,
    hasCost,
    stepsDone,
    stepsTotal,
    progress,
    earliestStart,
    latestEnd,
  };
}

interface FlatSubNode {
  agent: FleetAgent;
  parentId: string;
  depth: number;
  order: number;
  color: string;
}

function flattenSubTree(root: FleetAgent, baseColor: string): FlatSubNode[] {
  const list: FlatSubNode[] = [];
  let order = 0;
  const visit = (children: FleetAgent[] | undefined, parentId: string, depth: number) => {
    if (!children) return;
    for (const child of children) {
      const color = child.color ?? baseColor;
      list.push({ agent: child, parentId, depth, order: order++, color });
      visit(child.children, child.id, depth + 1);
    }
  };
  visit(root.children, root.id, 1);
  return list;
}

function FleetPixelMark({ seed, color }: { seed: string; color: string }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      if (((hash >> (r * 2 + c)) & 1) === 1) {
        cells.push(r * 4 + c, r * 4 + (3 - c));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span className="cf-fleet-mark" style={{ "--cf-fleet-color": color } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 4 4" width="14" height="14">
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.9" height="0.9" rx="0.16" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

function ProgressRing({ status, progress }: { status: FleetAgentStatus; progress: number }) {
  const r = 8.5;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const dashOffset = circ * (1 - clamped);

  return (
    <span className="cf-fleet-ring" data-status={status} aria-hidden="true">
      {status === "done" ? (
        <span className="cf-fleet-ring-done">
          <CheckIcon />
        </span>
      ) : (
        <svg viewBox="0 0 22 22" width="22" height="22">
          <circle
            className="cf-fleet-ring-track"
            cx="11"
            cy="11"
            r={r}
            strokeDasharray={status === "queued" || status === "stopped" ? "2.5 2.5" : undefined}
          />
          {status !== "queued" && (
            <circle
              className="cf-fleet-ring-arc"
              cx="11"
              cy="11"
              r={r}
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          )}
        </svg>
      )}
    </span>
  );
}

interface FleetConnector {
  key: string;
  d: string;
  muted: boolean;
  color: string;
}

/** Side-by-side comparison of main agents that expands one at a time into its sub-agent tree with step windows and resolutions. */
export function AgentFleet({
  agents,
  open,
  defaultOpen,
  onOpenChange,
  onSelect,
  onResolve,
  now: nowOverride,
  formatCost = defaultFormatCost,
  title = "Agent Fleet",
  headingLevel = 3,
  className,
}: AgentFleetProps) {
  const initialDefault = defaultOpen !== undefined ? defaultOpen : (agents[0]?.id ?? null);
  const [openMainId, setOpenMainId] = useControlled<string | null>(open, initialDefault, onOpenChange);

  const titleId = useId();
  const treeDomId = useId();
  const Heading = `h${headingLevel}` as const;

  const rollups = useMemo(() => {
    const map = new Map<string, BranchRollup>();
    for (const a of agents) {
      map.set(a.id, computeRollup(a));
    }
    return map;
  }, [agents]);

  const fleetTotals = useMemo(() => {
    let totalAgents = 0;
    let running = 0;
    let waiting = 0;
    let cost = 0;
    let hasCost = false;
    for (const a of agents) {
      const r = rollups.get(a.id)!;
      totalAgents += r.totalAgents;
      running += r.runningCount;
      waiting += r.waitingCount;
      if (r.hasCost) {
        cost += r.totalCost;
        hasCost = true;
      }
    }
    return { totalAgents, running, waiting, cost, hasCost };
  }, [agents, rollups]);

  const anyRunning = fleetTotals.running > 0;
  const liveClock = useNow(nowOverride === undefined && anyRunning, 1000);
  const clock = nowOverride ?? liveClock ?? Date.now();

  const [openTaskAgentId, setOpenTaskAgentId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [isNarrow, setIsNarrow] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 820, height: 360 });
  const [connectors, setConnectors] = useState<FleetConnector[]>([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mainRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const subRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const primaryActionRef = useRef<HTMLButtonElement | null>(null);
  const dialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const prevTotalsSigRef = useRef<string | null>(null);

  const openMainAgent = useMemo(
    () => (openMainId ? agents.find((a) => a.id === openMainId) ?? null : null),
    [agents, openMainId],
  );

  const openMainColor = useMemo(() => {
    if (!openMainAgent) return FLEET_PALETTE[0]!;
    const idx = Math.max(0, agents.findIndex((a) => a.id === openMainAgent.id));
    return openMainAgent.color ?? FLEET_PALETTE[idx % FLEET_PALETTE.length]!;
  }, [agents, openMainAgent]);

  const flatSubNodes = useMemo(
    () => (openMainAgent ? flattenSubTree(openMainAgent, openMainColor) : []),
    [openMainAgent, openMainColor],
  );

  const subById = useMemo(() => new Map(flatSubNodes.map((n) => [n.agent.id, n])), [flatSubNodes]);

  // Reset open sub-agent task window when switching main agents or if removed
  useEffect(() => {
    if (openTaskAgentId && !subById.has(openTaskAgentId)) {
      setOpenTaskAgentId(null);
    }
  }, [openTaskAgentId, subById]);

  // Announce fleet total changes politely after initial mount
  useEffect(() => {
    const costStr = fleetTotals.hasCost ? formatCost(fleetTotals.cost) : "";
    const sig = `${fleetTotals.totalAgents}|${fleetTotals.running}|${fleetTotals.waiting}|${costStr}`;
    if (prevTotalsSigRef.current === null) {
      prevTotalsSigRef.current = sig;
      return;
    }
    if (prevTotalsSigRef.current !== sig) {
      prevTotalsSigRef.current = sig;
      const parts = [
        `${fleetTotals.totalAgents} ${fleetTotals.totalAgents === 1 ? "agent" : "agents"}`,
        `${fleetTotals.running} running`,
      ];
      if (fleetTotals.waiting > 0) parts.push(`${fleetTotals.waiting} needs you`);
      if (costStr) parts.push(`total ${costStr}`);
      setAnnouncement(`Fleet updated: ${parts.join(", ")}`);
    }
  }, [fleetTotals, formatCost]);

  // Measure layout & SVG connectors between active main agent and sub-agents
  const measureConnectors = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const narrow = rect.width < 680;
    setIsNarrow(narrow);
    setStageSize({ width: rect.width, height: rect.height });

    if (narrow || !openMainAgent || flatSubNodes.length === 0) {
      setConnectors([]);
      return;
    }

    const next: FleetConnector[] = [];
    for (const node of flatSubNodes) {
      const fromEl =
        node.parentId === openMainAgent.id
          ? mainRefs.current.get(openMainAgent.id)
          : subRefs.current.get(node.parentId);
      const toEl = subRefs.current.get(node.agent.id);
      if (!fromEl || !toEl) continue;
      const r1 = fromEl.getBoundingClientRect();
      const r2 = toEl.getBoundingClientRect();
      if (r1.width === 0 || r2.width === 0) continue;

      const x1 = r1.right - rect.left;
      const y1 = r1.top - rect.top + r1.height / 2;
      const x2 = r2.left - rect.left;
      const y2 = r2.top - rect.top + r2.height / 2;
      const dx = Math.max(20, (x2 - x1) * 0.5);
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const st = node.agent.status ?? "queued";
      const muted = st === "queued" || st === "stopped";
      next.push({
        key: `${node.parentId}->${node.agent.id}`,
        d,
        muted,
        color: node.color,
      });
    }
    setConnectors(next);
  }, [openMainAgent, flatSubNodes]);

  useLayoutEffect(() => {
    measureConnectors();
  }, [measureConnectors]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureConnectors());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measureConnectors]);

  // Close sub-agent tasks dialog on outside click
  useEffect(() => {
    if (!openTaskAgentId) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        !dialogRef.current?.contains(target) &&
        !subRefs.current.get(openTaskAgentId)?.contains(target)
      ) {
        setOpenTaskAgentId(null);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [openTaskAgentId]);

  const closeTaskWindow = (subId: string, restoreFocus = true) => {
    setOpenTaskAgentId(null);
    if (restoreFocus) {
      window.requestAnimationFrame(() => subRefs.current.get(subId)?.focus());
    }
  };

  const openOrToggleSubAgent = (sub: FleetAgent) => {
    onSelect?.(sub);
    const st = sub.status ?? "queued";
    const hasWindowContent =
      (sub.steps && sub.steps.length > 0) ||
      Boolean(sub.ask) ||
      Boolean(sub.error) ||
      (Boolean(onResolve) && (st === "waiting" || st === "failed"));

    if (!hasWindowContent) return;

    if (openTaskAgentId === sub.id) {
      closeTaskWindow(sub.id, true);
    } else {
      setOpenTaskAgentId(sub.id);
      window.requestAnimationFrame(() => {
        if (primaryActionRef.current) {
          primaryActionRef.current.focus();
        } else {
          dialogCloseRef.current?.focus();
        }
      });
    }
  };

  const handleMainKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (agents.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = agents[(idx + 1) % agents.length]!;
      mainRefs.current.get(next.id)?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = agents[(idx - 1 + agents.length) % agents.length]!;
      mainRefs.current.get(prev.id)?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      mainRefs.current.get(agents[0]!.id)?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      mainRefs.current.get(agents[agents.length - 1]!.id)?.focus();
    }
  };

  const handleSubKeyDown = (e: KeyboardEvent<HTMLButtonElement>, subId: string) => {
    if (e.key === "Escape" && openTaskAgentId === subId) {
      e.preventDefault();
      e.stopPropagation();
      closeTaskWindow(subId, true);
      return;
    }
    const idx = flatSubNodes.findIndex((n) => n.agent.id === subId);
    if (idx === -1) return;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      const next = flatSubNodes[(idx + 1) % flatSubNodes.length];
      if (next) subRefs.current.get(next.agent.id)?.focus();
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = flatSubNodes[(idx - 1 + flatSubNodes.length) % flatSubNodes.length];
      if (prev) subRefs.current.get(prev.agent.id)?.focus();
    }
  };

  const renderSubNode = (sub: FleetAgent, depth: number): ReactNode => {
    const meta = subById.get(sub.id);
    const color = meta?.color ?? openMainColor;
    const order = meta?.order ?? 0;
    const status = sub.status ?? "queued";
    const statusWord = STATUS_LABELS[status];
    const muted = status === "queued" || status === "stopped";
    const canResolve = Boolean(onResolve) && (status === "waiting" || status === "failed");
    const hasDialog =
      (sub.steps && sub.steps.length > 0) ||
      Boolean(sub.ask) ||
      Boolean(sub.error) ||
      canResolve;
    const isInteractive = hasDialog || Boolean(onSelect);
    const isDialogOpen = openTaskAgentId === sub.id;
    const tools = normalizeTools(sub.tools);
    const shownTools = tools.slice(0, 3);
    const extraTools = Math.max(0, tools.length - 3);
    const hasCost = Number.isFinite(sub.cost) && (sub.cost ?? 0) >= 0;
    const elapsed =
      sub.started !== undefined ? formatElapsedMs((sub.ended ?? clock) - sub.started) : null;

    const ariaParts = [`${sub.name}, ${statusWord}`];
    if (sub.task) ariaParts.push(sub.task);
    if (hasCost) ariaParts.push(formatCost(sub.cost!));

    const cardButton = (
      <div key={`wrap-${sub.id}`} className="cf-fleet-sub-slot">
        <button
          ref={(el) => {
            if (el) subRefs.current.set(sub.id, el);
            else subRefs.current.delete(sub.id);
          }}
          type="button"
          role="treeitem"
          aria-level={depth}
          aria-selected={isDialogOpen}
          aria-haspopup={hasDialog ? "dialog" : undefined}
          aria-expanded={hasDialog ? isDialogOpen : undefined}
          aria-label={ariaParts.join(", ")}
          tabIndex={isInteractive ? 0 : -1}
          className="cf-fleet-sub-card"
          data-status={status}
          data-muted={muted || undefined}
          style={
            {
              "--cf-fleet-color": color,
              "--cf-fleet-order": order,
              "--cf-fleet-indent": `${(depth - 1) * 18}px`,
            } as CSSProperties
          }
          onClick={() => openOrToggleSubAgent(sub)}
          onKeyDown={(e) => handleSubKeyDown(e, sub.id)}
        >
          <span className="cf-fleet-card-top">
            {sub.logo ? (
              <span className="cf-fleet-logo" aria-hidden="true">{sub.logo}</span>
            ) : (
              <FleetPixelMark seed={sub.id} color={color} />
            )}
            <span className="cf-fleet-name" title={sub.name}>{sub.name}</span>
            <span className="cf-fleet-status-tag" data-status={status}>
              {statusWord}
            </span>
          </span>

          <span className="cf-fleet-task-line" title={sub.task ?? sub.ask ?? sub.error ?? statusWord}>
            {sub.ask ?? sub.error ?? sub.task ?? statusWord}
          </span>

          <span className="cf-fleet-stats-line">
            <span className="cf-fleet-stats-left">
              {sub.model && <span className="cf-fleet-chip">{sub.model}</span>}
              {shownTools.map((t) => (
                <span key={t.name} className="cf-fleet-tool">{t.name}</span>
              ))}
              {extraTools > 0 && <span className="cf-fleet-tool">+{extraTools}</span>}
              {sub.steps && sub.steps.length > 0 && (
                <span className="cf-time">
                  {sub.steps.filter((s) => s.status === "done").length}/{sub.steps.length} steps
                </span>
              )}
            </span>

            <span className="cf-fleet-stats-right">
              {canResolve && (
                <span className="cf-fleet-shortcut-pill" data-status={status} aria-hidden="true">
                  {status === "waiting" ? "Answer" : "Resolve"}
                </span>
              )}
              {elapsed && <span className="cf-time">{elapsed}</span>}
              {hasCost && (
                <span className={cx("cf-time", status === "running" && "cf-fleet-cost-shimmer")}>
                  {formatCost(sub.cost!)}
                </span>
              )}
            </span>
          </span>
        </button>

        {/* Sub-agent Tasks & Resolution Dialog */}
        {isDialogOpen && (
          <div
            ref={dialogRef}
            role="dialog"
            aria-label={`Tasks of ${sub.name}`}
            className="cf-fleet-window"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                closeTaskWindow(sub.id, true);
              }
            }}
          >
            <div className="cf-fleet-window-head">
              <strong>{sub.name}</strong>
              <button
                ref={dialogCloseRef}
                type="button"
                className="cf-fleet-close-btn"
                aria-label={`Close tasks of ${sub.name}`}
                onClick={() => closeTaskWindow(sub.id, true)}
              >
                <CloseIcon />
              </button>
            </div>

            {sub.ask && (
              <p className="cf-fleet-callout" data-tone="warning">
                {sub.ask}
              </p>
            )}
            {sub.error && (
              <p className="cf-fleet-callout" data-tone="danger">
                {sub.error}
              </p>
            )}

            {canResolve && onResolve && (
              <div className="cf-fleet-resolve-row">
                {status === "waiting" ? (
                  <>
                    <Button
                      ref={primaryActionRef}
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        onResolve(sub, "approve");
                        closeTaskWindow(sub.id, true);
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        onResolve(sub, "reject");
                        closeTaskWindow(sub.id, true);
                      }}
                    >
                      Reject
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      ref={primaryActionRef}
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        onResolve(sub, "retry");
                        closeTaskWindow(sub.id, true);
                      }}
                    >
                      Retry
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        onResolve(sub, "dismiss");
                        closeTaskWindow(sub.id, true);
                      }}
                    >
                      Dismiss
                    </Button>
                  </>
                )}
              </div>
            )}

            {sub.steps && sub.steps.length > 0 ? (
              <ol className="cf-fleet-steps">
                {sub.steps.map((step, sIdx) => {
                  const sStatus = step.status ?? "done";
                  const tookStr = formatStepTook(step.took);
                  return (
                    <li
                      key={step.id ?? `${sub.id}-s-${sIdx}`}
                      className="cf-fleet-step"
                      data-status={sStatus}
                      style={{ "--cf-step-idx": sIdx } as CSSProperties}
                    >
                      <span className="cf-fleet-step-dot" data-status={sStatus} aria-hidden="true" />
                      <span className="cf-fleet-step-title">{step.title}</span>
                      {step.tool && <span className="cf-fleet-tool">{step.tool}</span>}
                      {tookStr && <span className="cf-time">{tookStr}</span>}
                    </li>
                  );
                })}
              </ol>
            ) : (
              !sub.ask && !sub.error && <p className="cf-muted">No recorded steps yet.</p>
            )}
          </div>
        )}
      </div>
    );

    if (!sub.children || sub.children.length === 0) {
      return cardButton;
    }

    return (
      <div key={`branch-${sub.id}`} role="group" className="cf-fleet-sub-branch">
        {cardButton}
        <div role="group" className="cf-fleet-sub-children">
          {sub.children.map((child) => renderSubNode(child, depth + 1))}
        </div>
      </div>
    );
  };

  const renderOpenTree = (main: FleetAgent) => {
    const children = main.children ?? [];
    return (
      <div
        id={treeDomId}
        role="tree"
        aria-label={`Sub-agents of ${main.name}`}
        className="cf-fleet-tree"
      >
        {children.length === 0 ? (
          <p className="cf-muted cf-fleet-empty-tree">{main.name} has no sub-agents yet.</p>
        ) : (
          children.map((child) => renderSubNode(child, 1))
        )}
      </div>
    );
  };

  return (
    <section className={cx("cf-card cf-fleet", className)} aria-labelledby={titleId}>
      <header className="cf-card-head cf-fleet-header">
        <Heading id={titleId} className="cf-card-title">
          {title}
        </Heading>

        <div className="cf-fleet-totals">
          <span className="cf-time">
            {fleetTotals.totalAgents} {fleetTotals.totalAgents === 1 ? "agent" : "agents"}
          </span>
          {fleetTotals.running > 0 && (
            <Badge tone="accent">{fleetTotals.running} running</Badge>
          )}
          {fleetTotals.waiting > 0 && (
            <Badge tone="warning">{fleetTotals.waiting} needs you</Badge>
          )}
          {fleetTotals.hasCost && (
            <span className={cx("cf-time cf-fleet-total-cost", anyRunning && "cf-fleet-cost-shimmer")}>
              {formatCost(fleetTotals.cost)}
            </span>
          )}
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div ref={stageRef} className="cf-fleet-stage" data-narrow={isNarrow || undefined}>
        {!isNarrow && connectors.length > 0 && (
          <svg
            className="cf-fleet-svg"
            viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {connectors.map((c) => (
              <path
                key={c.key}
                d={c.d}
                className="cf-fleet-connector"
                data-muted={c.muted || undefined}
                style={{ "--cf-fleet-color": c.color } as CSSProperties}
              />
            ))}
          </svg>
        )}

        <div className="cf-fleet-main-col">
          {agents.map((agent, idx) => {
            const color = agent.color ?? FLEET_PALETTE[idx % FLEET_PALETTE.length]!;
            const status = agent.status ?? "queued";
            const statusWord = STATUS_LABELS[status];
            const rollup = rollups.get(agent.id)!;
            const isOpen = openMainId === agent.id;
            const isFaded = openMainId !== null && !isOpen;
            const tools = normalizeTools(agent.tools);
            const elapsed =
              rollup.earliestStart !== null
                ? formatElapsedMs((status === "running" || rollup.runningCount > 0 ? clock : (rollup.latestEnd ?? clock)) - rollup.earliestStart)
                : null;

            const ringSummary =
              rollup.stepsTotal > 0
                ? `${rollup.stepsDone} of ${rollup.stepsTotal} steps`
                : rollup.subAgents > 0
                  ? `${rollup.doneSubs} of ${rollup.subAgents} sub-agents`
                  : statusWord;

            const ariaParts = [
              `${agent.name}, ${statusWord}`,
              ringSummary,
            ];
            if (rollup.waitingCount > 0 && status !== "waiting") {
              ariaParts.push(`${rollup.waitingCount} needs you`);
            }
            if (rollup.hasCost) ariaParts.push(formatCost(rollup.totalCost));

            return (
              <div key={agent.id} className="cf-fleet-main-entry">
                <button
                  ref={(el) => {
                    if (el) mainRefs.current.set(agent.id, el);
                    else mainRefs.current.delete(agent.id);
                  }}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? treeDomId : undefined}
                  aria-label={ariaParts.join(", ")}
                  className="cf-fleet-main-card"
                  data-open={isOpen || undefined}
                  data-faded={isFaded || undefined}
                  data-status={status}
                  style={{ "--cf-fleet-color": color } as CSSProperties}
                  onClick={() => {
                    onSelect?.(agent);
                    setOpenMainId(isOpen ? null : agent.id);
                  }}
                  onKeyDown={(e) => handleMainKeyDown(e, idx)}
                >
                  <span className="cf-fleet-card-top">
                    <ProgressRing status={status} progress={rollup.progress} />
                    {agent.logo ? (
                      <span className="cf-fleet-logo" aria-hidden="true">{agent.logo}</span>
                    ) : (
                      <FleetPixelMark seed={agent.id} color={color} />
                    )}
                    <span className="cf-fleet-name" title={agent.name}>{agent.name}</span>
                    <span className="cf-fleet-status-tag" data-status={status}>
                      {statusWord}
                    </span>
                  </span>

                  <span className="cf-fleet-task-line" title={agent.task ?? ringSummary}>
                    {agent.task ?? ringSummary}
                  </span>

                  <span className="cf-fleet-stats-line">
                    <span className="cf-fleet-stats-left">
                      <span className="cf-time">{ringSummary}</span>
                      {agent.model && <span className="cf-fleet-chip">{agent.model}</span>}
                      {tools.length > 0 && (
                        <span className="cf-fleet-tool">
                          {tools.length} {tools.length === 1 ? "tool" : "tools"}
                        </span>
                      )}
                    </span>

                    <span className="cf-fleet-stats-right">
                      {rollup.waitingCount > 0 && (
                        <span className="cf-fleet-shortcut-pill" data-status="waiting" aria-hidden="true">
                          {rollup.waitingCount} needs you
                        </span>
                      )}
                      {elapsed && <span className="cf-time">{elapsed}</span>}
                      {rollup.hasCost && (
                        <span className={cx("cf-time", rollup.runningCount > 0 && "cf-fleet-cost-shimmer")}>
                          {formatCost(rollup.totalCost)}
                        </span>
                      )}
                    </span>
                  </span>
                </button>

                {isNarrow && isOpen && (
                  <div className="cf-fleet-inline-tree">{renderOpenTree(agent)}</div>
                )}
              </div>
            );
          })}
        </div>

        {!isNarrow && openMainAgent && (
          <div className="cf-fleet-tree-col">{renderOpenTree(openMainAgent)}</div>
        )}
      </div>
    </section>
  );
}
