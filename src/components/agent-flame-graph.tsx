"use client";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronRightIcon, CloseIcon } from "../lib/icons.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export type FlameNodeKind = "agent" | "llm" | "tool";
export type FlameNodeStatus = "running" | "done" | "failed" | "waiting" | "idle";
export type FlameMetric = "time" | "tokens" | "cost";

export interface FlameNode {
  id: string;
  name: string;
  kind: FlameNodeKind;
  /** Start time in ms from the start of the run. */
  start: number;
  /** End time in ms from the start of the run. Omit while running; with status "running", end is how far it reaches for now. */
  end?: number;
  status?: FlameNodeStatus;
  /** Block's own token count; an agent's children are added on top. NaN and negatives count as 0. */
  tokens?: number;
  /** Block's own cost; an agent's children are added on top. NaN and negatives count as 0. */
  cost?: number;
  model?: string;
  tool?: string;
  detail?: string;
  error?: string;
  /** 12px model maker or tool logo — also shown in the breadcrumb and detail card. */
  icon?: ReactNode;
  color?: string;
  children?: FlameNode[];
}

export interface AgentFlameGraphProps {
  /** Root node of the multi-agent run. */
  root: FlameNode;
  /** Clock in ms from the start of the run. */
  now?: number;
  /** Epoch ms when the run started, enabling an internal ticking clock while any block runs. */
  startedAt?: number;
  /** Controlled sizing metric. */
  metric?: FlameMetric;
  /** Initial sizing metric. Defaults to "time". */
  defaultMetric?: FlameMetric;
  onMetricChange?: (metric: FlameMetric) => void;
  /** Controlled zoomed block id (null for the whole run). */
  zoomId?: string | null;
  defaultZoomId?: string | null;
  onZoomChange?: (id: string | null) => void;
  /** Controlled search query. */
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  /** Offers Retry on failed blocks — in their card or via R on a focused failed block. */
  onRetry?: (block: FlameNode) => void;
  /** Heading for the flame graph card. */
  title?: string;
  /** First crumb label in the breadcrumb. Defaults to "Run". */
  rootLabel?: string;
  /** Formats every cost value (dollars by default). */
  formatCost?: (amount: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

interface ComputedNode {
  node: FlameNode;
  id: string;
  parentId: string | null;
  depth: number;
  row: number;
  status: FlameNodeStatus;
  start: number;
  end: number;
  duration: number;
  ownTokens: number;
  totalTokens: number;
  ownCost: number;
  totalCost: number;
  children: ComputedNode[];
  pathIds: string[];
}

interface PositionedBlock {
  item: ComputedNode;
  leftPct: number;
  widthPct: number;
  row: number;
  isAncestor: boolean;
  isZoomed: boolean;
  visible: boolean;
}

const ROW_HEIGHT = 28;
const MAX_VISIBLE_ROWS = 10;

const KIND_LABEL: Record<FlameNodeKind, string> = {
  agent: "Agent",
  llm: "LLM",
  tool: "Tool",
};

const STATUS_LABEL: Record<FlameNodeStatus, string> = {
  running: "Running",
  done: "Done",
  failed: "Failed",
  waiting: "Waiting",
  idle: "Idle",
};

const STATUS_TONE: Record<FlameNodeStatus, Tone> = {
  running: "accent",
  done: "success",
  failed: "danger",
  waiting: "warning",
  idle: "neutral",
};

const METRICS: Array<{ value: FlameMetric; label: string }> = [
  { value: "time", label: "Time" },
  { value: "tokens", label: "Tokens" },
  { value: "cost", label: "Cost" },
];

function safePos(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function safeTime(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function defaultFormatCost(amount: number): string {
  const clean = safePos(amount);
  if (clean === 0) return "$0.00";
  if (clean < 0.01) return `$${clean.toFixed(4)}`;
  return `$${clean.toFixed(2)}`;
}

function formatCompactTokens(tokens: number): string {
  const clean = safePos(tokens);
  if (clean < 1_000) return String(Math.round(clean));
  if (clean < 1_000_000) return `${(clean / 1_000).toFixed(clean >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`;
  if (clean < 1_000_000_000) return `${(clean / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  return `${(clean / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
}

function formatFullTokens(tokens: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(safePos(tokens)));
}

function hashText(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return value;
}

function hasRunningDescendant(node: FlameNode): boolean {
  if (node.status === "running" || node.end === undefined) return true;
  return (node.children ?? []).some(hasRunningDescendant);
}

function maxRawEnd(node: FlameNode): number {
  let max = Math.max(safeTime(node.start), node.end !== undefined ? safeTime(node.end) : 0);
  for (const child of node.children ?? []) {
    max = Math.max(max, maxRawEnd(child));
  }
  return max;
}

function deriveStatus(node: FlameNode): FlameNodeStatus {
  if (node.status) return node.status;
  if (node.error) return "failed";
  if (node.end === undefined) return "running";
  return "done";
}

function buildComputedTree(
  node: FlameNode,
  clockMs: number,
  parentId: string | null,
  depth: number,
  pathIds: string[],
): ComputedNode {
  const nextPath = [...pathIds, node.id];
  const children = (node.children ?? []).map((child) =>
    buildComputedTree(child, clockMs, node.id, depth + 1, nextPath),
  );
  const start = safeTime(node.start);
  const status = deriveStatus(node);
  const maxChildEnd = children.reduce((acc, c) => Math.max(acc, c.end), start);
  let end: number;
  if (node.end !== undefined && Number.isFinite(node.end)) {
    end = Math.max(start, node.end, maxChildEnd);
  } else if (status === "running") {
    end = Math.max(start + 1, clockMs, maxChildEnd);
  } else {
    end = Math.max(start, maxChildEnd);
  }

  const ownTokens = safePos(node.tokens);
  const ownCost = safePos(node.cost);
  const totalTokens = ownTokens + children.reduce((sum, c) => sum + c.totalTokens, 0);
  const totalCost = ownCost + children.reduce((sum, c) => sum + c.totalCost, 0);

  return {
    node,
    id: node.id,
    parentId,
    depth,
    row: depth,
    status,
    start,
    end,
    duration: Math.max(0, end - start),
    ownTokens,
    totalTokens,
    ownCost,
    totalCost,
    children,
    pathIds: nextPath,
  };
}

/**
 * Assign visual rows top-down so sequential children share their depth row,
 * while time-overlapping parallel children pack neatly below without colliding.
 */
function assignVisualRows(root: ComputedNode, metric: FlameMetric): number {
  let maxRow = 0;

  const packSubtree = (item: ComputedNode, baseRow: number): number => {
    item.row = baseRow;
    maxRow = Math.max(maxRow, baseRow);
    if (item.children.length === 0) return baseRow;

    if (metric !== "time") {
      // In tokens/cost modes, children are packed sequentially left-to-right on baseRow + 1.
      let deepest = baseRow;
      for (const child of item.children) {
        deepest = Math.max(deepest, packSubtree(child, baseRow + 1));
      }
      return deepest;
    }

    // In time mode, group non-overlapping sibling subtrees onto the same starting row.
    const sorted = [...item.children].sort((a, b) => a.start - b.start || b.duration - a.duration);
    const lanes: Array<{ end: number; startRow: number; maxUsedRow: number }> = [];

    for (const child of sorted) {
      let placed = false;
      for (const lane of lanes) {
        if (child.start >= lane.end - 0.5) {
          const used = packSubtree(child, lane.startRow);
          lane.end = Math.max(lane.end, child.end);
          lane.maxUsedRow = Math.max(lane.maxUsedRow, used);
          placed = true;
          break;
        }
      }
      if (!placed) {
        const nextStartRow =
          lanes.length === 0 ? baseRow + 1 : Math.max(...lanes.map((l) => l.maxUsedRow)) + 1;
        const used = packSubtree(child, nextStartRow);
        lanes.push({ end: child.end, startRow: nextStartRow, maxUsedRow: used });
      }
    }
    return lanes.length > 0 ? Math.max(...lanes.map((l) => l.maxUsedRow)) : baseRow;
  };

  packSubtree(root, 0);
  return maxRow;
}

function flattenTree(root: ComputedNode): ComputedNode[] {
  const out: ComputedNode[] = [];
  const walk = (item: ComputedNode) => {
    out.push(item);
    for (const child of item.children) walk(child);
  };
  walk(root);
  return out;
}

function nodeMatchesQuery(item: ComputedNode, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return false;
  const { node } = item;
  if (node.name.toLowerCase().includes(needle)) return true;
  if (node.kind === "agent") return false;
  return (
    (node.model?.toLowerCase().includes(needle) ?? false) ||
    (node.tool?.toLowerCase().includes(needle) ?? false) ||
    (node.detail?.toLowerCase().includes(needle) ?? false)
  );
}

function metricValue(item: ComputedNode, metric: FlameMetric): number {
  if (metric === "time") return item.duration;
  if (metric === "tokens") return item.totalTokens;
  return item.totalCost;
}

function formatMetricPill(item: ComputedNode, metric: FlameMetric, formatCostFn: (n: number) => string): string {
  if (metric === "time") return formatDuration(item.duration);
  if (metric === "tokens") return `${formatCompactTokens(item.totalTokens)} tok`;
  return formatCostFn(item.totalCost);
}

function describeBlock(item: ComputedNode, formatCostFn: (n: number) => string): string {
  const parts = [
    item.node.name,
    KIND_LABEL[item.node.kind],
    STATUS_LABEL[item.status],
    formatDuration(item.duration),
  ];
  if (item.totalTokens > 0) parts.push(`${formatFullTokens(item.totalTokens)} tokens`);
  if (item.totalCost > 0) parts.push(formatCostFn(item.totalCost));
  return parts.join(", ");
}

/** Deterministic 5×5 agent pixel mark with diagonal twinkle while running. */
function FlamePixelMark({ id, running }: { id: string; running?: boolean }) {
  const bits = hashText(id);
  const cells: ReactNode[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (!((bits >>> (y * 3 + x)) & 1) && !(x === 2 && y === 2)) continue;
      cells.push(
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="0.92"
          height="0.92"
          rx="0.16"
          className={running ? "cf-fg-px-live" : undefined}
          style={running ? ({ "--cf-px-d": x + y } as CSSProperties) : undefined}
        />,
      );
      if (x < 2) {
        const mx = 4 - x;
        cells.push(
          <rect
            key={`${mx}-${y}`}
            x={mx}
            y={y}
            width="0.92"
            height="0.92"
            rx="0.16"
            className={running ? "cf-fg-px-live" : undefined}
            style={running ? ({ "--cf-px-d": mx + y } as CSSProperties) : undefined}
          />,
        );
      }
    }
  }
  return (
    <svg viewBox="-0.3 -0.3 5.6 5.6" className="cf-fg-mark" fill="currentColor" aria-hidden="true">
      {cells}
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="7.2" cy="7.2" r="4.5" />
      <path d="M10.7 10.7l2.8 2.8" />
    </svg>
  );
}

function RetryIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 8a5 5 0 1 1-1.46-3.54L13 6" />
      <path d="M13 2.8V6H9.8" />
    </svg>
  );
}

/**
 * Multi-agent call stack flame graph — orchestrator on top, subagents and their LLM / tool calls below,
 * sized by time, tokens, or cost, with zoom, breadcrumb stack, search, live running sheen, and retry.
 */
export function AgentFlameGraph({
  root,
  now,
  startedAt,
  metric: controlledMetric,
  defaultMetric = "time",
  onMetricChange,
  zoomId: controlledZoomId,
  defaultZoomId = null,
  onZoomChange,
  query: controlledQuery,
  defaultQuery = "",
  onQueryChange,
  onRetry,
  title = "Call stack",
  rootLabel = "Run",
  formatCost = defaultFormatCost,
  headingLevel = 3,
  className,
}: AgentFlameGraphProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [metric, setMetric] = useControlled<FlameMetric>(controlledMetric, defaultMetric, onMetricChange);
  const [zoomId, setZoomId] = useControlled<string | null>(controlledZoomId, defaultZoomId, onZoomChange);
  const [query, setQuery] = useControlled<string>(controlledQuery, defaultQuery, onQueryChange);

  const anyRunning = useMemo(() => hasRunningDescendant(root), [root]);

  // Internal clock when startedAt is supplied and now is not controlled.
  const [liveEpoch, setLiveEpoch] = useState<number>(() => Date.now());
  useEffect(() => {
    if (now !== undefined || startedAt === undefined || !anyRunning) return;
    setLiveEpoch(Date.now());
    const id = window.setInterval(() => setLiveEpoch(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [now, startedAt, anyRunning]);

  const clockMs = useMemo(() => {
    if (now !== undefined) return safeTime(now);
    if (startedAt !== undefined) return Math.max(maxRawEnd(root), liveEpoch - startedAt);
    return maxRawEnd(root);
  }, [now, startedAt, root, liveEpoch]);

  // Compute rolled-up tree and visual row indices.
  const { computedRoot, flatNodes, byId, totalRows } = useMemo(() => {
    const tree = buildComputedTree(root, clockMs, null, 0, []);
    const maxRow = assignVisualRows(tree, metric);
    const list = flattenTree(tree);
    const map = new Map<string, ComputedNode>();
    for (const item of list) map.set(item.id, item);
    return { computedRoot: tree, flatNodes: list, byId: map, totalRows: maxRow + 1 };
  }, [root, clockMs, metric]);

  const zoomedNode = (zoomId ? byId.get(zoomId) : null) ?? computedRoot;
  const isZoomed = zoomedNode.id !== computedRoot.id;

  // Measure graph width for responsive block label/pill cutoffs and card positioning.
  const viewportRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const retryBtnRef = useRef<HTMLButtonElement>(null);
  const blockRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [graphWidth, setGraphWidth] = useState(720);
  const [narrowSearchOpen, setNarrowSearchOpen] = useState(false);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      if (el.clientWidth > 0) setGraphWidth(el.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Interaction states: keyboard focus, hover, touch-pinned card.
  const [focusedId, setFocusedId] = useState<string>(computedRoot.id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [cardInteractive, setCardInteractive] = useState(false);

  // Keep focusedId valid if root changes.
  const activeTabId = byId.has(focusedId) ? focusedId : zoomedNode.id;

  // Compute positioned blocks for all nodes so zooming & metric switches glide smoothly.
  const { positioned, positionedById, axisTicks } = useMemo(() => {
    const zoomAncestors = new Set(zoomedNode.pathIds);
    const map = new Map<string, PositionedBlock>();

    if (metric === "time") {
      const viewStart = zoomedNode.start;
      const viewSpan = Math.max(1, zoomedNode.end - zoomedNode.start);
      const zoomSet = new Set<string>();
      const markSubtree = (item: ComputedNode) => {
        zoomSet.add(item.id);
        for (const c of item.children) markSubtree(c);
      };
      markSubtree(zoomedNode);

      for (const item of flatNodes) {
        const isAnc = zoomAncestors.has(item.id) && item.id !== zoomedNode.id;
        const isZ = item.id === zoomedNode.id;
        const inScope = isAnc || zoomSet.has(item.id);
        if (isAnc || isZ) {
          map.set(item.id, {
            item,
            leftPct: 0,
            widthPct: 100,
            row: item.row,
            isAncestor: isAnc,
            isZoomed: isZ,
            visible: true,
          });
        } else if (inScope) {
          const leftPct = ((item.start - viewStart) / viewSpan) * 100;
          const widthPct = Math.max(0.25, ((item.end - item.start) / viewSpan) * 100);
          const visible = leftPct + widthPct > -0.5 && leftPct < 100.5;
          map.set(item.id, {
            item,
            leftPct: Math.max(0, Math.min(100, leftPct)),
            widthPct: Math.max(0.25, Math.min(100 - Math.max(0, leftPct), widthPct)),
            row: item.row,
            isAncestor: false,
            isZoomed: false,
            visible,
          });
        } else {
          // Off-screen siblings slide smoothly outside the viewport while zooming.
          const rawLeft = ((item.start - viewStart) / viewSpan) * 100;
          const rawWidth = ((item.end - item.start) / viewSpan) * 100;
          map.set(item.id, {
            item,
            leftPct: rawLeft,
            widthPct: Math.max(0.25, rawWidth),
            row: item.row,
            isAncestor: false,
            isZoomed: false,
            visible: false,
          });
        }
      }

      const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
        pct: ratio * 100,
        label: formatDuration(viewStart + ratio * viewSpan),
      }));

      return { positioned: Array.from(map.values()), positionedById: map, axisTicks: ticks };
    }

    // Tokens or Cost proportional icicle packing.
    const zoomTotal = Math.max(metricValue(zoomedNode, metric), 1e-9);
    const hasNonZeroZoom = metricValue(zoomedNode, metric) > 0;

    // First mark everyone hidden by default.
    for (const item of flatNodes) {
      map.set(item.id, {
        item,
        leftPct: 0,
        widthPct: 0,
        row: item.row,
        isAncestor: false,
        isZoomed: false,
        visible: false,
      });
    }

    // Ancestors of the zoomed block span 100%.
    for (const id of zoomedNode.pathIds) {
      const anc = byId.get(id);
      if (!anc) continue;
      map.set(id, {
        item: anc,
        leftPct: 0,
        widthPct: 100,
        row: anc.row,
        isAncestor: id !== zoomedNode.id,
        isZoomed: id === zoomedNode.id,
        visible: true,
      });
    }

    // Pack descendants inside zoomedNode's [0, 100] span.
    const packChildren = (parent: ComputedNode, parentLeft: number, parentWidth: number) => {
      if (parent.children.length === 0) return;
      const parentVal = metricValue(parent, metric);
      const childSum = parent.children.reduce((acc, c) => acc + metricValue(c, metric), 0);
      const denom = Math.max(parentVal, childSum);
      let cursor = parentLeft;

      for (const child of parent.children) {
        const val = metricValue(child, metric);
        const w =
          denom > 0
            ? (val / denom) * parentWidth
            : hasNonZeroZoom
              ? 0
              : parentWidth / parent.children.length;
        const visible = w > 0.05;
        map.set(child.id, {
          item: child,
          leftPct: cursor,
          widthPct: Math.max(visible ? 0.25 : 0, w),
          row: child.row,
          isAncestor: false,
          isZoomed: false,
          visible,
        });
        if (visible) packChildren(child, cursor, w);
        cursor += w;
      }
    };
    packChildren(zoomedNode, 0, 100);

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      pct: ratio * 100,
      label:
        metric === "tokens"
          ? formatCompactTokens(hasNonZeroZoom ? ratio * zoomTotal : 0)
          : formatCost(hasNonZeroZoom ? ratio * zoomTotal : 0),
    }));

    return { positioned: Array.from(map.values()), positionedById: map, axisTicks: ticks };
  }, [flatNodes, zoomedNode, metric, byId, formatCost]);

  // Search matching.
  const trimmedQuery = query.trim();
  const matchedIds = useMemo(() => {
    if (!trimmedQuery) return null;
    const set = new Set<string>();
    for (const item of flatNodes) {
      if (nodeMatchesQuery(item, trimmedQuery)) set.add(item.id);
    }
    return set;
  }, [flatNodes, trimmedQuery]);

  // Group visible blocks by row for horizontal arrow navigation.
  const rowsMap = useMemo(() => {
    const map = new Map<number, PositionedBlock[]>();
    for (const block of positioned) {
      if (!block.visible) continue;
      const list = map.get(block.row) ?? [];
      list.push(block);
      map.set(block.row, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.leftPct - b.leftPct);
    }
    return map;
  }, [positioned]);

  const focusBlock = useCallback((id: string) => {
    setFocusedId(id);
    window.requestAnimationFrame(() => {
      blockRefs.current.get(id)?.focus();
    });
  }, []);

  const zoomOutOne = useCallback(() => {
    if (!isZoomed) return;
    const parentId = zoomedNode.parentId;
    const nextZoom = parentId && parentId !== computedRoot.id ? parentId : null;
    setZoomId(nextZoom);
    focusBlock(parentId ?? computedRoot.id);
  }, [isZoomed, zoomedNode, computedRoot.id, setZoomId, focusBlock]);

  const toggleZoomBlock = useCallback(
    (item: ComputedNode) => {
      if (item.id === zoomedNode.id) {
        if (isZoomed) zoomOutOne();
        return;
      }
      setZoomId(item.id === computedRoot.id ? null : item.id);
      setFocusedId(item.id);
    },
    [zoomedNode.id, isZoomed, zoomOutOne, setZoomId, computedRoot.id],
  );

  // Dismiss touch-pinned card on outside tap.
  useEffect(() => {
    if (!pinnedId) return;
    const onPointerDown = (e: globalThis.PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(".cf-fg-block") || target?.closest(".cf-fg-card")) return;
      setPinnedId(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [pinnedId]);

  // Global key handler on the component: Esc / Backspace zoom out a level from anywhere except search.
  const handleRootKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

    if (e.key === "Escape" || e.key === "Backspace") {
      if (target === retryBtnRef.current) {
        e.preventDefault();
        focusBlock(activeTabId);
        return;
      }
      if (pinnedId) {
        e.preventDefault();
        setPinnedId(null);
        return;
      }
      if (isZoomed) {
        e.preventDefault();
        zoomOutOne();
      }
    }
  };

  // Block-level keyboard navigation inside the ARIA tree.
  const handleBlockKeyDown = (e: KeyboardEvent<HTMLButtonElement>, block: PositionedBlock) => {
    const { item } = block;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleZoomBlock(item);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      focusBlock(zoomedNode.id);
      return;
    }
    if ((e.key === "r" || e.key === "R") && item.status === "failed" && onRetry && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      onRetry(item.node);
      return;
    }
    if (e.key === "Tab" && !e.shiftKey && item.status === "failed" && onRetry && retryBtnRef.current) {
      e.preventDefault();
      retryBtnRef.current.focus();
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const rowList = rowsMap.get(block.row) ?? [];
      const idx = rowList.findIndex((b) => b.item.id === item.id);
      if (idx >= 0) {
        const next = rowList[e.key === "ArrowRight" ? idx + 1 : idx - 1];
        if (next) focusBlock(next.item.id);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (item.parentId && positionedById.get(item.parentId)?.visible) {
        focusBlock(item.parentId);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const visibleChildren = item.children
        .map((c) => positionedById.get(c.id))
        .filter((b): b is PositionedBlock => Boolean(b?.visible))
        .sort((a, b) => a.row - b.row || a.leftPct - b.leftPct);
      if (visibleChildren[0]) {
        focusBlock(visibleChildren[0].item.id);
      }
    }
  };

  // Metric radiogroup arrow handling.
  const handleMetricKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = METRICS[(idx + 1) % METRICS.length]!;
      setMetric(next.value);
      const nextBtn = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[(idx + 1) % METRICS.length];
      nextBtn?.focus();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const prevIdx = (idx - 1 + METRICS.length) % METRICS.length;
      const prev = METRICS[prevIdx]!;
      setMetric(prev.value);
      const prevBtn = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[prevIdx];
      prevBtn?.focus();
    }
  };

  // Active detail card target: pinned (touch) > hovered > focused (when focus is inside graph/card).
  const activeCardId = pinnedId ?? hoveredId ?? (cardInteractive ? activeTabId : null);
  const activeCardBlock = activeCardId ? positionedById.get(activeCardId) ?? null : null;

  // Breadcrumb trail from root to zoomedNode.
  const crumbs = useMemo(() => {
    return zoomedNode.pathIds
      .map((id) => byId.get(id))
      .filter((item): item is ComputedNode => Boolean(item));
  }, [zoomedNode, byId]);

  const metricIdx = METRICS.findIndex((m) => m.value === metric);
  const canvasHeight = Math.max(totalRows, 1) * ROW_HEIGHT + 12;
  const maxViewportHeight = MAX_VISIBLE_ROWS * ROW_HEIGHT + 12;

  // Compute clamped anchor position for the detail card inside the viewport.
  const cardStyle = useMemo<CSSProperties | undefined>(() => {
    if (!activeCardBlock) return undefined;
    const cardW = Math.min(312, Math.max(220, graphWidth - 16));
    const centerPx = ((activeCardBlock.leftPct + activeCardBlock.widthPct / 2) / 100) * graphWidth;
    const left = Math.max(8, Math.min(graphWidth - cardW - 8, centerPx - cardW / 2));
    const blockBottom = (activeCardBlock.row + 1) * ROW_HEIGHT + 6;
    const placeAbove = activeCardBlock.row >= Math.min(totalRows, MAX_VISIBLE_ROWS) - 3 && activeCardBlock.row >= 3;
    return placeAbove
      ? { left, bottom: Math.max(8, canvasHeight - activeCardBlock.row * ROW_HEIGHT + 4), width: cardW }
      : { left, top: blockBottom, width: cardW };
  }, [activeCardBlock, graphWidth, totalRows, canvasHeight]);

  return (
    <section
      className={cx("cf-card cf-fg", className)}
      aria-labelledby={titleId}
      onKeyDown={handleRootKeyDown}
    >
      {/* Header: Title, Search, Metric Radio Group */}
      <header className="cf-fg-header">
        <div className="cf-fg-header-top">
          <div className="cf-fg-title-group">
            <Heading id={titleId} className="cf-card-title">
              {title}
            </Heading>
            <span className="cf-time cf-fg-totals">
              {formatDuration(computedRoot.duration)}
              {computedRoot.totalTokens > 0 ? ` · ${formatCompactTokens(computedRoot.totalTokens)} tok` : ""}
              {computedRoot.totalCost > 0 ? ` · ${formatCost(computedRoot.totalCost)}` : ""}
            </span>
          </div>

          <button
            type="button"
            className="cf-fg-search-toggle"
            aria-label={narrowSearchOpen ? "Close search" : "Search call stack"}
            aria-expanded={narrowSearchOpen}
            onClick={() => {
              setNarrowSearchOpen((prev) => !prev);
              window.requestAnimationFrame(() => searchInputRef.current?.focus());
            }}
          >
            <SearchIcon />
          </button>
        </div>

        <div className="cf-fg-controls">
          <label className="cf-fg-search" data-open={narrowSearchOpen || Boolean(trimmedQuery) || undefined}>
            <span className="cf-sr-only">Search call stack</span>
            <SearchIcon />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              placeholder="Search blocks…"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  if (query) setQuery("");
                  else setNarrowSearchOpen(false);
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="cf-fg-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <CloseIcon />
              </button>
            )}
          </label>

