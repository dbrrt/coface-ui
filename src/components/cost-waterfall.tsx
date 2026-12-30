"use client";
import {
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
import { ChevronRightIcon } from "../lib/icons.js";
import { formatDuration } from "../lib/run.js";
import { EmptyState } from "./status.js";

export type CostStepKind = "agent" | "llm" | "tool";

export type CostStepStatus = "running" | "done" | "failed";

export type CostWaterfallMode = "cost" | "tokens";

export interface CostStep {
  id: string;
  name: string;
  kind: CostStepKind;
  status: CostStepStatus;
  model?: string;
  detail?: string;
  icon?: ReactNode;
  tokensIn?: number;
  tokensOut?: number;
  /** Step's own cost (sub-agents sum their children automatically; negative cost acts as a credit). */
  cost?: number;
  /** Duration in milliseconds. */
  duration?: number;
  input?: string;
  output?: string;
  error?: string;
  children?: CostStep[];
}

export interface CostWaterfallProps {
  /** Steps of the run in order; sub-agents hold their steps in `children`. */
  steps: CostStep[];
  /** Card title (default `"Cost waterfall"`). */
  title?: string;
  /** What the run is about, shown muted next to the title. */
  task?: string;
  /** Overrides the run's state in the header (by default `"running"` while any step runs). */
  status?: CostStepStatus;
  /** Active waterfall measure (`"cost"` or `"tokens"`). */
  mode?: CostWaterfallMode;
  defaultMode?: CostWaterfallMode;
  onModeChange?: (mode: CostWaterfallMode) => void;
  /** IDs of folded sub-agents. */
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;
  /** ID of the step whose details tray is open. */
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, step?: CostStep) => void;
  /** Rows scroll vertically past this height in pixels. */
  maxHeight?: number;
  /** Formats every cost amount (defaults to dollars, e.g. `"$0.042"`). */
  formatCost?: (amount: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

interface ComputedStepNode {
  step: CostStep;
  id: string;
  parentId: string | null;
  ancestors: string[];
  depth: number;
  posInSet: number;
  setSize: number;
  ownCost: number;
  ownTokensIn: number;
  ownTokensOut: number;
  ownTokens: number;
  branchCost: number;
  branchTokensIn: number;
  branchTokensOut: number;
  branchTokens: number;
  branchDuration: number | undefined;
  costStart: number;
  costEnd: number;
  tokenStart: number;
  tokenEnd: number;
  children: ComputedStepNode[];
}

function safeFinite(n: number | undefined): number {
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

export function defaultFormatWaterfallCost(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "$0.00";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (abs < 0.01) {
    return `${sign}$${abs.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".00")}`;
  }
  if (abs < 1) {
    const fixed = abs.toFixed(3);
    const trimmed = fixed.endsWith("0") ? abs.toFixed(2) : fixed;
    return `${sign}$${trimmed}`;
  }
  return `${sign}$${abs.toFixed(2)}`;
}

function formatCompactTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens === 0) return "0";
  const sign = tokens < 0 ? "-" : "";
  const abs = Math.abs(Math.round(tokens));
  if (abs < 1_000) return `${sign}${abs}`;
  if (abs < 1_000_000) {
    const k = (abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1).replace(/\.0$/, "");
    return `${sign}${k}k`;
  }
  const m = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "");
  return `${sign}${m}M`;
}

function niceCeiling(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const pow = 10 ** exp;
  const norm = value / pow;
  const mult = norm <= 1 ? 1 : norm <= 1.5 ? 1.5 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : norm <= 7.5 ? 7.5 : 10;
  return mult * pow;
}

function isScrollableText(text: string): boolean {
  if (text.length > 160) return true;
  let lines = 1;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      lines++;
      if (lines > 4) return true;
    }
  }
  return false;
}

function detailLabelsForKind(kind: CostStepKind): { input: string; output: string } {
  switch (kind) {
    case "agent":
      return { input: "Task", output: "Result" };
    case "llm":
      return { input: "Prompt", output: "Response" };
    case "tool":
      return { input: "Input", output: "Output" };
  }
}

