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
import { useControlled } from "../lib/hooks.js";
import { CloseIcon } from "../lib/icons.js";
import { Badge } from "./status.js";

export type RouterRequestStatus = "new" | "routing" | "routed" | "escalated" | "done";

export type RouterChannel = "email" | "chat" | "ticket" | "call" | "slack" | (string & {});

export interface RouterTag {
  label: string;
  color?: string;
}

export interface RouterAgent {
  id: string;
  name: string;
  model?: string;
  modelLogo?: ReactNode;
  status?: string;
  activity?: string;
  /** Optional 0–1 load ratio or active count. */
  load?: number;
  /** Optional explicit waiting count in queue. */
  queue?: number;
  /** Marks a human escalation target (full ink pixel square & orange glow). */
  human?: boolean;
  color?: string;
  logo?: ReactNode;
}

export interface RouterRequest {
  id: string;
  title: string;
  from?: string;
  channel?: RouterChannel;
  icon?: ReactNode;
  preview?: string;
  status: RouterRequestStatus;
  /** Destination agent id once routed or escalated. */
  to?: string;
  /** Router certainty from 0 to 1. */
  confidence?: number;
  /** Candidate scores per agent id (0 to 1). */
  scores?: Record<string, number>;
  /** Explanation of why the router chose this target. */
  reason?: string;
  /** Up to 3 small tags displayed on the request card. */
  tags?: (string | RouterTag)[];
}

export interface AgentRouterProps {
  /** Central router agent evaluating incoming requests. */
  router: RouterAgent;
  /** Target specialist agents and human escalation targets. */
  agents: RouterAgent[];
  /** Requests ordered newest first. */
  requests: RouterRequest[];
  /** Layout mode: vertical lanes with queues (default) or left-to-right columns. */
  layout?: "lanes" | "columns";
  /** Default model maker logo shown before model names when an agent has no own modelLogo. */
  modelLogo?: ReactNode;
  /** Maximum visible requests in the left column of "columns" layout (default 4). */
  max?: number;
  /** Enables rerouting buttons inside an open request's explanation dialog. */
  onReroute?: (request: RouterRequest, agentId: string) => void;
  /** Called when a request card is opened. */
  onSelect?: (request: RouterRequest) => void;
  /** Controlled open request id for the routing explanation dialog. */
  openRequestId?: string | null;
  defaultOpenRequestId?: string | null;
  onOpenRequestChange?: (id: string | null) => void;
  /** Controlled isolated target agent id. */
  selectedAgentId?: string | null;
  defaultSelectedAgentId?: string | null;
  onSelectedAgentChange?: (id: string | null) => void;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const ROUTER_PALETTE = ["#0b63c4", "#7c3aed", "#0d9488", "#2563eb", "#db2777", "#059669"];
const HUMAN_GLOW_COLOR = "#d97706";

const REQUEST_STATUS_LABELS: Record<RouterRequestStatus, string> = {
  new: "New",
  routing: "Routing",
  routed: "Routed",
  escalated: "Escalated",
  done: "Done",
};

function normalizeTags(tags?: (string | RouterTag)[]): RouterTag[] {
  if (!tags) return [];
  return tags.slice(0, 3).map((t) => (typeof t === "string" ? { label: t } : t));
}

function clamp01(value: number | undefined): number | null {
  if (value === undefined || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, value));
}

function formatPct(value: number | undefined): string | null {
  const c = clamp01(value);
  if (c === null) return null;
  return `${Math.round(c * 100)}%`;
}

function RouterPixelMark({
  seed,
  color,
  human,
  twinkle,
}: {
  seed: string;
  color: string;
  human?: boolean;
  twinkle?: boolean;
}) {
  if (human) {
    return (
      <span
        className="cf-router-mark"
        data-human="true"
        style={{ "--cf-router-color": HUMAN_GLOW_COLOR } as CSSProperties}
        aria-hidden="true"
      >
        <svg viewBox="0 0 4 4" width="14" height="14">
          <rect x="0.3" y="0.3" width="3.4" height="3.4" rx="0.6" fill="currentColor" />
        </svg>
      </span>
    );
  }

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
    <span
      className="cf-router-mark"
      data-twinkle={twinkle || undefined}
      style={{ "--cf-router-color": color } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width="14" height="14">
        {cells.map((idx) => (
          <rect
            key={idx}
            x={idx % 4}
            y={Math.floor(idx / 4)}
            width="0.9"
            height="0.9"
            rx="0.16"
            fill="currentColor"
          />
        ))}
      </svg>
    </span>
  );
}