          <div
            className="cf-fg-switch"
            role="radiogroup"
            aria-label="Size blocks by"
            style={{ "--cf-fg-idx": metricIdx } as CSSProperties}
          >
            <span className="cf-fg-switch-pill" aria-hidden="true" />
            {METRICS.map((option, idx) => {
              const checked = option.value === metric;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  className="cf-fg-switch-btn"
                  onClick={() => setMetric(option.value)}
                  onKeyDown={(e) => handleMetricKeyDown(e, idx)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Breadcrumb Bar & Match Status */}
      <div className="cf-fg-subbar">
        <nav className="cf-fg-crumbs" aria-label="Call stack">
          <ol>
            {crumbs.map((crumb, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === crumbs.length - 1;
              const isMiddle = !isFirst && !isLast;
              const label = isFirst ? rootLabel : crumb.node.name;
              return (
                <li key={crumb.id} data-middle={isMiddle || undefined}>
                  {!isFirst && <ChevronRightIcon className="cf-fg-crumb-sep" />}
                  {isLast && crumbs.length > 2 && (
                    <span className="cf-fg-crumb-ellipsis">
                      <button
                        type="button"
                        className="cf-fg-crumb"
                        aria-label="Zoom out one level"
                        onClick={zoomOutOne}
                      >
                        …
                      </button>
                      <ChevronRightIcon className="cf-fg-crumb-sep" />
                    </span>
                  )}
                  <button
                    type="button"
                    className="cf-fg-crumb"
                    aria-current={isLast ? "location" : undefined}
                    onClick={() => {
                      setZoomId(isFirst ? null : crumb.id);
                      focusBlock(crumb.id);
                    }}
                  >
                    {crumb.node.icon && <span className="cf-fg-crumb-icon" aria-hidden="true">{crumb.node.icon}</span>}
                    <span>{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="cf-fg-subbar-end">
          <span className="cf-fg-match-status cf-time" role="status" aria-live="polite">
            {matchedIds
              ? matchedIds.size === 0
                ? "No matches"
                : `${matchedIds.size} ${matchedIds.size === 1 ? "match" : "matches"}`
              : ""}
          </span>
          {isZoomed && (
            <button
              type="button"
              className="cf-fg-reset"
              onClick={() => {
                setZoomId(null);
                focusBlock(computedRoot.id);
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Axis Ruler */}
      <div className="cf-fg-axis" aria-hidden="true">
        {axisTicks.map((tick, idx) => (
          <span
            key={idx}
            className="cf-fg-tick"
            style={{ left: `${tick.pct}%` }}
            data-edge={idx === 0 ? "start" : idx === axisTicks.length - 1 ? "end" : undefined}
          >
            {tick.label}
          </span>
        ))}
      </div>

      {/* Flame Graph Viewport (fixed 10-row height, deeper trees scroll inside vertically) */}
      <div
        ref={viewportRef}
        className="cf-fg-viewport"
        style={{ height: maxViewportHeight }}
        onMouseLeave={() => setHoveredId(null)}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (!viewportRef.current?.contains(next)) {
            setCardInteractive(false);
          }
        }}
      >
        <div
          className="cf-fg-canvas"
          role="tree"
          aria-label={title}
          style={{ height: canvasHeight }}
        >
          {/* Subtle vertical axis guide lines */}
          <div className="cf-fg-guides" aria-hidden="true">
            {axisTicks.slice(1, -1).map((tick, idx) => (
              <span key={idx} style={{ left: `${tick.pct}%` }} />
            ))}
          </div>

          {positioned.map((block) => {
            const { item } = block;
            const { node } = item;
            const isFailed = item.status === "failed";
            const isRunning = item.status === "running";
            const isMatched = matchedIds ? matchedIds.has(item.id) : false;
            const isDimmed = matchedIds ? !isMatched : false;
            const pxWidth = (block.widthPct / 100) * graphWidth;
            const showText = pxWidth >= 40;
            const showPill = pxWidth >= 150;
            const hasChildren = item.children.length > 0;
            const isActive = activeTabId === item.id;

            return (
              <button
                key={item.id}
                ref={(el) => {
                  if (el) blockRefs.current.set(item.id, el);
                  else blockRefs.current.delete(item.id);
                }}
                type="button"
                role="treeitem"
                aria-level={item.depth + 1}
                aria-expanded={hasChildren ? true : undefined}
                aria-selected={isActive && cardInteractive}
                aria-label={describeBlock(item, formatCost)}
                aria-hidden={!block.visible || undefined}
                tabIndex={block.visible && isActive ? 0 : -1}
                className="cf-fg-block"
                data-kind={node.kind}
                data-status={item.status}
                data-failed={isFailed || undefined}
                data-running={isRunning || undefined}
                data-ancestor={block.isAncestor || undefined}
                data-zoomed={block.isZoomed || undefined}
                data-matched={isMatched || undefined}
                data-dimmed={isDimmed || undefined}
                data-hidden={!block.visible || undefined}
                style={
                  {
                    top: block.row * ROW_HEIGHT + 4,
                    left: `${block.leftPct}%`,
                    width: `${block.widthPct}%`,
                    "--cf-fg-row": block.row,
                    ...(node.color ? { "--cf-fg-custom": node.color } : {}),
                  } as CSSProperties
                }
                onMouseEnter={() => setHoveredId(item.id)}
                onFocus={() => {
                  setFocusedId(item.id);
                  setCardInteractive(true);
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === "touch") {
                    setPinnedId(item.id);
                  }
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleZoomBlock(item);
                }}
                onKeyDown={(e) => handleBlockKeyDown(e, block)}
              >
                {showText && (
                  <span className="cf-fg-block-inner">
                    <span className="cf-fg-block-icon" aria-hidden="true">
                      {node.icon ? (
                        node.icon
                      ) : node.kind === "agent" ? (
                        <FlamePixelMark id={node.id || node.name} running={isRunning} />
                      ) : null}
                    </span>
                    <span className="cf-fg-block-name">{node.name}</span>
                    {showPill && (
                      <span className="cf-fg-block-pill">
                        {formatMetricPill(item, metric, formatCost)}
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}

          {/* Hover / Focus / Touch Detail Card */}
          {activeCardBlock && cardStyle && (
            <div
              className="cf-popup cf-fg-card"
              style={cardStyle}
              role="region"
              aria-label={`Details for ${activeCardBlock.item.node.name}`}
              onMouseEnter={() => setHoveredId(activeCardBlock.item.id)}
            >
              <div className="cf-fg-card-head">
                <span className="cf-fg-card-title-wrap">
                  {activeCardBlock.item.node.icon ? (
                    <span className="cf-fg-card-icon" aria-hidden="true">
                      {activeCardBlock.item.node.icon}
                    </span>
                  ) : activeCardBlock.item.node.kind === "agent" ? (
                    <span className="cf-fg-card-icon" aria-hidden="true">
                      <FlamePixelMark
                        id={activeCardBlock.item.id}
                        running={activeCardBlock.item.status === "running"}
                      />
                    </span>
                  ) : null}
                  <strong className="cf-fg-card-name">{activeCardBlock.item.node.name}</strong>
                </span>
                <div className="cf-fg-card-badges">
                  <span className="cf-fg-kind-chip" data-kind={activeCardBlock.item.node.kind}>
                    {KIND_LABEL[activeCardBlock.item.node.kind]}
                  </span>
                  <Badge
                    tone={STATUS_TONE[activeCardBlock.item.status]}
                    dot={activeCardBlock.item.status === "running" ? "live" : activeCardBlock.item.status !== "idle"}
                  >
                    {STATUS_LABEL[activeCardBlock.item.status]}
                  </Badge>
                </div>
              </div>

              {(activeCardBlock.item.node.model || activeCardBlock.item.node.tool || activeCardBlock.item.node.detail) && (
                <p className="cf-fg-card-detail">
                  {[
                    activeCardBlock.item.node.model,
                    activeCardBlock.item.node.tool,
                    activeCardBlock.item.node.detail,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}

              {activeCardBlock.item.node.error && (
                <p className="cf-fg-card-error" role="alert">
                  {activeCardBlock.item.node.error}
                </p>
              )}

              <dl className="cf-fg-card-stats">
                <div>
                  <dt>Duration</dt>
                  <dd>
                    {formatDuration(activeCardBlock.item.duration)}
                    {computedRoot.duration > 0 && (
                      <span className="cf-fg-pct">
                        {" "}
                        ({Math.round((activeCardBlock.item.duration / computedRoot.duration) * 100)}%)
                      </span>
                    )}
                  </dd>
                </div>
                {activeCardBlock.item.totalTokens > 0 && (
                  <div>
                    <dt>Tokens</dt>
                    <dd>
                      {formatFullTokens(activeCardBlock.item.totalTokens)}
                      {activeCardBlock.item.children.length > 0 && activeCardBlock.item.ownTokens > 0 && (
                        <span className="cf-fg-pct"> ({formatCompactTokens(activeCardBlock.item.ownTokens)} self)</span>
                      )}
                    </dd>
                  </div>
                )}
                {activeCardBlock.item.totalCost > 0 && (
                  <div>
                    <dt>Cost</dt>
                    <dd>
                      {formatCost(activeCardBlock.item.totalCost)}
                      {activeCardBlock.item.children.length > 0 && activeCardBlock.item.ownCost > 0 && (
                        <span className="cf-fg-pct"> ({formatCost(activeCardBlock.item.ownCost)} self)</span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              {activeCardBlock.item.status === "failed" && onRetry && (
                <div className="cf-fg-card-foot">
                  <Button
                    ref={retryBtnRef}
                    size="sm"
                    variant="secondary"
                    icon={<RetryIcon />}
                    onClick={() => onRetry(activeCardBlock.item.node)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" || (e.key === "Tab" && e.shiftKey)) {
                        e.preventDefault();
                        focusBlock(activeCardBlock.item.id);
                      }
                    }}
                  >
                    Retry
                  </Button>
                  <span className="cf-muted">Press R to retry</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Legend Footer */}
      <footer className="cf-fg-legend">
        <span className="cf-fg-legend-item" data-kind="agent">
          <span className="cf-fg-swatch" aria-hidden="true" />
          Agent
        </span>
        <span className="cf-fg-legend-item" data-kind="llm">
          <span className="cf-fg-swatch" aria-hidden="true" />
          LLM
        </span>
        <span className="cf-fg-legend-item" data-kind="tool">
          <span className="cf-fg-swatch" aria-hidden="true" />
          Tool
        </span>
        <span className="cf-fg-legend-item" data-failed="true">
          <span className="cf-fg-swatch" aria-hidden="true" />
          Failed
        </span>
        <span className="cf-fg-legend-hint cf-muted">Click or Enter to zoom · Esc to step out</span>
      </footer>
    </section>
  );
}