function kindWord(kind: CostStepKind): string {
  switch (kind) {
    case "agent":
      return "sub-agent";
    case "llm":
      return "LLM call";
    case "tool":
      return "tool call";
  }
}

function statusWord(status: CostStepStatus): string {
  switch (status) {
    case "running":
      return "Live";
    case "failed":
      return "Failed";
    case "done":
      return "Done";
  }
}

function KindGlyph({ kind }: { kind: CostStepKind }) {
  if (kind === "agent") {
    return (
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" />
        <rect x="9" y="9" width="4.5" height="4.5" rx="1" />
        <path d="M7 4.75h2.75a1.5 1.5 0 011.5 1.5V9" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "llm") {
    return (
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M8 2.2l1.45 3.6 3.6 1.45-3.6 1.45L8 12.3 6.55 8.7l-3.6-1.45 3.6-1.45L8 2.2z" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path
        d="M10.8 2.8a3.2 3.2 0 00-3.1 4L3.2 11.3a1.2 1.2 0 001.7 1.7l4.5-4.5a3.2 3.2 0 004-3.1l-1.9 1.9-1.6-.4-.4-1.6 1.3-2.5z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function buildWaterfallTree(steps: CostStep[]) {
  const byId = new Map<string, ComputedStepNode>();
  const allNodes: ComputedStepNode[] = [];
  let hasRunning = false;
  let hasFailed = false;
  let minCost = 0;
  let maxCost = 0;
  let minTokens = 0;
  let maxTokens = 0;

  function computeRollup(
    step: CostStep,
    parentId: string | null,
    ancestors: string[],
    depth: number,
    posInSet: number,
    setSize: number,
  ): ComputedStepNode {
    if (step.status === "running") hasRunning = true;
    if (step.status === "failed") hasFailed = true;

    const ownCost = safeFinite(step.cost);
    const ownTokensIn = Math.max(0, safeFinite(step.tokensIn));
    const ownTokensOut = Math.max(0, safeFinite(step.tokensOut));
    const ownTokens = ownTokensIn + ownTokensOut;

    const nextAncestors = [...ancestors, step.id];
    const rawKids = step.children ?? [];
    const kids = rawKids.map((child, idx) =>
      computeRollup(child, step.id, nextAncestors, depth + 1, idx + 1, rawKids.length),
    );

    const kidsCost = kids.reduce((acc, k) => acc + k.branchCost, 0);
    const kidsIn = kids.reduce((acc, k) => acc + k.branchTokensIn, 0);
    const kidsOut = kids.reduce((acc, k) => acc + k.branchTokensOut, 0);
    const kidsDurPresent = kids.some((k) => k.branchDuration !== undefined);
    const kidsDur = kids.reduce((acc, k) => acc + (k.branchDuration ?? 0), 0);

    const branchCost = ownCost + kidsCost;
    const branchTokensIn = ownTokensIn + kidsIn;
    const branchTokensOut = ownTokensOut + kidsOut;
    const branchTokens = branchTokensIn + branchTokensOut;
    const branchDuration =
      step.duration !== undefined && Number.isFinite(step.duration)
        ? step.duration
        : kidsDurPresent
          ? kidsDur
          : undefined;

    const node: ComputedStepNode = {
      step,
      id: step.id,
      parentId,
      ancestors,
      depth,
      posInSet,
      setSize,
      ownCost,
      ownTokensIn,
      ownTokensOut,
      ownTokens,
      branchCost,
      branchTokensIn,
      branchTokensOut,
      branchTokens,
      branchDuration,
      costStart: 0,
      costEnd: 0,
      tokenStart: 0,
      tokenEnd: 0,
      children: kids,
    };

    byId.set(step.id, node);
    allNodes.push(node);
    return node;
  }

  const roots = steps.map((step, idx) =>
    computeRollup(step, null, [], 0, idx + 1, steps.length),
  );

  // Assign cumulative waterfall intervals recursively so children step inside their parent's span
  function assignIntervals(nodes: ComputedStepNode[], initialCost: number, initialTokens: number) {
    let costCursor = initialCost;
    let tokenCursor = initialTokens;

    for (const node of nodes) {
      node.costStart = costCursor;
      node.costEnd = costCursor + node.branchCost;
      node.tokenStart = tokenCursor;
      node.tokenEnd = tokenCursor + node.branchTokens;

      minCost = Math.min(minCost, node.costStart, node.costEnd);
      maxCost = Math.max(maxCost, node.costStart, node.costEnd);
      minTokens = Math.min(minTokens, node.tokenStart, node.tokenEnd);
      maxTokens = Math.max(maxTokens, node.tokenStart, node.tokenEnd);

      if (node.children.length > 0) {
        assignIntervals(
          node.children,
          costCursor + node.ownCost,
          tokenCursor + node.ownTokens,
        );
      }

      costCursor = node.costEnd;
      tokenCursor = node.tokenEnd;
    }

    return { costEnd: costCursor, tokenEnd: tokenCursor };
  }

  const totals = assignIntervals(roots, 0, 0);
  const totalTokensIn = roots.reduce((acc, r) => acc + r.branchTokensIn, 0);
  const totalTokensOut = roots.reduce((acc, r) => acc + r.branchTokensOut, 0);
  const hasAnyDuration = roots.some((r) => r.branchDuration !== undefined);
  const totalDuration = hasAnyDuration
    ? roots.reduce((acc, r) => acc + (r.branchDuration ?? 0), 0)
    : undefined;

  return {
    roots,
    byId,
    allNodes,
    totalCost: totals.costEnd,
    totalTokens: totals.tokenEnd,
    totalTokensIn,
    totalTokensOut,
    totalDuration,
    minCost,
    maxCost,
    minTokens,
    maxTokens,
    derivedStatus: (hasRunning ? "running" : hasFailed ? "failed" : "done") as CostStepStatus,
  };
}

/** Where the money and tokens of an agent run go — cumulative waterfall across sub-agents, LLM calls, and tools. */
export function CostWaterfall({
  steps,
  title = "Cost waterfall",
  task,
  status: statusProp,
  mode: modeProp,
  defaultMode = "cost",
  onModeChange,
  collapsed: collapsedProp,
  defaultCollapsed = [],
  onCollapsedChange,
  openId: openIdProp,
  defaultOpenId = null,
  onOpenChange,
  maxHeight,
  formatCost = defaultFormatWaterfallCost,
  headingLevel = 3,
  className,
}: CostWaterfallProps) {
  const [mode, setMode] = useControlled<CostWaterfallMode>(modeProp, defaultMode, onModeChange);
  const [collapsed, setCollapsed] = useControlled<string[]>(
    collapsedProp,
    defaultCollapsed,
    onCollapsedChange,
  );
  const [uncontrolledOpenId, setUncontrolledOpenId] = useState<string | null>(defaultOpenId);
  const openId = openIdProp !== undefined ? openIdProp : uncontrolledOpenId;

  const setOpenStep = (nextId: string | null, step?: CostStep) => {
    if (openIdProp === undefined) {
      setUncontrolledOpenId(nextId);
    }
    onOpenChange?.(nextId, step);
  };

  const headingId = useId();
  const Heading = `h${headingLevel}` as const;

  const tree = useMemo(() => buildWaterfallTree(steps), [steps]);
  const runStatus = statusProp ?? tree.derivedStatus;

  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const prevStatusRef = useRef<CostStepStatus | null>(null);
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const pendingFocusIdRef = useRef<string | null>(null);

  // Polite live announcement when run status changes after initial mount
  useEffect(() => {
    if (prevStatusRef.current === null) {
      prevStatusRef.current = runStatus;
      return;
    }
    if (prevStatusRef.current !== runStatus) {
      prevStatusRef.current = runStatus;
      setAnnouncement(`${title} status: ${statusWord(runStatus)}.`);
    }
  }, [runStatus, title]);

  const collapsedSet = useMemo(() => new Set(collapsed), [collapsed]);

  // Visible rows respecting folded sub-agents
  const visibleRows = useMemo(() => {
    const list: ComputedStepNode[] = [];
    function walk(nodes: ComputedStepNode[]) {
      for (const node of nodes) {
        list.push(node);
        if (node.children.length > 0 && !collapsedSet.has(node.id)) {
          walk(node.children);
        }
      }
    }
    walk(tree.roots);
    return list;
  }, [tree.roots, collapsedSet]);

  // Ensure roving focus always points to a valid visible row
  const activeFocusId = useMemo(() => {
    if (visibleRows.length === 0) return null;
    if (focusedId && visibleRows.some((r) => r.id === focusedId)) return focusedId;
    return visibleRows[0]!.id;
  }, [focusedId, visibleRows]);

  // Apply deferred focus after unfolding ancestors (e.g. clicking "Most expensive")
  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;
    const el = rowRefs.current.get(targetId);
    if (el) {
      pendingFocusIdRef.current = null;
      el.focus();
    }
  }, [visibleRows]);

  // Pick single most expensive step by own spend in active metric (falling back to cost/tokens)
  const dearestNode = useMemo(() => {
    let best: ComputedStepNode | null = null;
    let bestScore = 0;
    for (const node of tree.allNodes) {
      const score = mode === "cost" ? node.ownCost : node.ownTokens;
      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    if (!best) {
      for (const node of tree.allNodes) {
        const fallback = mode === "cost" ? node.ownTokens : node.ownCost;
        if (fallback > bestScore) {
          bestScore = fallback;
          best = node;
        }
      }
    }
    return best;
  }, [tree.allNodes, mode]);

  // Axis bounds & decorative ticks
  const axis = useMemo(() => {
    if (mode === "cost") {
      const min = tree.minCost < 0 ? -niceCeiling(Math.abs(tree.minCost)) : 0;
      const max = niceCeiling(Math.max(tree.maxCost, Math.abs(tree.totalCost), 0.001));
      const span = Math.max(0.0001, max - min);
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
        pct: t * 100,
        label: formatCost(min + span * t),
      }));
      return { min, max, span, ticks };
    }
    const min = 0;
    const max = niceCeiling(Math.max(tree.maxTokens, tree.totalTokens, 10));
    const span = Math.max(1, max - min);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      pct: t * 100,
      label: formatCompactTokens(min + span * t),
    }));
    return { min, max, span, ticks };
  }, [mode, tree, formatCost]);

  const focusRow = (id: string) => {
    setFocusedId(id);
    const el = rowRefs.current.get(id);
    if (el) {
      el.focus();
    } else {
      pendingFocusIdRef.current = id;
    }
  };

  const toggleCollapsed = (id: string) => {
    const next = collapsedSet.has(id)
      ? collapsed.filter((item) => item !== id)
      : [...collapsed, id];
    setCollapsed(next);
  };

  const toggleOpenDetails = (node: ComputedStepNode) => {
    if (openId === node.id) {
      setOpenStep(null, undefined);
    } else {
      setOpenStep(node.id, node.step);
    }
  };

  const handleJumpMostExpensive = () => {
    if (!dearestNode) return;
    if (dearestNode.ancestors.some((ancId) => collapsedSet.has(ancId))) {
      const ancSet = new Set(dearestNode.ancestors);
      setCollapsed(collapsed.filter((id) => !ancSet.has(id)));
    }
    setOpenStep(dearestNode.id, dearestNode.step);
    setFocusedId(dearestNode.id);
    pendingFocusIdRef.current = dearestNode.id;
    const existing = rowRefs.current.get(dearestNode.id);
    if (existing) {
      pendingFocusIdRef.current = null;
      existing.focus();
    }
  };

  const handleRowKeyDown = (e: KeyboardEvent<HTMLLIElement>, node: ComputedStepNode, index: number) => {
    const hasChildren = node.children.length > 0;
    const isFolded = collapsedSet.has(node.id);

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const next = visibleRows[index + 1];
        if (next) focusRow(next.id);
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        const prev = visibleRows[index - 1];
        if (prev) focusRow(prev.id);
        break;
      }
      case "Home": {
        e.preventDefault();
        const first = visibleRows[0];
        if (first) focusRow(first.id);
        break;
      }
      case "End": {
        e.preventDefault();
        const last = visibleRows[visibleRows.length - 1];
        if (last) focusRow(last.id);
        break;
      }
      case "ArrowRight": {
        if (!hasChildren) return;
        e.preventDefault();
        if (isFolded) {
          toggleCollapsed(node.id);
        } else if (node.children[0]) {
          focusRow(node.children[0].id);
        }
        break;
      }
      case "ArrowLeft": {
        if (hasChildren && !isFolded) {
          e.preventDefault();
          toggleCollapsed(node.id);
        } else if (node.parentId) {
          e.preventDefault();
          focusRow(node.parentId);
        }
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        toggleOpenDetails(node);
        break;
      }
      case "Escape": {
        if (openId === node.id) {
          e.preventDefault();
          setOpenStep(null, undefined);
          focusRow(node.id);
        }
        break;
      }
    }
  };

  return (
    <section className={cx("cf-card cf-cw", className)} aria-labelledby={headingId}>
      <header className="cf-card-head cf-cw-header">
        <div className="cf-cw-title-group">
          <Heading id={headingId} className="cf-card-title">
            {title}
          </Heading>
          {task && (
            <span className="cf-cw-task" title={task}>
              {task}
            </span>
          )}
          <span className="cf-cw-status-pill" data-status={runStatus}>
            {runStatus === "running" && <span className="cf-cw-live-dot" aria-hidden="true" />}
            {statusWord(runStatus)}
          </span>
        </div>

        <div className="cf-cw-controls">
          <div className="cf-cw-switch" role="group" aria-label="Waterfall metric">
            <button
              type="button"
              aria-pressed={mode === "cost"}
              className="cf-cw-switch-btn"
              onClick={() => setMode("cost")}
            >
              Cost
            </button>
            <button
              type="button"
              aria-pressed={mode === "tokens"}
              className="cf-cw-switch-btn"
              onClick={() => setMode("tokens")}
            >
              Tokens
            </button>
          </div>
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {steps.length === 0 ? (
        <div className="cf-card-body">
          <EmptyState title="No steps recorded" />
        </div>
      ) : (
        <>
          {/* Run Totals & Most Expensive Step Bar */}
          <div className="cf-cw-summary">
            <div className="cf-cw-totals">
              <span className={cx("cf-cw-total-primary", runStatus === "running" && "cf-cw-shimmer")}>
                {mode === "cost"
                  ? formatCost(tree.totalCost)
                  : `${formatCompactTokens(tree.totalTokens)} tokens`}
              </span>
              <span className="cf-time">
                {mode === "cost"
                  ? `${formatCompactTokens(tree.totalTokensIn)} in · ${formatCompactTokens(tree.totalTokensOut)} out`
                  : `${formatCost(tree.totalCost)} · ${formatCompactTokens(tree.totalTokensIn)} in / ${formatCompactTokens(tree.totalTokensOut)} out`}
              </span>
              {tree.totalDuration !== undefined && (
                <span className="cf-time">· {formatDuration(tree.totalDuration)}</span>
              )}
            </div>

            {dearestNode && (
              <button
                type="button"
                className="cf-cw-dearest-btn"
                onClick={handleJumpMostExpensive}
              >
                <span className="cf-cw-dearest-label">Most expensive:</span>
                <strong className="cf-cw-dearest-name">{dearestNode.step.name}</strong>
                <span className="cf-cw-dearest-val">
                  {mode === "cost"
                    ? formatCost(dearestNode.ownCost)
                    : `${formatCompactTokens(dearestNode.ownTokens)} tok`}
                </span>
              </button>
            )}
          </div>

          {/* Decorative Column & Axis Tick Strip */}
          <div className="cf-cw-col-head" aria-hidden="true">
            <span className="cf-cw-col-step">Step</span>
            <span className="cf-cw-col-axis">
              {axis.ticks.map((tick, idx) => (
                <span
                  key={idx}
                  className="cf-cw-axis-tick"
                  data-edge={idx === 0 ? "start" : idx === axis.ticks.length - 1 ? "end" : undefined}
                  style={{ left: `${tick.pct}%` }}
                >
                  {tick.label}
                </span>
              ))}
            </span>
            <span className="cf-cw-col-in">In</span>
            <span className="cf-cw-col-out">Out</span>
            <span className="cf-cw-col-val">{mode === "cost" ? "Cost" : "Tokens"}</span>
            <span className="cf-cw-col-time">Time</span>
          </div>

          {/* Roving-Focus ARIA Tree */}
          <ul
            role="tree"
            aria-labelledby={headingId}
            className="cf-cw-tree"
            style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}
          >
            {visibleRows.map((node, index) => {
              const { step } = node;
              const hasChildren = node.children.length > 0;
              const isCollapsed = collapsedSet.has(node.id);
              const isOpen = openId === node.id;
              const isFocused = activeFocusId === node.id;
              const isDearest = dearestNode?.id === node.id;

              const rawStart = mode === "cost" ? node.costStart : node.tokenStart;
              const rawEnd = mode === "cost" ? node.costEnd : node.tokenEnd;
              const isCredit = rawEnd < rawStart;
              const barMin = Math.min(rawStart, rawEnd);
              const barMax = Math.max(rawStart, rawEnd);
              const leftPct = Math.max(0, Math.min(100, ((barMin - axis.min) / axis.span) * 100));
              const rawWidthPct = ((barMax - barMin) / axis.span) * 100;
              const widthPct = Math.max(
                rawEnd === rawStart ? 0.5 : 1.1,
                Math.min(100 - leftPct, rawWidthPct),
              );

              const ariaLabelParts = [
                step.name,
                kindWord(step.kind),
                statusWord(step.status),
                formatCost(node.branchCost),
                `${formatCompactTokens(node.branchTokens)} tokens`,
              ];
              if (node.branchDuration !== undefined) {
                ariaLabelParts.push(formatDuration(node.branchDuration));
              }
              if (isCredit) {
                ariaLabelParts.push("credit");
              }

              const detailLabels = detailLabelsForKind(step.kind);
              const hasDetailsContent =
                Boolean(step.input) ||
                Boolean(step.output) ||
                Boolean(step.error) ||
                Boolean(step.model) ||
                Boolean(step.detail);

              return (
                <li
                  key={node.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(node.id, el);
                    else rowRefs.current.delete(node.id);
                  }}
                  role="treeitem"
                  aria-level={node.depth + 1}
                  aria-posinset={node.posInSet}
                  aria-setsize={node.setSize}
                  aria-expanded={hasChildren ? !isCollapsed : undefined}
                  aria-selected={isOpen}
                  aria-label={ariaLabelParts.join(", ")}
                  tabIndex={isFocused ? 0 : -1}
                  className="cf-cw-item"
                  data-open={isOpen || undefined}
                  data-status={step.status}
                  data-kind={step.kind}
                  data-dearest={isDearest || undefined}
                  onFocus={() => setFocusedId(node.id)}
                  onClick={() => {
                    setFocusedId(node.id);
                    toggleOpenDetails(node);
                  }}
                  onKeyDown={(e) => handleRowKeyDown(e, node, index)}
                >
                  <div className="cf-cw-row">
                    {/* Left: Indented Step Name */}
                    <div
                      className="cf-cw-cell-step"
                      style={{ "--cf-cw-indent": `${Math.min(node.depth, 6) * 16}px` } as CSSProperties}
                    >
                      {hasChildren ? (
                        <span
                          className="cf-cw-chevron"
                          data-expanded={!isCollapsed || undefined}
                          aria-hidden="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedId(node.id);
                            toggleCollapsed(node.id);
                          }}
                        >
                          <ChevronRightIcon />
                        </span>
                      ) : (
                        <span className="cf-cw-chevron-spacer" aria-hidden="true" />
                      )}

                      <span className="cf-cw-kind-icon" data-kind={step.kind} aria-hidden="true">
                        {step.icon ?? <KindGlyph kind={step.kind} />}
                      </span>

                      <span className="cf-cw-name-wrap">
                        <span className="cf-cw-name" title={step.name}>
                          {step.name}
                        </span>
                        {(step.model || step.detail) && (
                          <span className="cf-cw-subtag" title={step.detail ?? step.model}>
                            {step.model ?? step.detail}
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Middle: Cumulative Waterfall Track */}
                    <div className="cf-cw-cell-track" aria-hidden="true">
                      <span className="cf-cw-grid">
                        <span style={{ left: "25%" }} />
                        <span style={{ left: "50%" }} />
                        <span style={{ left: "75%" }} />
                      </span>
                      <span
                        className="cf-cw-bar"
                        data-kind={step.kind}
                        data-status={step.status}
                        data-credit={isCredit || undefined}
                        data-branch={hasChildren || undefined}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                        }}
                      />
                    </div>

                    {/* Right: Figures */}
                    <span
                      className={cx(
                        "cf-cw-cell-num cf-cw-cell-in",
                        step.status === "running" && "cf-cw-shimmer",
                      )}
                    >
                      {formatCompactTokens(node.branchTokensIn)}
                    </span>

                    <span
                      className={cx(
                        "cf-cw-cell-num cf-cw-cell-out",
                        step.status === "running" && "cf-cw-shimmer",
                      )}
                    >
                      {formatCompactTokens(node.branchTokensOut)}
                    </span>

                    <span
                      className={cx(
                        "cf-cw-cell-num cf-cw-cell-primary",
                        step.status === "running" && "cf-cw-shimmer",
                      )}
                      data-credit={isCredit || undefined}
                    >
                      {mode === "cost"
                        ? formatCost(node.branchCost)
                        : formatCompactTokens(node.branchTokens)}
                    </span>

                    <span
                      className={cx(
                        "cf-cw-cell-num cf-cw-cell-time",
                        step.status === "running" && "cf-cw-shimmer",
                      )}
                    >
                      {node.branchDuration !== undefined
                        ? formatDuration(node.branchDuration)
                        : "—"}
                    </span>
                  </div>

                  {/* Inline Details Tray */}
                  {isOpen && (
                    <div
                      className="cf-cw-details"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          setOpenStep(null, undefined);
                          focusRow(node.id);
                        } else {
                          e.stopPropagation();
                        }
                      }}
                    >
                      <div className="cf-cw-details-meta">
                        <span className="cf-cw-meta-chip">{kindWord(step.kind)}</span>
                        {step.model && <span className="cf-cw-meta-chip">{step.model}</span>}
                        {step.detail && <span className="cf-muted">{step.detail}</span>}
                        <span className="cf-time">
                          {formatCost(node.branchCost)} · {formatCompactTokens(node.branchTokensIn)} in /{" "}
                          {formatCompactTokens(node.branchTokensOut)} out
                          {node.branchDuration !== undefined
                            ? ` · ${formatDuration(node.branchDuration)}`
                            : ""}
                        </span>
                      </div>

                      {step.error && (
                        <div className="cf-cw-detail-block" data-error="true">
                          <span className="cf-cw-detail-heading">Error</span>
                          <pre
                            className="cf-cw-pre"
                            tabIndex={isScrollableText(step.error) ? 0 : undefined}
                            aria-label={isScrollableText(step.error) ? `${step.name} Error` : undefined}
                          >
                            {step.error}
                          </pre>
                        </div>
                      )}

                      {step.input && (
                        <div className="cf-cw-detail-block">
                          <span className="cf-cw-detail-heading">{detailLabels.input}</span>
                          <pre
                            className="cf-cw-pre"
                            tabIndex={isScrollableText(step.input) ? 0 : undefined}
                            aria-label={
                              isScrollableText(step.input)
                                ? `${step.name} ${detailLabels.input}`
                                : undefined
                            }
                          >
                            {step.input}
                          </pre>
                        </div>
                      )}

                      {step.output && (
                        <div className="cf-cw-detail-block">
                          <span className="cf-cw-detail-heading">{detailLabels.output}</span>
                          <pre
                            className="cf-cw-pre"
                            tabIndex={isScrollableText(step.output) ? 0 : undefined}
                            aria-label={
                              isScrollableText(step.output)
                                ? `${step.name} ${detailLabels.output}`
                                : undefined
                            }
                          >
                            {step.output}
                          </pre>
                        </div>
                      )}

                      {!hasDetailsContent && (
                        <p className="cf-muted">No prompt, response, or error recorded for this step.</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