function ChannelGlyph({ channel }: { channel?: RouterChannel }) {
  switch (channel) {
    case "email":
      return (
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <rect x="2" y="3.5" width="12" height="9" rx="1.5" />
          <path d="M2.5 4.5L8 8.5l5.5-4" />
        </svg>
      );
    case "chat":
    case "slack":
      return (
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <path d="M3 3.5h10a1.5 1.5 0 011.5 1.5v5a1.5 1.5 0 01-1.5 1.5H6l-3.5 2.5v-9A1.5 1.5 0 013 3.5z" />
        </svg>
      );
    case "call":
      return (
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <path d="M4.2 2.8h2l1 2.6-1.4 1.2a8.5 8.5 0 003.6 3.6l1.2-1.4 2.6 1v2a1.4 1.4 0 01-1.5 1.4A10.4 10.4 0 012.8 4.3a1.4 1.4 0 011.4-1.5z" />
        </svg>
      );
    case "ticket":
    default:
      return (
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <rect x="2.5" y="3" width="11" height="10" rx="1.5" />
          <path d="M5 6.5h6M5 9.5h4" />
        </svg>
      );
  }
}

interface RouterConnector {
  key: string;
  d: string;
  color: string;
  active: boolean;
  dimmed: boolean;
  dashed?: boolean;
}

/** Visualizes a router agent dispatching incoming requests to specialist agents or human escalation with confidence scores and live rerouting. */
export function AgentRouter({
  router,
  agents,
  requests,
  layout = "lanes",
  modelLogo,
  max = 4,
  onReroute,
  onSelect,
  openRequestId: openRequestIdProp,
  defaultOpenRequestId = null,
  onOpenRequestChange,
  selectedAgentId: selectedAgentIdProp,
  defaultSelectedAgentId = null,
  onSelectedAgentChange,
  title = "Agent Router",
  headingLevel = 3,
  className,
}: AgentRouterProps) {
  const [openRequestId, setOpenRequestId] = useControlled<string | null>(
    openRequestIdProp,
    defaultOpenRequestId,
    onOpenRequestChange,
  );
  const [selectedAgentId, setSelectedAgentId] = useControlled<string | null>(
    selectedAgentIdProp,
    defaultSelectedAgentId,
    onSelectedAgentChange,
  );

  const [showAllColumnsRequests, setShowAllColumnsRequests] = useState(false);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [isNarrow, setIsNarrow] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 820, height: 420 });
  const [connectors, setConnectors] = useState<RouterConnector[]>([]);

  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const dialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const prevRouteStateRef = useRef<Map<string, string> | null>(null);

  const agentColorMap = useMemo(() => {
    const map = new Map<string, string>();
    let paletteIdx = 0;
    for (const agent of agents) {
      if (agent.color) {
        map.set(agent.id, agent.color);
      } else if (agent.human) {
        map.set(agent.id, HUMAN_GLOW_COLOR);
      } else {
        map.set(agent.id, ROUTER_PALETTE[paletteIdx % ROUTER_PALETTE.length]!);
        paletteIdx += 1;
      }
    }
    return map;
  }, [agents]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  // Active focal request driving the router's confidence bar & light pulse
  const focalRequest = useMemo(() => {
    if (openRequestId) {
      const found = requests.find((r) => r.id === openRequestId);
      if (found) return found;
    }
    const routingReq = requests.find((r) => r.status === "routing");
    if (routingReq) return routingReq;
    const latestDispatched = requests.find(
      (r) => (r.status === "routed" || r.status === "escalated") && r.to,
    );
    return latestDispatched ?? requests[0] ?? null;
  }, [requests, openRequestId]);

  const routerConfidence = clamp01(focalRequest?.confidence);
  const isRouterReading =
    router.status === "routing" ||
    router.status === "reading" ||
    requests.some((r) => r.status === "routing");

  // Partition requests for "lanes" vs "columns"
  const safeMax = Math.max(1, max);

  const lanesPartition = useMemo(() => {
    const incoming: RouterRequest[] = [];
    const byAgent = new Map<string, RouterRequest[]>();
    for (const a of agents) byAgent.set(a.id, []);

    for (const req of requests) {
      const hasValidTarget = Boolean(req.to && agentById.has(req.to));
      if (
        (req.status === "routed" || req.status === "escalated" || req.status === "done") &&
        hasValidTarget
      ) {
        byAgent.get(req.to!)!.push(req);
      } else {
        incoming.push(req);
      }
    }

    // Ensure the top incoming slot shows the latest request if everything is already routed
    // while keeping every request accessible in a single place
    return { incoming, byAgent };
  }, [requests, agents, agentById]);

  const columnsVisibleRequests = useMemo(() => {
    if (showAllColumnsRequests || requests.length <= safeMax) return requests;
    return requests.slice(0, safeMax);
  }, [requests, safeMax, showAllColumnsRequests]);

  const hiddenColumnsCount = Math.max(0, requests.length - columnsVisibleRequests.length);

  const specialistAgents = useMemo(
    () => (layout === "lanes" ? agents.filter((a) => !a.human) : agents),
    [agents, layout],
  );

  const humanAgentsInLanes = useMemo(
    () => (layout === "lanes" ? agents.filter((a) => a.human) : []),
    [agents, layout],
  );

  // Ordered navigation keys for single-tab-stop roving focus across the map
  const navOrder = useMemo(() => {
    const keys: string[] = [];
    if (layout === "columns") {
      for (const req of columnsVisibleRequests) keys.push(`req:${req.id}`);
      keys.push(`router:${router.id}`);
      for (const agent of agents) keys.push(`agent:${agent.id}`);
    } else {
      for (const req of lanesPartition.incoming) keys.push(`req:${req.id}`);
      keys.push(`router:${router.id}`);
      for (const human of humanAgentsInLanes) {
        keys.push(`agent:${human.id}`);
        const hReqs = lanesPartition.byAgent.get(human.id) ?? [];
        for (const req of hReqs) keys.push(`req:${req.id}`);
      }
      for (const agent of specialistAgents) {
        keys.push(`agent:${agent.id}`);
        const qReqs = lanesPartition.byAgent.get(agent.id) ?? [];
        for (const req of qReqs) keys.push(`req:${req.id}`);
      }
    }
    return keys;
  }, [
    layout,
    columnsVisibleRequests,
    router.id,
    agents,
    lanesPartition,
    humanAgentsInLanes,
    specialistAgents,
  ]);

  const activeTabKey = useMemo(() => {
    if (focusedKey && navOrder.includes(focusedKey)) return focusedKey;
    return navOrder[0] ?? `router:${router.id}`;
  }, [focusedKey, navOrder, router.id]);

  // Announce newly routed or escalated requests politely after mount
  useEffect(() => {
    const current = new Map<string, string>();
    for (const r of requests) {
      current.set(r.id, `${r.status}|${r.to ?? ""}`);
    }
    if (prevRouteStateRef.current === null) {
      prevRouteStateRef.current = current;
      return;
    }
    for (const r of requests) {
      const sig = `${r.status}|${r.to ?? ""}`;
      const prev = prevRouteStateRef.current.get(r.id);
      if (prev !== sig) {
        const target = r.to ? agentById.get(r.to) : undefined;
        const pct = formatPct(r.confidence);
        if (r.status === "routed" && target) {
          setAnnouncement(
            `${r.title} routed to ${target.name}${pct ? `, ${pct} sure` : ""}.`,
          );
          break;
        }
        if (r.status === "escalated") {
          setAnnouncement(
            `${r.title} escalated${target ? ` to ${target.name}` : " to human review"}.`,
          );
          break;
        }
        if (r.status === "done") {
          setAnnouncement(`${r.title} completed.`);
          break;
        }
      }
    }
    prevRouteStateRef.current = current;
  }, [requests, agentById]);

  const openRequest = useMemo(
    () => (openRequestId ? requests.find((r) => r.id === openRequestId) ?? null : null),
    [requests, openRequestId],
  );

  // Close open request dialog on outside click
  useEffect(() => {
    if (!openRequest) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        !dialogRef.current?.contains(target) &&
        !nodeRefs.current.get(`req:${openRequest.id}`)?.contains(target)
      ) {
        setOpenRequestId(null);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [openRequest, setOpenRequestId]);

  const closeDialog = useCallback(
    (restoreRequestId?: string | null) => {
      const idToFocus = restoreRequestId ?? openRequestId;
      setOpenRequestId(null);
      if (idToFocus) {
        window.requestAnimationFrame(() => {
          nodeRefs.current.get(`req:${idToFocus}`)?.focus();
        });
      }
    },
    [openRequestId, setOpenRequestId],
  );

  // Measure connectors across stage
  const measureConnectors = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const narrow = rect.width < 640;
    setIsNarrow(narrow);
    setStageSize({ width: rect.width, height: rect.height });

    if (narrow) {
      setConnectors([]);
      return;
    }

    const routerEl = nodeRefs.current.get(`router:${router.id}`);
    if (!routerEl) {
      setConnectors([]);
      return;
    }
    const rRouter = routerEl.getBoundingClientRect();
    if (rRouter.width === 0) return;

    const next: RouterConnector[] = [];

    if (layout === "columns") {
      // Request (left) -> Router (center)
      for (const req of columnsVisibleRequests) {
        const reqEl = nodeRefs.current.get(`req:${req.id}`);
        if (!reqEl) continue;
        const rReq = reqEl.getBoundingClientRect();
        if (rReq.width === 0) continue;

        const x1 = rReq.right - rect.left;
        const y1 = rReq.top - rect.top + rReq.height / 2;
        const x2 = rRouter.left - rect.left;
        const y2 = rRouter.top - rect.top + rRouter.height / 2;
        const dx = Math.max(18, (x2 - x1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isFocal = focalRequest?.id === req.id;
        const targetColor =
          (req.to && agentColorMap.get(req.to)) ?? "var(--cf-accent)";
        const dimmed = Boolean(selectedAgentId && req.to !== selectedAgentId);

        next.push({
          key: `in-${req.id}`,
          d,
          color: req.status === "escalated" ? HUMAN_GLOW_COLOR : targetColor,
          active:
            isFocal &&
            (req.status === "routing" || req.status === "routed" || req.status === "escalated"),
          dimmed,
        });
      }

      // Router (center) -> Agent (right)
      for (const agent of agents) {
        const agEl = nodeRefs.current.get(`agent:${agent.id}`);
        if (!agEl) continue;
        const rAg = agEl.getBoundingClientRect();
        if (rAg.width === 0) continue;

        const x1 = rRouter.right - rect.left;
        const y1 = rRouter.top - rect.top + rRouter.height / 2;
        const x2 = rAg.left - rect.left;
        const y2 = rAg.top - rect.top + rAg.height / 2;
        const dx = Math.max(18, (x2 - x1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const color = agentColorMap.get(agent.id) ?? "var(--cf-accent)";
        const active =
          Boolean(focalRequest) &&
          focalRequest?.to === agent.id &&
          (focalRequest.status === "routed" || focalRequest.status === "escalated");
        const dimmed = Boolean(selectedAgentId && selectedAgentId !== agent.id);

        next.push({
          key: `out-${agent.id}`,
          d,
          color,
          active,
          dimmed,
          dashed: agent.human,
        });
      }
    } else {
      // Lanes layout: Top incoming -> Router -> Bottom agents (+ right Human tag)
      for (const req of lanesPartition.incoming) {
        const reqEl = nodeRefs.current.get(`req:${req.id}`);
        if (!reqEl) continue;
        const rReq = reqEl.getBoundingClientRect();
        if (rReq.width === 0) continue;

        const x1 = rReq.left - rect.left + rReq.width / 2;
        const y1 = rReq.bottom - rect.top;
        const x2 = rRouter.left - rect.left + rRouter.width / 2;
        const y2 = rRouter.top - rect.top;
        const dy = Math.max(14, (y2 - y1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;

        next.push({
          key: `lane-in-${req.id}`,
          d,
          color: "var(--cf-accent)",
          active: req.status === "routing" || focalRequest?.id === req.id,
          dimmed: Boolean(selectedAgentId),
        });
      }

      for (const agent of specialistAgents) {
        const agEl = nodeRefs.current.get(`agent:${agent.id}`);
        if (!agEl) continue;
        const rAg = agEl.getBoundingClientRect();
        if (rAg.width === 0) continue;

        const x1 = rRouter.left - rect.left + rRouter.width / 2;
        const y1 = rRouter.bottom - rect.top;
        const x2 = rAg.left - rect.left + rAg.width / 2;
        const y2 = rAg.top - rect.top;
        const dy = Math.max(16, (y2 - y1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const color = agentColorMap.get(agent.id) ?? "var(--cf-accent)";
        const active =
          Boolean(focalRequest) &&
          focalRequest?.to === agent.id &&
          (focalRequest.status === "routed" || focalRequest.status === "escalated");
        const dimmed = Boolean(selectedAgentId && selectedAgentId !== agent.id);

        next.push({
          key: `lane-out-${agent.id}`,
          d,
          color,
          active,
          dimmed,
        });
      }

      for (const human of humanAgentsInLanes) {
        const hEl = nodeRefs.current.get(`agent:${human.id}`);
        if (!hEl) continue;
        const rH = hEl.getBoundingClientRect();
        if (rH.width === 0) continue;

        const x1 = rRouter.right - rect.left;
        const y1 = rRouter.top - rect.top + rRouter.height / 2;
        const x2 = rH.left - rect.left;
        const y2 = rH.top - rect.top + rH.height / 2;
        const dx = Math.max(14, (x2 - x1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const active =
          Boolean(focalRequest) &&
          focalRequest?.to === human.id &&
          (focalRequest.status === "escalated" || focalRequest.status === "routed");
        const dimmed = Boolean(selectedAgentId && selectedAgentId !== human.id);

        next.push({
          key: `lane-human-${human.id}`,
          d,
          color: HUMAN_GLOW_COLOR,
          active,
          dimmed,
          dashed: true,
        });
      }
    }

    setConnectors(next);
  }, [
    router.id,
    layout,
    columnsVisibleRequests,
    agents,
    focalRequest,
    agentColorMap,
    selectedAgentId,
    lanesPartition,
    specialistAgents,
    humanAgentsInLanes,
  ]);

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

  const moveFocusByIndex = (nextIdx: number) => {
    if (navOrder.length === 0) return;
    const clamped = ((nextIdx % navOrder.length) + navOrder.length) % navOrder.length;
    const key = navOrder[clamped]!;
    setFocusedKey(key);
    nodeRefs.current.get(key)?.focus();
  };

  const handleMapNodeKeyDown = (e: KeyboardEvent<HTMLButtonElement>, key: string) => {
    if (e.key === "Escape") {
      if (openRequestId) {
        e.preventDefault();
        e.stopPropagation();
        closeDialog(openRequestId);
        return;
      }
      if (selectedAgentId) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedAgentId(null);
        setAnnouncement("Cleared agent filter.");
        return;
      }
    }

    const idx = navOrder.indexOf(key);
    if (idx === -1) return;

    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      moveFocusByIndex(idx + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      moveFocusByIndex(idx - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      moveFocusByIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      moveFocusByIndex(navOrder.length - 1);
    }
  };

  const handleRequestActivate = (req: RouterRequest) => {
    setFocusedKey(`req:${req.id}`);
    if (openRequestId === req.id) {
      closeDialog(req.id);
      return;
    }
    onSelect?.(req);
    setOpenRequestId(req.id);
    window.requestAnimationFrame(() => {
      dialogCloseRef.current?.focus();
    });
  };

  const handleAgentActivate = (agent: RouterAgent) => {
    setFocusedKey(`agent:${agent.id}`);
    const next = selectedAgentId === agent.id ? null : agent.id;
    setSelectedAgentId(next);
    setAnnouncement(
      next ? `Showing requests routed to ${agent.name}.` : "Showing all requests.",
    );
  };

  const renderRequestCard = (req: RouterRequest, compact = false) => {
    const key = `req:${req.id}`;
    const target = req.to ? agentById.get(req.to) : undefined;
    const statusWord = REQUEST_STATUS_LABELS[req.status];
    const pct = formatPct(req.confidence);
    const color =
      req.status === "escalated" || target?.human
        ? HUMAN_GLOW_COLOR
        : (req.to && agentColorMap.get(req.to)) ?? "var(--cf-accent)";
    const isDimmed = Boolean(selectedAgentId && req.to !== selectedAgentId);
    const isOpen = openRequestId === req.id;
    const tags = normalizeTags(req.tags);

    const labelParts: string[] = [req.title];
    if (req.from) labelParts[0] = `${req.title}, from ${req.from}`;
    const statusSegment: string[] = [statusWord];
    if (target) statusSegment.push(`to ${target.name}`);
    if (pct) statusSegment.push(`${pct} sure`);

    const fullAriaLabel = `${labelParts.join(", ")}: ${statusSegment.join(", ")}`;

    return (
      <button
        key={req.id}
        ref={(el) => {
          if (el) nodeRefs.current.set(key, el);
          else nodeRefs.current.delete(key);
        }}
        type="button"
        tabIndex={activeTabKey === key ? 0 : -1}
        aria-label={fullAriaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="cf-router-req-card"
        data-compact={compact || undefined}
        data-status={req.status}
        data-open={isOpen || undefined}
        data-dimmed={isDimmed || undefined}
        style={{ "--cf-router-color": color } as CSSProperties}
        onFocus={() => setFocusedKey(key)}
        onClick={() => handleRequestActivate(req)}
        onKeyDown={(e) => handleMapNodeKeyDown(e, key)}
      >
        <span className="cf-router-req-top">
          <span className="cf-router-channel-tile" aria-hidden="true">
            {req.icon ?? <ChannelGlyph channel={req.channel} />}
          </span>
          <span className="cf-router-req-title" title={req.title}>
            {req.title}
          </span>
          {pct && (
            <span className="cf-router-req-conf" data-status={req.status}>
              {pct}
            </span>
          )}
        </span>

        {(req.from || req.preview || target) && (
          <span className="cf-router-req-sub" title={req.preview ?? req.from}>
            {req.from ? (
              <span className="cf-router-req-from">{req.from}</span>
            ) : (
              req.preview && <span>{req.preview}</span>
            )}
            <span className="cf-router-req-state" data-status={req.status}>
              {target ? `→ ${target.name}` : statusWord}
            </span>
          </span>
        )}

        {tags.length > 0 && (
          <span className="cf-router-tags">
            {tags.map((tag) => (
              <span
                key={tag.label}
                className="cf-router-tag"
                data-tinted={Boolean(tag.color) || undefined}
                style={
                  tag.color ? ({ "--cf-tag-color": tag.color } as CSSProperties) : undefined
                }
              >
                {tag.label}
              </span>
            ))}
          </span>
        )}
      </button>
    );
  };

  const renderRouterCard = () => {
    const key = `router:${router.id}`;
    const pct = formatPct(focalRequest?.confidence);
    const routerLogo = router.modelLogo ?? modelLogo;
    const routerColor = router.color ?? "var(--cf-accent)";
    const activityLine =
      router.activity ??
      (focalRequest
        ? focalRequest.status === "routing"
          ? `Reading "${focalRequest.title}"…`
          : focalRequest.reason ?? `Dispatched "${focalRequest.title}"`
        : "Waiting for incoming requests");

    return (
      <button
        ref={(el) => {
          if (el) nodeRefs.current.set(key, el);
          else nodeRefs.current.delete(key);
        }}
        type="button"
        tabIndex={activeTabKey === key ? 0 : -1}
        aria-label={`${router.name} router${router.model ? `, ${router.model}` : ""}${pct ? `, ${pct} confidence` : ""}`}
        className="cf-router-center-card"
        data-reading={isRouterReading || undefined}
        style={{ "--cf-router-color": routerColor } as CSSProperties}
        onFocus={() => setFocusedKey(key)}
        onClick={() => {
          setFocusedKey(key);
          if (selectedAgentId) {
            setSelectedAgentId(null);
            setAnnouncement("Showing all requests.");
          }
        }}
        onKeyDown={(e) => handleMapNodeKeyDown(e, key)}
      >
        <span className="cf-router-card-head">
          {router.logo ? (
            <span className="cf-router-logo" aria-hidden="true">
              {router.logo}
            </span>
          ) : (
            <RouterPixelMark
              seed={router.id}
              color={routerColor}
              twinkle={isRouterReading}
            />
          )}
          <span className="cf-router-name" title={router.name}>
            {router.name}
          </span>
          {router.model && (
            <span className="cf-router-model">
              {routerLogo && (
                <span className="cf-router-model-logo" aria-hidden="true">
                  {routerLogo}
                </span>
              )}
              {router.model}
            </span>
          )}
        </span>

        <span
          className={cx("cf-router-activity", isRouterReading && "cf-router-shimmer")}
          title={activityLine}
        >
          {activityLine}
        </span>

        <span className="cf-router-conf-row">
          <span className="cf-router-conf-bar" aria-hidden="true">
            <span
              className="cf-router-conf-fill"
              style={{
                width: routerConfidence !== null ? `${Math.round(routerConfidence * 100)}%` : "0%",
              }}
            />
          </span>
          <span className="cf-time">{pct ?? "—"}</span>
        </span>
      </button>
    );
  };

  const renderAgentCard = (agent: RouterAgent) => {
    const key = `agent:${agent.id}`;
    const color = agentColorMap.get(agent.id) ?? "var(--cf-accent)";
    const assigned = requests.filter((r) => r.to === agent.id);
    const waitingCount =
      agent.queue ?? assigned.filter((r) => r.status !== "done").length;
    const isLit =
      Boolean(focalRequest) &&
      focalRequest?.to === agent.id &&
      (focalRequest.status === "routed" || focalRequest.status === "escalated");
    const isSelected = selectedAgentId === agent.id;
    const isDimmed = Boolean(selectedAgentId && !isSelected);
    const mLogo = agent.modelLogo ?? modelLogo;

    return (
      <button
        key={agent.id}
        ref={(el) => {
          if (el) nodeRefs.current.set(key, el);
          else nodeRefs.current.delete(key);
        }}
        type="button"
        tabIndex={activeTabKey === key ? 0 : -1}
        aria-pressed={isSelected}
        aria-label={`${agent.name}${agent.human ? " (Human)" : ""}${agent.model ? `, ${agent.model}` : ""}, ${waitingCount} ${waitingCount === 1 ? "request" : "requests"}`}
        className="cf-router-agent-card"
        data-human={agent.human || undefined}
        data-lit={isLit || undefined}
        data-selected={isSelected || undefined}
        data-dimmed={isDimmed || undefined}
        style={{ "--cf-router-color": color } as CSSProperties}
        onFocus={() => setFocusedKey(key)}
        onClick={() => handleAgentActivate(agent)}
        onKeyDown={(e) => handleMapNodeKeyDown(e, key)}
      >
        <span className="cf-router-card-head">
          {agent.logo ? (
            <span className="cf-router-logo" aria-hidden="true">
              {agent.logo}
            </span>
          ) : (
            <RouterPixelMark
              seed={agent.id}
              color={color}
              human={agent.human}
              twinkle={isLit && !agent.human}
            />
          )}
          <span className="cf-router-name" title={agent.name}>
            {agent.name}
          </span>
          <span className="cf-router-queue-pill">
            {waitingCount}
          </span>
        </span>

        {(agent.activity || agent.model || agent.human) && (
          <span className="cf-router-agent-meta">
            {agent.human && <span className="cf-router-human-badge">Human</span>}
            {agent.model && (
              <span className="cf-router-model">
                {mLogo && (
                  <span className="cf-router-model-logo" aria-hidden="true">
                    {mLogo}
                  </span>
                )}
                {agent.model}
              </span>
            )}
            {agent.activity && (
              <span className="cf-router-agent-act" title={agent.activity}>
                {agent.activity}
              </span>
            )}
          </span>
        )}
      </button>
    );
  };

  const routedTotal = requests.filter(
    (r) => r.status === "routed" || r.status === "done",
  ).length;
  const escalatedTotal = requests.filter((r) => r.status === "escalated").length;

  return (
    <section
      className={cx("cf-card cf-router", className)}
      aria-labelledby={titleId}
      data-layout={layout}
    >
      <header className="cf-card-head cf-router-header">
        <Heading id={titleId} className="cf-card-title">
          {title}
        </Heading>

        <div className="cf-router-summary">
          <span className="cf-time">
            {requests.length} {requests.length === 1 ? "request" : "requests"}
          </span>
          {routedTotal > 0 && <Badge tone="accent">{routedTotal} routed</Badge>}
          {escalatedTotal > 0 && (
            <Badge tone="warning">{escalatedTotal} escalated</Badge>
          )}
          {selectedAgentId && (
            <button
              type="button"
              className="cf-router-clear-filter"
              onClick={() => setSelectedAgentId(null)}
            >
              Show all
            </button>
          )}
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div
        ref={stageRef}
        className="cf-router-stage"
        data-layout={layout}
        data-narrow={isNarrow || undefined}
      >
        {!isNarrow && connectors.length > 0 && (
          <svg
            className="cf-router-svg"
            viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {connectors.map((c) => (
              <g key={c.key}>
                <path
                  d={c.d}
                  className="cf-router-connector"
                  data-dimmed={c.dimmed || undefined}
                  data-dashed={c.dashed || undefined}
                  style={{ "--cf-router-color": c.color } as CSSProperties}
                />
                {c.active && !c.dimmed && (
                  <path
                    d={c.d}
                    pathLength={100}
                    className="cf-router-pulse"
                    style={{ "--cf-router-color": c.color } as CSSProperties}
                  />
                )}
              </g>
            ))}
          </svg>
        )}

        {layout === "columns" ? (
          <div className="cf-router-columns">
            <div className="cf-router-col cf-router-col-requests">
              {columnsVisibleRequests.length === 0 ? (
                <p className="cf-muted cf-router-empty">No incoming requests.</p>
              ) : (
                columnsVisibleRequests.map((req) => renderRequestCard(req))
              )}
              {hiddenColumnsCount > 0 && (
                <button
                  type="button"
                  className="cf-router-more-btn"
                  onClick={() => setShowAllColumnsRequests(true)}
                >
                  +{hiddenColumnsCount} more
                </button>
              )}
              {showAllColumnsRequests && requests.length > safeMax && (
                <button
                  type="button"
                  className="cf-router-more-btn"
                  onClick={() => setShowAllColumnsRequests(false)}
                >
                  Show fewer
                </button>
              )}
            </div>

            <div className="cf-router-col cf-router-col-center">{renderRouterCard()}</div>

            <div className="cf-router-col cf-router-col-agents">
              {agents.map((agent) => renderAgentCard(agent))}
            </div>
          </div>
        ) : (
          <div className="cf-router-lanes">
            {/* Top incoming request lane */}
            <div className="cf-router-top-lane">
              {lanesPartition.incoming.length > 0 ? (
                lanesPartition.incoming.map((req) => renderRequestCard(req))
              ) : (
                <p className="cf-muted cf-router-incoming-idle">
                  All incoming requests dispatched
                </p>
              )}
            </div>

            {/* Middle router + right-hand Human escalation tag/branch */}
            <div className="cf-router-middle-lane">
              <div className="cf-router-middle-center">{renderRouterCard()}</div>

              {humanAgentsInLanes.length > 0 && (
                <div className="cf-router-human-branch">
                  {humanAgentsInLanes.map((human) => {
                    const hKey = `agent:${human.id}`;
                    const hReqs = lanesPartition.byAgent.get(human.id) ?? [];
                    const waiting =
                      human.queue ?? hReqs.filter((r) => r.status !== "done").length;
                    const isLit =
                      Boolean(focalRequest) &&
                      focalRequest?.to === human.id &&
                      (focalRequest.status === "escalated" ||
                        focalRequest.status === "routed");
                    const isSelected = selectedAgentId === human.id;
                    const isDimmed = Boolean(selectedAgentId && !isSelected);

                    return (
                      <div key={human.id} className="cf-router-human-slot">
                        <button
                          ref={(el) => {
                            if (el) nodeRefs.current.set(hKey, el);
                            else nodeRefs.current.delete(hKey);
                          }}
                          type="button"
                          tabIndex={activeTabKey === hKey ? 0 : -1}
                          aria-pressed={isSelected}
                          aria-label={`Human escalation: ${human.name}, ${waiting} waiting`}
                          className="cf-router-human-pill"
                          data-lit={isLit || undefined}
                          data-selected={isSelected || undefined}
                          data-dimmed={isDimmed || undefined}
                          onFocus={() => setFocusedKey(hKey)}
                          onClick={() => handleAgentActivate(human)}
                          onKeyDown={(e) => handleMapNodeKeyDown(e, hKey)}
                        >
                          <RouterPixelMark
                            seed={human.id}
                            color={HUMAN_GLOW_COLOR}
                            human
                          />
                          <span className="cf-router-human-tag-text">Human</span>
                          <span className="cf-router-human-name">{human.name}</span>
                          <span className="cf-router-queue-pill">{waiting}</span>
                        </button>

                        {hReqs.length > 0 && (
                          <div className="cf-router-human-queue">
                            {hReqs.map((req) => renderRequestCard(req, true))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom agents side by side, each with its task queue below */}
            <div className="cf-router-bottom-agents">
              {specialistAgents.map((agent) => {
                const queued = lanesPartition.byAgent.get(agent.id) ?? [];
                return (
                  <div key={agent.id} className="cf-router-agent-column">
                    {renderAgentCard(agent)}
                    <div className="cf-router-task-queue">
                      {queued.length === 0 ? (
                        <span className="cf-muted cf-router-queue-empty">Queue empty</span>
                      ) : (
                        queued.map((req) => renderRequestCard(req, true))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Open Request Routing Explanation Dialog */}
        {openRequest && (
          <div
            ref={dialogRef}
            role="dialog"
            aria-label={`Routing details for ${openRequest.title}`}
            className="cf-router-dialog"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                closeDialog(openRequest.id);
              }
            }}
          >
            <div className="cf-router-dialog-head">
              <div className="cf-router-dialog-title-wrap">
                <strong className="cf-router-dialog-title">{openRequest.title}</strong>
                <span className="cf-time">
                  {openRequest.from ? `From ${openRequest.from} · ` : ""}
                  {REQUEST_STATUS_LABELS[openRequest.status]}
                  {openRequest.to && agentById.get(openRequest.to)
                    ? ` → ${agentById.get(openRequest.to)!.name}`
                    : ""}
                </span>
              </div>

              <button
                ref={dialogCloseRef}
                type="button"
                className="cf-router-close-btn"
                aria-label={`Close routing details for ${openRequest.title}`}
                onClick={() => closeDialog(openRequest.id)}
              >
                <CloseIcon />
              </button>
            </div>

            {openRequest.preview && (
              <p className="cf-router-dialog-preview">{openRequest.preview}</p>
            )}

            {openRequest.confidence !== undefined && (
              <div className="cf-router-dialog-conf">
                <span>Confidence</span>
                <span className="cf-router-conf-bar" aria-hidden="true">
                  <span
                    className="cf-router-conf-fill"
                    style={{
                      width: `${Math.round((clamp01(openRequest.confidence) ?? 0) * 100)}%`,
                    }}
                  />
                </span>
                <strong>{formatPct(openRequest.confidence)}</strong>
              </div>
            )}

            {openRequest.reason && (
              <p className="cf-router-dialog-reason">{openRequest.reason}</p>
            )}

            {openRequest.scores && Object.keys(openRequest.scores).length > 0 && (
              <div className="cf-router-scores">
                <span className="cf-muted">Candidate scores</span>
                <ul className="cf-router-score-list">
                  {agents.map((ag) => {
                    const sc = clamp01(openRequest.scores?.[ag.id]);
                    if (sc === null) return null;
                    const chosen = openRequest.to === ag.id;
                    const agColor = agentColorMap.get(ag.id) ?? "var(--cf-accent)";
                    return (
                      <li
                        key={ag.id}
                        className="cf-router-score-row"
                        data-chosen={chosen || undefined}
                      >
                        <span className="cf-router-score-name">
                          {ag.name}
                          {ag.human ? " (Human)" : ""}
                        </span>
                        <span className="cf-router-score-track" aria-hidden="true">
                          <span
                            className="cf-router-score-fill"
                            style={{
                              width: `${Math.round(sc * 100)}%`,
                              background: agColor,
                            }}
                          />
                        </span>
                        <span className="cf-time">{Math.round(sc * 100)}%</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {onReroute && (
              <div className="cf-router-reroute">
                <span className="cf-muted">Send to agent</span>
                <div className="cf-router-reroute-btns">
                  {agents.map((ag) => {
                    const isCurrent = openRequest.to === ag.id;
                    const agColor = agentColorMap.get(ag.id) ?? "var(--cf-accent)";
                    return (
                      <button
                        key={ag.id}
                        type="button"
                        aria-pressed={isCurrent}
                        className="cf-router-reroute-btn"
                        data-current={isCurrent || undefined}
                        style={{ "--cf-router-color": agColor } as CSSProperties}
                        onClick={() => {
                          onReroute(openRequest, ag.id);
                          setAnnouncement(
                            `Rerouted ${openRequest.title} to ${ag.name}.`,
                          );
                        }}
                      >
                        <RouterPixelMark
                          seed={ag.id}
                          color={agColor}
                          human={ag.human}
                        />
                        <span>{ag.name}</span>
                        {isCurrent && (
                          <span className="cf-router-current-tag">Current</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
