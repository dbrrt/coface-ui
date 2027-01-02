"use client";
import { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import { type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Badge, EmptyState } from "./status.js";

export interface BranchNode {
  id: string;
  label: string;
  branch: string;
  time: string;
  current?: boolean;
  merged?: boolean;
}

export interface BranchHistoryProps {
  title?: string;
  checkpoints: BranchNode[];
  onRewind?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Git-style checkpoint and branch trail with rewind controls. */
export function BranchHistory({ title = "Checkpoints", checkpoints, onRewind, headingLevel = 3, className }: BranchHistoryProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{checkpoints.length} commits</span>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {checkpoints.map((cp) => (
          <li key={cp.id} className="cf-change-row" data-selected={cp.current || undefined}>
            <span className="cf-dot" data-tone={cp.current ? "accent" : cp.merged ? "success" : "neutral"} aria-hidden="true" />
            <span className="cf-fold-text">
              <span className="cf-int-head">
                <strong>{cp.label}</strong>
                <Badge tone="neutral">{cp.branch}</Badge>
                {cp.current && <Badge tone="accent">HEAD</Badge>}
              </span>
              <span className="cf-time">{cp.time}</span>
            </span>
            {onRewind && !cp.current && (
              <Button size="sm" variant="ghost" onClick={() => onRewind(cp.id)}>Rewind</Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface EvalRound {
  round: number;
  summary: string;
  score: number;
  passed: boolean;
}

export interface EvalLoopProps {
  title?: string;
  rounds: EvalRound[];
  targetScore?: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Iterative self-review / evaluation loop showing critique rounds and score progression. */
export function EvalLoop({ title = "Self-review loop", rounds, targetScore = 0.85, headingLevel = 3, className }: EvalLoopProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const latest = rounds.at(-1);

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {latest && <Badge tone={latest.passed ? "success" : "warning"}>Target {Math.round(targetScore * 100)}%</Badge>}
      </header>
      <ol className="cf-rows" aria-labelledby={titleId}>
        {rounds.map((r) => (
          <li key={r.round} className="cf-change-row">
            <Badge tone={r.passed ? "success" : "neutral"}>Round {r.round}</Badge>
            <span className="cf-fold-text">{r.summary}</span>
            <span className="cf-time">{Math.round(r.score * 100)}%</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export interface HypothesisNode {
  id: string;
  hypothesis: string;
  status: "confirmed" | "ruled-out" | "testing";
  evidence?: string;
}

export interface RootCauseTreeProps {
  title?: string;
  incident: string;
  hypotheses: HypothesisNode[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Causal hypothesis inspection list showing confirmed vs ruled-out failure paths. */
export function RootCauseTree({ title = "Root cause analysis", incident, hypotheses, headingLevel = 3, className }: RootCauseTreeProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const toneOf: Record<HypothesisNode["status"], Tone> = {
    confirmed: "danger",
    "ruled-out": "neutral",
    testing: "accent",
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">{incident}</span>
        </div>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {hypotheses.map((h) => (
          <li key={h.id} className="cf-change-row">
            <span className="cf-fold-text">
              <span style={{ textDecoration: h.status === "ruled-out" ? "line-through" : undefined }}>{h.hypothesis}</span>
              {h.evidence && <span className="cf-muted">{h.evidence}</span>}
            </span>
            <Badge tone={toneOf[h.status]}>{h.status}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface RouteTarget {
  id: string;
  model: string;
  policy: string;
  sharePct: number;
  fallbackOrder: number;
  healthy?: boolean;
}

export interface ModelRouterProps {
  title?: string;
  routes: RouteTarget[];
  cacheHitRate?: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Model routing policy, traffic split, fallback order, and semantic cache hit rate. */
export function ModelRouter({ title = "Model routing", routes, cacheHitRate, headingLevel = 3, className }: ModelRouterProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {cacheHitRate !== undefined && <Badge tone="success">{Math.round(cacheHitRate * 100)}% cache hit</Badge>}
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {routes.map((r) => (
          <li key={r.id} className="cf-sched-row">
            <span className="cf-fold-text">
              <span className="cf-int-head">
                <strong>{r.model}</strong>
                <Badge tone={r.healthy === false ? "danger" : "neutral"}>#{r.fallbackOrder}</Badge>
              </span>
              <span className="cf-muted">{r.policy}</span>
            </span>
            <div className="cf-sched-meter">
              <span className="cf-bar"><span style={{ width: `${r.sharePct}%`, background: "var(--cf-accent)" }} /></span>
              <span className="cf-time">{r.sharePct}%</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface FunnelStage {
  id: string;
  label: string;
  passed: number;
  blocked: number;
}

export interface GuardrailFunnelProps {
  title?: string;
  stages: FunnelStage[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Stage-by-stage safety and traffic funnel showing passed vs blocked counts. */
export function GuardrailFunnel({ title = "Guardrail funnel", stages, headingLevel = 3, className }: GuardrailFunnelProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const top = Math.max(1, ...stages.map((s) => s.passed + s.blocked));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{top.toLocaleString()} total</span>
      </header>
      <div className="cf-card-body">
        <ul className="cf-plan-actual">
          {stages.map((s) => {
            const total = s.passed + s.blocked;
            return (
              <li key={s.id}>
                <div className="cf-int-head">
                  <span>{s.label}</span>
                  <span className="cf-time" style={{ marginLeft: "auto" }}>{s.passed.toLocaleString()} passed · {s.blocked.toLocaleString()} blocked</span>
                </div>
                <span className="cf-bar"><span style={{ width: `${(total / top) * 100}%`, background: s.blocked > 0 ? "var(--cf-warning)" : "var(--cf-success)" }} /></span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export interface DecisionRuleRow {
  id: string;
  condition: string;
  outcome: string;
  matched: boolean;
  confidence?: number;
  weight?: number;
}

export interface DecisionMatrixOption {
  id: string;
  label: string;
  scores: Record<string, number>;
}

export interface DecisionMatrixProps {
  title?: string;
  rules?: DecisionRuleRow[];
  options?: DecisionMatrixOption[];
  weights?: Record<string, number>;
  highlightWinner?: boolean;
  onSelectOption?: (id: string) => void;
  filterMatchedOnly?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Policy / DMN decision table or weighted criteria matrix showing evaluated rules, outcomes, and winner. */
export function DecisionMatrix({
  title = "Decision rules", rules = [], options, weights = {}, highlightWinner = false,
  onSelectOption, filterMatchedOnly = false, headingLevel = 3, className,
}: DecisionMatrixProps) {
  const [onlyMatched, setOnlyMatched] = useState(filterMatchedOnly);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  if (options && options.length > 0) {
    const criteria = Array.from(new Set([...Object.keys(weights), ...options.flatMap((o) => Object.keys(o.scores))]));
    const totals = options.map((o) => {
      const total = criteria.reduce((sum, c) => sum + (o.scores[c] ?? 0) * (weights[c] ?? 1), 0);
      return { option: o, total };
    });
    const bestScore = Math.max(...totals.map((t) => t.total));

    return (
      <section className={cx("cf-card", className)} aria-labelledby={titleId}>
        <header className="cf-card-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
        </header>
        <div className="cf-table-scroll" tabIndex={0}>
          <table className="cf-table">
            <thead>
              <tr>
                <th scope="col">Option</th>
                {criteria.map((c) => (
                  <th key={c} scope="col" data-align="end">
                    {c}{weights[c] !== undefined ? ` (×${weights[c]})` : ""}
                  </th>
                ))}
                <th scope="col" data-align="end">Score</th>
                {onSelectOption && <th scope="col">Action</th>}
              </tr>
            </thead>
            <tbody>
              {totals.map(({ option, total }) => {
                const isWinner = highlightWinner && total === bestScore;
                return (
                  <tr key={option.id} data-selected={isWinner || undefined}>
                    <th scope="row">
                      {option.label}{" "}
                      {isWinner && <Badge tone="success">Winner</Badge>}
                    </th>
                    {criteria.map((c) => (
                      <td key={c} data-align="end">{(option.scores[c] ?? 0).toFixed(1)}</td>
                    ))}
                    <td data-align="end"><strong>{total.toFixed(2)}</strong></td>
                    {onSelectOption && (
                      <td>
                        <Button size="sm" variant={isWinner ? "primary" : "secondary"} onClick={() => onSelectOption(option.id)}>
                          Select
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  const visible = onlyMatched ? rules.filter((r) => r.matched) : rules;
  const bestConf = highlightWinner
    ? Math.max(-1, ...visible.filter((r) => r.matched).map((r) => (r.confidence ?? 1) * (r.weight ?? weights[r.id] ?? 1)))
    : -1;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Button size="sm" variant="ghost" aria-pressed={onlyMatched} onClick={() => setOnlyMatched(!onlyMatched)}>Matched only</Button>
      </header>
      <div className="cf-table-scroll" tabIndex={0}>
        <table className="cf-table">
          <thead>
            <tr>
              <th scope="col">Condition</th>
              <th scope="col">Outcome</th>
              <th scope="col" data-align="end">Confidence</th>
              <th scope="col">Result</th>
              {onSelectOption && <th scope="col">Action</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const w = r.weight ?? weights[r.id] ?? 1;
              const score = (r.confidence ?? 1) * w;
              const isWinner = highlightWinner && r.matched && score === bestConf;
              return (
                <tr key={r.id} data-selected={r.matched || undefined}>
                  <td>{r.condition}</td>
                  <td>
                    {r.outcome}{" "}
                    {isWinner && <Badge tone="success">Winner</Badge>}
                  </td>
                  <td data-align="end">{r.confidence !== undefined ? `${Math.round(r.confidence * 100)}%` : "—"}</td>
                  <td><Badge tone={r.matched ? "success" : "neutral"}>{r.matched ? "Hit" : "Miss"}</Badge></td>
                  {onSelectOption && (
                    <td>
                      <Button size="sm" variant="ghost" onClick={() => onSelectOption(r.id)}>Select</Button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared deterministic pixel mark & palette helpers                   */
/* ------------------------------------------------------------------ */

const ROUTING_PALETTE = [
  "var(--cf-accent, #2563eb)",
  "var(--cf-purple, #7c3aed)",
  "var(--cf-pink, #db2777)",
  "var(--cf-orange, #ea580c)",
  "var(--cf-teal, #0d9488)",
  "var(--cf-success, #16a34a)",
];

function routingColor(index: number, color?: string) {
  return color ?? ROUTING_PALETTE[index % ROUTING_PALETTE.length];
}

function PixelMark({ seed, color, active = false, size = 18 }: { seed: string; color?: string; active?: boolean; size?: number }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const on = ((hash >> (row * 2 + col)) & 1) === 1;
      if (on) {
        cells.push(row * 4 + col, row * 4 + (3 - col));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span
      className={cx("cf-pixel-mark", active && "cf-pixel-twinkle")}
      style={{ "--cf-mark-color": color ?? "var(--cf-accent)", width: size, height: size } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width={size} height={size}>
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.92" height="0.92" rx="0.15" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

function formatShortCount(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return n.toLocaleString();
}

function formatShortMs(ms: number) {
  if (!Number.isFinite(ms)) return "—";
  if (ms < 10) return `${ms.toFixed(2)} ms`;
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1).replace(/\.0$/, "")} s`;
  return `${(s / 60).toFixed(1).replace(/\.0$/, "")} min`;
}

function formatTinyUsd(cost: number) {
  if (!Number.isFinite(cost)) return "—";
  if (cost === 0) return "$0.00";
  if (cost < 0.01) return `$${cost.toFixed(5).replace(/0+$/, "").replace(/\.$/, "")}`;
  return `$${cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/* ------------------------------------------------------------------ */
/* 1. DecisionTree                                                     */
/* ------------------------------------------------------------------ */

export interface DecisionFlagText {
  text: string;
  note: string;
  source?: string;
}

export type DecisionText = string | DecisionFlagText | Array<string | DecisionFlagText>;

export interface DecisionTreeOption {
  label: string;
  effects?: DecisionText[];
  pick?: boolean;
}

export interface Decision {
  id: string;
  question: string;
  context?: string;
  agent: string;
  model?: string;
  icon?: ReactNode;
  risk?: "high" | "medium" | "low";
  options: DecisionTreeOption[];
}

export type DecisionChoice =
  | { index: number; option: DecisionTreeOption }
  | { other: string };

export interface DecisionTreeHandle {
  hover: (index: number | null) => void;
  choose: (index: number) => Promise<void>;
  setOther: (text: string) => void;
  send: () => Promise<void>;
  next: () => void;
  previous: () => void;
  peek: (flagIndex?: number) => void;
}

export interface DecisionTreeProps {
  decisions: Decision[];
  onChoose?: (decision: Decision, choice: DecisionChoice) => string | void | Promise<string | void>;
  allowOther?: boolean;
  title?: string;
  className?: string;
}

function normalizeTextParts(value: DecisionText): Array<string | DecisionFlagText> {
  return Array.isArray(value) ? value : [value];
}

/** An agent stuck on a decision lays out its options, consequences, risky flags, and preferred pick. */
export const DecisionTree = forwardRef<DecisionTreeHandle, DecisionTreeProps>(function DecisionTree(
  { decisions, onChoose, allowOther = true, title = "Decisions", className },
  ref,
) {
  const titleId = useId();
  const noteBaseId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredBranch, setHoveredBranch] = useState<number | null>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState("");
  const [openFlag, setOpenFlag] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const otherRef = useRef<HTMLTextAreaElement>(null);
  const rootRef = useRef<HTMLElement>(null);

  const safeIndex = Math.min(activeIndex, Math.max(0, decisions.length - 1));
  const current = decisions[safeIndex];

  useEffect(() => {
    setHoveredBranch(null);
    setOtherOpen(false);
    setOpenFlag(null);
    setOutcome(null);
  }, [current?.id]);

  const flatFlags = useMemo(() => {
    if (!current) return [];
    const list: Array<{ branchIndex: number; effectIndex: number; partIndex: number; flag: DecisionFlagText }> = [];
    current.options.forEach((opt, bIdx) => {
      (opt.effects ?? []).forEach((eff, eIdx) => {
        normalizeTextParts(eff).forEach((part, pIdx) => {
          if (typeof part !== "string") {
            list.push({ branchIndex: bIdx, effectIndex: eIdx, partIndex: pIdx, flag: part });
          }
        });
      });
    });
    return list;
  }, [current]);

  const chooseBranch = async (index: number) => {
    if (!current || busy) return;
    const option = current.options[index];
    if (!option) return;
    setBusy(true);
    setHoveredBranch(index);
    try {
      const reply = await onChoose?.(current, { index, option });
      const msg = typeof reply === "string" && reply.trim() ? reply : `${option.label} · Approved`;
      setOutcome(msg);
      setAnnouncement(`${current.agent}: ${option.label}. ${msg}`);
    } finally {
      setBusy(false);
    }
  };

  const sendOther = async () => {
    if (!current || busy) return;
    const trimmed = otherText.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      const reply = await onChoose?.(current, { other: trimmed });
      const msg = typeof reply === "string" && reply.trim() ? reply : "Instruction sent";
      setOutcome(msg);
      setOtherText("");
      setOtherOpen(false);
      setAnnouncement(`${current.agent}: Sent instruction "${trimmed}". ${msg}`);
    } finally {
      setBusy(false);
    }
  };

  const next = () => setActiveIndex((i) => (decisions.length ? (i + 1) % decisions.length : 0));
  const previous = () => setActiveIndex((i) => (decisions.length ? (i - 1 + decisions.length) % decisions.length : 0));

  useImperativeHandle(ref, () => ({
    hover: (idx) => setHoveredBranch(idx),
    choose: chooseBranch,
    setOther: (txt) => {
      setOtherOpen(true);
      setOtherText(txt);
    },
    send: sendOther,
    next,
    previous,
    peek: (flagIdx) => {
      if (flatFlags.length === 0) return;
      if (flagIdx !== undefined) {
        setOpenFlag(flagIdx >= 0 && flagIdx < flatFlags.length ? flagIdx : null);
      } else {
        setOpenFlag((prev) => (prev === null ? 0 : (prev + 1) % flatFlags.length));
      }
    },
  }));

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!current) return;
    const inTextarea = e.target instanceof HTMLTextAreaElement;
    if (e.key === "Escape") {
      if (openFlag !== null) {
        e.preventDefault();
        setOpenFlag(null);
      } else if (otherOpen) {
        e.preventDefault();
        setOtherOpen(false);
      }
      return;
    }
    if (inTextarea) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void sendOther();
      }
      return;
    }
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "j") {
      if (decisions.length > 1) {
        e.preventDefault();
        next();
      }
    } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "k") {
      if (decisions.length > 1) {
        e.preventDefault();
        previous();
      }
    } else if (e.key.toLowerCase() === "f") {
      if (flatFlags.length > 0) {
        e.preventDefault();
        setOpenFlag((prev) => (prev === null ? 0 : (prev + 1) % flatFlags.length));
      }
    } else if (/^[1-9]$/.test(e.key)) {
      const num = Number(e.key);
      if (num >= 1 && num <= current.options.length) {
        e.preventDefault();
        void chooseBranch(num - 1);
      } else if (allowOther && num === current.options.length + 1) {
        e.preventDefault();
        setOtherOpen(true);
        requestAnimationFrame(() => otherRef.current?.focus());
      }
    }
  };

  let runningFlagCounter = 0;

  return (
    <section
      ref={rootRef}
      className={cx("cf-card cf-dtree", className)}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <HeadingOrSpan id={titleId} className="cf-card-title">{title}</HeadingOrSpan>
          {decisions.length > 0 && (
            <span className="cf-time">{safeIndex + 1} of {decisions.length}</span>
          )}
        </div>
        {decisions.length > 1 && (
          <div className="cf-row-actions">
            <Button size="sm" variant="ghost" onClick={previous} aria-label="Previous decision">Prev</Button>
            <Button size="sm" variant="ghost" onClick={next} aria-label="Next decision">Next</Button>
          </div>
        )}
      </header>

      {!current ? (
        <EmptyState title="No open decisions" description="All agent branches have been decided." />
      ) : (
        <div className="cf-dtree-body" data-has-hover={hoveredBranch !== null || undefined}>
          <div className="cf-dtree-question">
            <div className="cf-int-head">
              {current.icon ?? <PixelMark seed={current.agent} active={!outcome} />}
              <strong>{current.agent}</strong>
              {current.model && <Badge tone="neutral">{current.model}</Badge>}
              {(current.risk === "high" || current.risk === "medium") && (
                <Badge tone={current.risk === "high" ? "danger" : "warning"}>{current.risk} risk</Badge>
              )}
            </div>
            <p className="cf-dtree-prompt">{current.question}</p>
            {current.context && <p className="cf-muted">{current.context}</p>}
            {outcome && (
              <div className="cf-dtree-outcome" role="status">
                <CheckIcon />
                <span>{outcome}</span>
              </div>
            )}
          </div>

          <div className="cf-dtree-rail" aria-hidden="true" />

          <div className="cf-dtree-branches" role="group" aria-label="Decision branches">
            {current.options.slice(0, 4).map((opt, idx) => {
              const highlighted = hoveredBranch === idx;
              const dimmed = hoveredBranch !== null && hoveredBranch !== idx;
              const shortcut = String(idx + 1);
              return (
                <div
                  key={`${current.id}-opt-${idx}`}
                  className="cf-dtree-branch"
                  data-highlighted={highlighted || undefined}
                  data-dimmed={dimmed || undefined}
                  data-pick={opt.pick || undefined}
                  onMouseEnter={() => setHoveredBranch(idx)}
                  onMouseLeave={() => setHoveredBranch(null)}
                >
                  <button
                    type="button"
                    className="cf-dtree-btn"
                    disabled={busy}
                    aria-keyshortcuts={shortcut}
                    aria-label={`${opt.label}${opt.pick ? ", the agent's pick" : ""}`}
                    onClick={() => void chooseBranch(idx)}
                  >
                    <kbd className="cf-kbd">{shortcut}</kbd>
                    <span className="cf-dtree-btn-label">{opt.label}</span>
                    {opt.pick && <Badge tone="accent">Agent&apos;s pick</Badge>}
                  </button>
                  {opt.effects && opt.effects.length > 0 && (
                    <ul className="cf-dtree-effects">
                      {opt.effects.map((eff, eIdx) => (
                        <li key={eIdx} className="cf-dtree-effect">
                          {normalizeTextParts(eff).map((part, pIdx) => {
                            if (typeof part === "string") return <span key={pIdx}>{part}</span>;
                            const flagIdx = runningFlagCounter++;
                            const isOpen = openFlag === flagIdx;
                            const tipId = `${noteBaseId}-${flagIdx}`;
                            return (
                              <span key={pIdx} className="cf-dtree-flag-wrap">
                                <button
                                  type="button"
                                  className="cf-dtree-flag"
                                  aria-expanded={isOpen}
                                  aria-describedby={isOpen ? tipId : undefined}
                                  onClick={() => setOpenFlag(isOpen ? null : flagIdx)}
                                  onMouseEnter={() => setOpenFlag(flagIdx)}
                                  onMouseLeave={() => setOpenFlag((cur) => (cur === flagIdx ? null : cur))}
                                >
                                  {part.text}
                                </button>
                                {isOpen && (
                                  <span id={tipId} role="tooltip" className="cf-dtree-tip">
                                    <span>{part.note}</span>
                                    {part.source && <span className="cf-muted"> · {part.source}</span>}
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}

            {allowOther && (
              <div className="cf-dtree-branch cf-dtree-other">
                <button
                  type="button"
                  className="cf-dtree-btn"
                  aria-expanded={otherOpen}
                  aria-keyshortcuts={String(Math.min(current.options.length, 4) + 1)}
                  onClick={() => {
                    const nextOpen = !otherOpen;
                    setOtherOpen(nextOpen);
                    if (nextOpen) requestAnimationFrame(() => otherRef.current?.focus());
                  }}
                >
                  <kbd className="cf-kbd">{Math.min(current.options.length, 4) + 1}</kbd>
                  <span className="cf-dtree-btn-label">Other…</span>
                </button>
                {otherOpen && (
                  <div className="cf-dtree-other-box">
                    <label className="cf-sr" htmlFor={`${noteBaseId}-other`}>Custom instruction</label>
                    <textarea
                      id={`${noteBaseId}-other`}
                      ref={otherRef}
                      rows={Math.min(3, Math.max(2, otherText.split("\n").length))}
                      className="cf-dtree-textarea"
                      placeholder="Write your own instruction…"
                      value={otherText}
                      onChange={(e) => setOtherText(e.target.value)}
                    />
                    <div className="cf-row-actions">
                      <Button size="sm" variant="primary" disabled={busy || !otherText.trim()} onClick={() => void sendOther()}>
                        Send
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setOtherOpen(false)}>Cancel</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <div className="cf-sr" role="status" aria-live="polite">{announcement}</div>
    </section>
  );
});

function HeadingOrSpan({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return <h3 id={id} className={className}>{children}</h3>;
}

/* ------------------------------------------------------------------ */
/* 2. JudgeBracket                                                     */
/* ------------------------------------------------------------------ */

export interface Contender {
  id: string;
  name: string;
  icon?: ReactNode;
  meta?: string;
  output?: string;
}

export interface BracketVerdict {
  winner: string;
  reason?: string;
  scores?: [number, number];
}

export interface JudgeBracketProps {
  contenders: Contender[];
  verdicts?: Record<string, BracketVerdict>;
  judging?: string;
  judge?: string;
  task?: string;
  onPick?: (winner: Contender) => void;
  title?: string;
  className?: string;
}

interface MatchSlot {
  key: string;
  round: number;
  match: number;
  a: Contender | null;
  b: Contender | null;
  verdict?: BracketVerdict;
  winner: Contender | null;
}

/** LLM judge tournament bracket comparing contenders two at a time with side-by-side rationale. */
export function JudgeBracket({
  contenders,
  verdicts = {},
  judging,
  judge,
  task,
  onPick,
  title = "Judge",
  className,
}: JudgeBracketProps) {
  const titleId = useId();
  const rounds = useMemo(() => {
    const count = contenders.length >= 2 ? Math.pow(2, Math.floor(Math.log2(contenders.length))) : 0;
    if (count < 2) return [] as MatchSlot[][];
    const totalRounds = Math.log2(count);
    const result: MatchSlot[][] = [];
    for (let r = 0; r < totalRounds; r++) {
      const matchesInRound = count / Math.pow(2, r + 1);
      const list: MatchSlot[] = [];
      for (let m = 0; m < matchesInRound; m++) {
        const key = `${r}:${m}`;
        let a: Contender | null = null;
        let b: Contender | null = null;
        if (r === 0) {
          a = contenders[m * 2] ?? null;
          b = contenders[m * 2 + 1] ?? null;
        } else {
          a = result[r - 1]?.[m * 2]?.winner ?? null;
          b = result[r - 1]?.[m * 2 + 1]?.winner ?? null;
        }
        const v = verdicts[key];
        const winner = v && a && v.winner === a.id ? a : v && b && v.winner === b.id ? b : null;
        list.push({ key, round: r, match: m, a, b, verdict: v, winner });
      }
      result.push(list);
    }
    return result;
  }, [contenders, verdicts]);

  const [selectedKey, setSelectedKey] = useState<string | null>(() => judging ?? rounds[0]?.[0]?.key ?? null);
  const slotRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (judging) setSelectedKey(judging);
  }, [judging]);

  const flatMatches = rounds.flat();
  const activeMatch = flatMatches.find((m) => m.key === selectedKey) ?? flatMatches.find((m) => m.key === judging) ?? flatMatches[0] ?? null;
  const finalMatch = rounds.at(-1)?.[0] ?? null;
  const champion = finalMatch?.winner ?? null;

  const leaderLabel = champion
    ? `Winner: ${champion.name}`
    : judging
      ? `Judging match ${judging}`
      : `${Object.keys(verdicts).length} of ${flatMatches.length} matches decided`;

  const moveFocus = (r: number, m: number) => {
    const target = rounds[r]?.[m];
    if (!target) return;
    setSelectedKey(target.key);
    slotRefs.current[target.key]?.focus();
  };

  const onMatchKeyDown = (e: KeyboardEvent<HTMLButtonElement>, slot: MatchSlot) => {
    if (e.key === "ArrowRight") {
      if (slot.round + 1 < rounds.length) {
        e.preventDefault();
        moveFocus(slot.round + 1, Math.floor(slot.match / 2));
      }
    } else if (e.key === "ArrowLeft") {
      if (slot.round > 0) {
        e.preventDefault();
        moveFocus(slot.round - 1, slot.match * 2);
      }
    } else if (e.key === "ArrowDown") {
      if (slot.match + 1 < (rounds[slot.round]?.length ?? 0)) {
        e.preventDefault();
        moveFocus(slot.round, slot.match + 1);
      }
    } else if (e.key === "ArrowUp") {
      if (slot.match > 0) {
        e.preventDefault();
        moveFocus(slot.round, slot.match - 1);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      const target = judging ?? rounds[0]?.[0]?.key ?? null;
      if (target) {
        setSelectedKey(target);
        slotRefs.current[target]?.focus();
      }
    }
  };

  return (
    <section className={cx("cf-card cf-bracket", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <h3 id={titleId} className="cf-card-title">{title}</h3>
          {task && <span className="cf-muted">{task}</span>}
        </div>
        <div className="cf-int-head" role="status" aria-live="polite">
          {judge && <Badge tone="neutral">Judge: {judge}</Badge>}
          <span className="cf-time">{leaderLabel}</span>
        </div>
      </header>

      {rounds.length === 0 ? (
        <EmptyState title="Need contenders" description="Provide at least 2 contenders to build a bracket." />
      ) : (
        <>
          <div className="cf-bracket-grid">
            {rounds.map((roundSlots, rIdx) => (
              <div key={rIdx} className="cf-bracket-round" aria-label={`Round ${rIdx + 1}`}>
                <span className="cf-bracket-round-label">
                  {rIdx === rounds.length - 1 ? "Final" : `Round ${rIdx + 1}`}
                </span>
                <div className="cf-bracket-col">
                  {roundSlots.map((slot) => {
                    const isJudging = judging === slot.key;
                    const isSelected = activeMatch?.key === slot.key;
                    const aWon = Boolean(slot.winner && slot.a && slot.winner.id === slot.a.id);
                    const bWon = Boolean(slot.winner && slot.b && slot.winner.id === slot.b.id);
                    const label = `Round ${rIdx + 1}, ${slot.a?.name ?? "TBD"} vs ${slot.b?.name ?? "TBD"}, ${
                      slot.winner ? `${slot.winner.name} won` : isJudging ? "currently being judged" : "pending"
                    }`;
                    return (
                      <button
                        key={slot.key}
                        ref={(el) => { slotRefs.current[slot.key] = el; }}
                        type="button"
                        className="cf-bracket-match"
                        data-selected={isSelected || undefined}
                        data-judging={isJudging || undefined}
                        data-decided={Boolean(slot.winner) || undefined}
                        aria-label={label}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedKey(slot.key)}
                        onKeyDown={(e) => onMatchKeyDown(e, slot)}
                      >
                        <div className="cf-bracket-seed" data-win={aWon || undefined} data-lose={bWon || undefined}>
                          {slot.a?.icon}
                          <span className="cf-bracket-name">{slot.a?.name ?? "TBD"}</span>
                          {slot.verdict?.scores && <span className="cf-time">{slot.verdict.scores[0]}</span>}
                          {aWon && <CheckIcon />}
                        </div>
                        <div className="cf-bracket-seed" data-win={bWon || undefined} data-lose={aWon || undefined}>
                          {slot.b?.icon}
                          <span className="cf-bracket-name">{slot.b?.name ?? "TBD"}</span>
                          {slot.verdict?.scores && <span className="cf-time">{slot.verdict.scores[1]}</span>}
                          {bWon && <CheckIcon />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {activeMatch && (
            <div className="cf-bracket-detail" aria-live="polite">
              <div className="cf-bracket-detail-head">
                <strong>
                  {activeMatch.round === rounds.length - 1 ? "Final" : `Round ${activeMatch.round + 1}`} ·{" "}
                  {activeMatch.a?.name ?? "TBD"} vs {activeMatch.b?.name ?? "TBD"}
                </strong>
                {activeMatch.verdict?.reason && <span className="cf-muted">{activeMatch.verdict.reason}</span>}
              </div>
              <div className="cf-bracket-compare">
                {[activeMatch.a, activeMatch.b].map((c, idx) => {
                  if (!c) return <div key={idx} className="cf-bracket-pane cf-muted">Waiting for prior round</div>;
                  const won = activeMatch.winner?.id === c.id;
                  const lost = Boolean(activeMatch.winner && !won);
                  const score = activeMatch.verdict?.scores?.[idx];
                  return (
                    <div key={c.id} className="cf-bracket-pane" data-win={won || undefined} data-lose={lost || undefined}>
                      <div className="cf-int-head">
                        {c.icon}
                        <strong>{c.name}</strong>
                        {score !== undefined && <Badge tone={won ? "success" : "neutral"}>{score}</Badge>}
                        {won && <Badge tone="success">Winner</Badge>}
                      </div>
                      {c.meta && <span className="cf-time">{c.meta}</span>}
                      {c.output && <p className="cf-bracket-output">{c.output}</p>}
                    </div>
                  );
                })}
              </div>
              {onPick && champion && activeMatch.key === finalMatch?.key && (
                <div className="cf-row-actions">
                  <Button size="sm" variant="primary" onClick={() => onPick(champion)}>
                    Use {champion.name}
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. AgentMailroom                                                    */
/* ------------------------------------------------------------------ */

export interface MailroomMail {
  id: string;
  from: string;
  subject: string;
  source?: { label: string; icon?: ReactNode };
  at?: string;
  state?: "new" | "reading" | "routing" | "routed";
  to?: string;
  why?: string;
  body?: string;
}

export interface MailroomTeam {
  id: string;
  name: string;
  color?: string;
  agents: Array<{ id: string; name: string }>;
  count?: number;
}

export interface MailroomDispatcher {
  id: string;
  name: string;
  role?: string;
}

export interface AgentMailroomProps {
  mail: MailroomMail[];
  teams: MailroomTeam[];
  dispatcher?: MailroomDispatcher;
  limit?: number;
  title?: string;
  className?: string;
}

/** Incoming mail and tickets triaged by a dispatcher agent onto team columns or to You. */
export function AgentMailroom({
  mail,
  teams,
  dispatcher = { id: "dispatcher", name: "Dispatcher", role: "Sorts every request" },
  limit = 3,
  title = "Agent mailroom",
  className,
}: AgentMailroomProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const dialogId = useId();

  const inboxItems = mail.filter((m) => !m.state || m.state === "new");
  const visibleInbox = inboxItems.slice(0, limit);
  const overflowCount = Math.max(0, inboxItems.length - limit);
  const reading = mail.find((m) => m.state === "reading");
  const routing = mail.find((m) => m.state === "routing");
  const activeItem = reading ?? routing;

  const youItems = mail.filter((m) => m.to === "you" && (m.state === "routed" || m.state === "routing"));
  const selectedMail = mail.find((m) => m.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedMail) {
      closeRef.current?.focus();
    }
  }, [selectedMail]);

  const closeModal = () => {
    setSelectedId(null);
    triggerRef.current?.focus();
  };

  const resolveDestination = (to?: string) => {
    if (!to) return { teamName: undefined, agentName: undefined };
    if (to === "you") return { teamName: "You", agentName: "You" };
    for (const team of teams) {
      const ag = team.agents.find((a) => a.id === to);
      if (ag) return { teamName: team.name, agentName: ag.name };
    }
    return { teamName: undefined, agentName: to };
  };

  const statusAnnouncement = reading
    ? `${dispatcher.name} reading ${reading.subject}`
    : routing
      ? `${dispatcher.name} routing ${routing.subject} to ${resolveDestination(routing.to).agentName ?? "team"}`
      : `${inboxItems.length} in inbox`;

  return (
    <div
      className={cx("cf-card cf-mailroom", className)}
      role="group"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selectedMail) {
          e.preventDefault();
          closeModal();
        }
      }}
    >
      <div className="cf-sr" role="status" aria-live="polite">{statusAnnouncement}</div>

      <div className="cf-mailroom-top">
        <div className="cf-mailroom-inbox" aria-label="Incoming inbox">
          <div className="cf-mailroom-col-head">
            <strong>Inbox</strong>
            <Badge tone="neutral">{inboxItems.length}</Badge>
          </div>
          {visibleInbox.length === 0 ? (
            <span className="cf-muted">Queue clear</span>
          ) : (
            <ul className="cf-rows">
              {visibleInbox.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className="cf-mailroom-item"
                    onClick={(e) => {
                      triggerRef.current = e.currentTarget;
                      setSelectedId(m.id);
                    }}
                  >
                    <span className="cf-mailroom-sub">{m.subject}</span>
                    <span className="cf-time">{m.from}{m.source ? ` · ${m.source.label}` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {overflowCount > 0 && <span className="cf-time">+{overflowCount} more</span>}
        </div>

        <div className="cf-mailroom-dispatcher" data-active={Boolean(activeItem) || undefined}>
          <div className="cf-int-head">
            <PixelMark seed={dispatcher.id} active={Boolean(activeItem)} />
            <div>
              <strong>{dispatcher.name}</strong>
              {dispatcher.role && <div className="cf-muted">{dispatcher.role}</div>}
            </div>
          </div>
          {activeItem ? (
            <div className="cf-mailroom-dispatching">
              <Badge tone="accent">{activeItem.state === "reading" ? "Reading" : "Routing"}</Badge>
              <span className="cf-mailroom-sub">{activeItem.subject}</span>
              {activeItem.why && <span className="cf-muted">{activeItem.why}</span>}
            </div>
          ) : (
            <span className="cf-muted">Waiting for next request</span>
          )}
        </div>

        <div className="cf-mailroom-you" aria-label="Needs you">
          <div className="cf-mailroom-col-head">
            <strong>You</strong>
            <Badge tone={youItems.length > 0 ? "warning" : "neutral"}>{youItems.length}</Badge>
          </div>
          {youItems.length === 0 ? (
            <span className="cf-muted">Nothing escalated</span>
          ) : (
            <ul className="cf-rows">
              {youItems.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className="cf-mailroom-item"
                    onClick={(e) => {
                      triggerRef.current = e.currentTarget;
                      setSelectedId(m.id);
                    }}
                  >
                    <span className="cf-mailroom-sub">{m.subject}</span>
                    <span className="cf-time">{m.why ?? m.from}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="cf-mailroom-teams">
        {teams.map((team, tIdx) => {
          const agentIds = new Set(team.agents.map((a) => a.id));
          const teamMail = mail.filter((m) => m.to && agentIds.has(m.to) && (m.state === "routed" || m.state === "routing"));
          const totalCount = (team.count ?? 0) + teamMail.length;
          const teamColor = routingColor(tIdx, team.color);
          return (
            <div
              key={team.id}
              className="cf-mailroom-team"
              style={{ "--cf-team-color": teamColor } as CSSProperties}
            >
              <div className="cf-mailroom-col-head">
                <span className="cf-int-head">
                  <span className="cf-dot" style={{ background: teamColor }} aria-hidden="true" />
                  <strong>{team.name}</strong>
                </span>
                <span className="cf-time">{totalCount}</span>
              </div>
              <div className="cf-mailroom-agents">
                {team.agents.map((ag) => (
                  <span key={ag.id} className="cf-mailroom-agent-chip">
                    <PixelMark seed={ag.id} color={teamColor} size={14} />
                    <span>{ag.name}</span>
                  </span>
                ))}
              </div>
              <ul className="cf-rows">
                {teamMail.map((m) => {
                  const ag = team.agents.find((a) => a.id === m.to);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        className="cf-mailroom-item"
                        data-routing={m.state === "routing" || undefined}
                        onClick={(e) => {
                          triggerRef.current = e.currentTarget;
                          setSelectedId(m.id);
                        }}
                      >
                        <span className="cf-mailroom-sub">{m.subject}</span>
                        <span className="cf-time">
                          {m.from}
                          {ag ? ` → ${ag.name}` : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      {selectedMail && (
        <div
          className="cf-mailroom-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="cf-mailroom-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogId}
          >
            <header className="cf-card-head">
              <h4 id={dialogId} className="cf-card-title">{selectedMail.subject}</h4>
              <Button ref={closeRef} size="sm" variant="ghost" onClick={closeModal} aria-label="Close message">
                <CloseIcon />
              </Button>
            </header>
            <div className="cf-mailroom-dialog-meta">
              <span><strong>From:</strong> {selectedMail.from}</span>
              {selectedMail.source && <span><strong>Source:</strong> {selectedMail.source.label}</span>}
              {selectedMail.at && <span><strong>Time:</strong> {selectedMail.at}</span>}
              <span><strong>Status:</strong> {selectedMail.state ?? "new"}</span>
              {selectedMail.to && (
                <span>
                  <strong>Assigned:</strong> {resolveDestination(selectedMail.to).teamName}
                  {resolveDestination(selectedMail.to).agentName && resolveDestination(selectedMail.to).agentName !== resolveDestination(selectedMail.to).teamName
                    ? ` · ${resolveDestination(selectedMail.to).agentName}`
                    : ""}
                </span>
              )}
            </div>
            {selectedMail.why && <p className="cf-muted">Reason: {selectedMail.why}</p>}
            {selectedMail.body && <p className="cf-mailroom-body">{selectedMail.body}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. ModelCascade                                                     */
/* ------------------------------------------------------------------ */

export interface CascadeItem {
  id: string;
  tier: string;
  title: string;
  text?: string;
  source?: { name: string; logo?: ReactNode };
  output?: { name: string; value: string };
}

export interface CascadeTier {
  id: string;
  name: string;
  subtitle?: string;
  kind?: "model" | "person";
  tone?: "blue" | "purple" | "pink" | "teal" | "orange" | "green";
  latencyMs?: number;
  costPer1k?: number;
  logo?: ReactNode;
}

export interface ModelCascadeProps {
  items: CascadeItem[];
  tiers: CascadeTier[];
  baseline?: string;
  window?: number;
  className?: string;
}

const CASCADE_TONE_ORDER: NonNullable<CascadeTier["tone"]>[] = ["blue", "purple", "pink", "teal", "orange", "green"];

function cascadeToneColor(tone: NonNullable<CascadeTier["tone"]>) {
  switch (tone) {
    case "blue": return "var(--cf-accent, #2563eb)";
    case "purple": return "var(--cf-purple, #7c3aed)";
    case "pink": return "var(--cf-pink, #db2777)";
    case "teal": return "var(--cf-teal, #0d9488)";
    case "orange": return "var(--cf-orange, #ea580c)";
    case "green": return "var(--cf-success, #16a34a)";
  }
}

/** Cascading tier visualizer: fast model first, larger model on uncertainty, person for the rest, with cost savings. */
export function ModelCascade({
  items,
  tiers,
  baseline,
  window = 120,
  className,
}: ModelCascadeProps) {
  const titleId = useId();
  const windowed = items.slice(-Math.max(1, window));
  const latest = windowed.at(-1);
  const total = windowed.length;

  const modelTiers = tiers.filter((t) => t.kind !== "person");
  const baselineTier = tiers.find((t) => t.id === baseline) ?? modelTiers.at(-1) ?? tiers.at(-1);

  const tierStats = useMemo(() => {
    const counts = new Map<string, CascadeItem[]>();
    for (const t of tiers) counts.set(t.id, []);
    for (const it of windowed) {
      counts.get(it.tier)?.push(it);
    }
    let actualCost = 0;
    let baselineCost = 0;
    const basePerReq = baselineTier
      ? (baselineTier.kind === "person" ? (baselineTier.costPer1k ?? 0) : (baselineTier.costPer1k ?? 0) / 1000)
      : 0;
    for (const it of windowed) {
      const stopIdx = tiers.findIndex((t) => t.id === it.tier);
      if (stopIdx >= 0) {
        for (let i = 0; i <= stopIdx; i++) {
          const t = tiers[i];
          if (!t) continue;
          actualCost += t.kind === "person" ? (t.costPer1k ?? 0) : (t.costPer1k ?? 0) / 1000;
        }
      }
      baselineCost += basePerReq;
    }
    const saved = Math.max(0, baselineCost - actualCost);
    const savedPct = baselineCost > 0 ? Math.round((saved / baselineCost) * 100) : 0;
    return { counts, actualCost, baselineCost, saved, savedPct };
  }, [tiers, windowed, baselineTier]);

  const latestTier = latest ? tiers.find((t) => t.id === latest.tier) : undefined;

  return (
    <section className={cx("cf-card cf-cascade", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <h3 id={titleId} className="cf-card-title">Model cascade</h3>
          {baselineTier && (
            <span className="cf-muted">
              {total} requests · {tierStats.savedPct}% saved vs {baselineTier.name}
            </span>
          )}
        </div>
        <div className="cf-int-head">
          <Badge tone="success">{formatTinyUsd(tierStats.saved)} saved</Badge>
        </div>
      </header>

      <div className="cf-sr" role="status" aria-live="polite">
        {latest && latestTier
          ? `${latest.title}: handled by ${latestTier.name}${latest.output ? `, ${latest.output.name} ${latest.output.value}` : ""}`
          : "Waiting for requests"}
      </div>

      <div className="cf-cascade-layout">
        <div className="cf-cascade-input">
          {latest ? (
            <>
              <div className="cf-int-head">
                {latest.source?.logo}
                <span className="cf-time">{latest.source?.name ?? "Incoming"}</span>
                {latestTier && (
                  <Badge tone="accent">{latestTier.name}</Badge>
                )}
              </div>
              <strong className="cf-cascade-title">{latest.title}</strong>
              {latest.text && <p className="cf-cascade-text">{latest.text}</p>}
              {latest.output && (
                <div className="cf-cascade-output">
                  <span className="cf-muted">{latest.output.name}:</span>{" "}
                  <strong>{latest.output.value}</strong>
                </div>
              )}
            </>
          ) : (
            <span className="cf-muted">No requests yet</span>
          )}
        </div>

        <ol className="cf-cascade-tiers">
          {tiers.map((tier, idx) => {
            const tierItems = tierStats.counts.get(tier.id) ?? [];
            const sharePct = total > 0 ? Math.round((tierItems.length / total) * 100) : 0;
            const tone = tier.tone ?? CASCADE_TONE_ORDER[idx % CASCADE_TONE_ORDER.length] ?? "blue";
            const color = cascadeToneColor(tone);
            const isActive = latest?.tier === tier.id;
            const costStr = tier.costPer1k !== undefined
              ? tier.kind === "person"
                ? `${formatTinyUsd(tier.costPer1k)} / req`
                : `${formatTinyUsd(tier.costPer1k)} / 1k`
              : undefined;

            return (
              <li
                key={tier.id}
                className="cf-cascade-tier"
                data-active={isActive || undefined}
                style={{ "--cf-tier-color": color } as CSSProperties}
              >
                <div className="cf-cascade-tier-head">
                  <span className="cf-int-head">
                    {tier.logo ?? <PixelMark seed={tier.id} color={color} active={isActive} />}
                    <span>
                      <strong>{tier.name}</strong>
                      {tier.subtitle && <span className="cf-muted"> · {tier.subtitle}</span>}
                    </span>
                  </span>
                  <span className="cf-time">
                    {tier.latencyMs !== undefined ? formatShortMs(tier.latencyMs) : ""}
                    {tier.latencyMs !== undefined && costStr ? " · " : ""}
                    {costStr ?? ""}
                  </span>
                </div>
                <div className="cf-cascade-strip" aria-hidden="true">
                  {tierItems.slice(-48).map((it) => (
                    <span key={it.id} className="cf-cascade-sq" style={{ background: color }} />
                  ))}
                </div>
                <div className="cf-cascade-tier-foot">
                  <span>{sharePct}% of requests, {tierItems.length} in all</span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 5. FallbackChain                                                    */
/* ------------------------------------------------------------------ */

export interface FallbackAttempt {
  id: string;
  model: string;
  provider?: string;
  logo?: ReactNode;
  status: "waiting" | "trying" | "failed" | "answered" | "skipped";
  durationMs?: number;
  cost?: number;
  error?: string;
}

export interface ChainEnd {
  name: string;
  logo?: ReactNode;
  text?: string;
  details?: Array<{ label: string; value: string }>;
}

export interface FallbackChainProps {
  attempts: FallbackAttempt[];
  title?: string;
  route?: string;
  request?: ChainEnd;
  response?: ChainEnd;
  now?: number;
  onRetry?: () => void;
  className?: string;
}

/** Flow diagram of one request trying models in fallback order until one answers. */
export function FallbackChain({
  attempts,
  title = "Request",
  route,
  request,
  response,
  now,
  onRetry,
  className,
}: FallbackChainProps) {
  const titleId = useId();
  const baseTipId = useId();
  const isTrying = attempts.some((a) => a.status === "trying");
  const clockNow = useNow(isTrying && now === undefined);
  const currentNow = now ?? clockNow;
  const [mountTime, setMountTime] = useState<number | null>(() => currentNow);
  useEffect(() => {
    if (mountTime === null && currentNow !== null) setMountTime(currentNow);
  }, [mountTime, currentNow]);
  const [focusId, setFocusId] = useState<string | null>(null);

  const tryingIdx = attempts.findIndex((a) => a.status === "trying");
  const answeredIdx = attempts.findIndex((a) => a.status === "answered");
  const allFailed = attempts.length > 0 && attempts.every((a) => a.status === "failed");

  const totalDuration = attempts.reduce((sum, a) => sum + (a.durationMs ?? 0), 0);
  const liveDelta = currentNow !== null && mountTime !== null ? currentNow - mountTime : 0;
  const elapsedLive = isTrying ? Math.max(totalDuration, liveDelta) : totalDuration;
  const totalCost = attempts.reduce((sum, a) => sum + (a.cost ?? 0), 0);

  const summaryText = answeredIdx >= 0
    ? `Answered by ${attempts[answeredIdx]?.model ?? ""} in ${formatShortMs(elapsedLive)}`
    : allFailed
      ? `All ${attempts.length} models failed`
      : tryingIdx >= 0
        ? `Attempt ${tryingIdx + 1} of ${attempts.length}`
        : `${attempts.length} fallback models`;

  const stateLabel: Record<FallbackAttempt["status"], string> = {
    waiting: "Waiting",
    trying: "Trying…",
    failed: "Failed",
    answered: "Answered",
    skipped: "Not needed",
  };

  return (
    <section className={cx("cf-card cf-fbk", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <h3 id={titleId} className="cf-card-title">{title}</h3>
          {route && <Badge tone="neutral">{route}</Badge>}
        </div>
        <div className="cf-int-head" role="status" aria-live="polite">
          <span className="cf-time">{summaryText}</span>
          {totalCost > 0 && <Badge tone="neutral">{formatTinyUsd(totalCost)}</Badge>}
          {allFailed && onRetry && (
            <Button size="sm" variant="primary" onClick={onRetry}>Retry</Button>
          )}
        </div>
      </header>

      <div className="cf-fbk-diagram">
        {request && (
          <div className="cf-fbk-end">
            <button
              type="button"
              className="cf-fbk-node"
              aria-describedby={focusId === "req" ? `${baseTipId}-req` : undefined}
              onFocus={() => setFocusId("req")}
              onBlur={() => setFocusId(null)}
              onMouseEnter={() => setFocusId("req")}
              onMouseLeave={() => setFocusId(null)}
            >
              {request.logo}
              <span>{request.name}</span>
            </button>
            {focusId === "req" && (request.text || request.details?.length) && (
              <div id={`${baseTipId}-req`} role="tooltip" className="cf-fbk-tip">
                {request.text && <p>{request.text}</p>}
                {request.details?.map((d, i) => (
                  <div key={i} className="cf-time">{d.label}: {d.value}</div>
                ))}
              </div>
            )}
          </div>
        )}

        <ol className="cf-fbk-list">
          {attempts.map((a, idx) => {
            const tipId = `${baseTipId}-att-${a.id}`;
            const tipVisible = focusId === a.id;
            const tone: Tone =
              a.status === "answered"
                ? "success"
                : a.status === "failed"
                  ? "danger"
                  : a.status === "trying"
                    ? "accent"
                    : "neutral";
            return (
              <li key={a.id} className="cf-fbk-item" data-status={a.status}>
                <button
                  type="button"
                  className="cf-fbk-node"
                  data-status={a.status}
                  aria-describedby={tipVisible ? tipId : undefined}
                  aria-label={`${idx + 1}. ${a.model}${a.provider ? ` (${a.provider})` : ""}, ${a.error ?? stateLabel[a.status]}${a.durationMs !== undefined ? `, ${formatShortMs(a.durationMs)}` : ""}`}
                  onFocus={() => setFocusId(a.id)}
                  onBlur={() => setFocusId(null)}
                  onMouseEnter={() => setFocusId(a.id)}
                  onMouseLeave={() => setFocusId(null)}
                >
                  <span className="cf-int-head">
                    {a.logo}
                    <strong>{a.model}</strong>
                    {a.provider && <span className="cf-fbk-provider cf-muted">{a.provider}</span>}
                  </span>
                  <span className="cf-int-head">
                    <Badge tone={tone}>{a.error ?? stateLabel[a.status]}</Badge>
                    {a.durationMs !== undefined && <span className="cf-time">{formatShortMs(a.durationMs)}</span>}
                  </span>
                </button>
                {tipVisible && (
                  <div id={tipId} role="tooltip" className="cf-fbk-tip">
                    <div><strong>{a.model}</strong>{a.provider ? ` · ${a.provider}` : ""}</div>
                    <div className="cf-time">{a.error ?? stateLabel[a.status]}</div>
                    {a.cost !== undefined && <div className="cf-time">Cost: {formatTinyUsd(a.cost)}</div>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {response && (
          <div className="cf-fbk-end" data-answered={answeredIdx >= 0 || undefined}>
            <button
              type="button"
              className="cf-fbk-node"
              aria-describedby={focusId === "res" ? `${baseTipId}-res` : undefined}
              onFocus={() => setFocusId("res")}
              onBlur={() => setFocusId(null)}
              onMouseEnter={() => setFocusId("res")}
              onMouseLeave={() => setFocusId(null)}
            >
              {response.logo}
              <span>{response.name}</span>
              {answeredIdx >= 0 && <CheckIcon />}
            </button>
            {focusId === "res" && (response.text || response.details?.length) && (
              <div id={`${baseTipId}-res`} role="tooltip" className="cf-fbk-tip">
                {answeredIdx >= 0 && response.text ? <p>{response.text}</p> : <p className="cf-muted">Waiting for model response</p>}
                {response.details?.map((d, i) => (
                  <div key={i} className="cf-time">{d.label}: {d.value}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 6. CacheFlow                                                        */
/* ------------------------------------------------------------------ */

export interface CacheSource {
  id: string;
  name: string;
  logo?: ReactNode;
  rate: number;
  hitRate: number;
}

export interface CacheModel {
  id: string;
  name: string;
  logo?: ReactNode;
  share: number;
  errorRate?: number;
}

export interface CacheRange {
  id: string;
  label: string;
  long?: string;
}

export interface CacheFlowProps {
  sources: CacheSource[];
  models: CacheModel[];
  title?: string;
  subtitle?: string;
  agent?: string;
  previousHitRate?: number;
  ranges?: CacheRange[];
  range?: string;
  onRangeChange?: (id: string) => void;
  className?: string;
}

const DEFAULT_CACHE_RANGES: CacheRange[] = [
  { id: "24h", label: "24h", long: "Last 24 hours" },
  { id: "7d", label: "7d", long: "Last 7 days" },
  { id: "30d", label: "30d", long: "Last 30 days" },
];

/** Semantic cache traffic flow from sources through cache hits vs model misses and errors. */
export function CacheFlow({
  sources,
  models,
  title = "Cache flow",
  subtitle = "Semantic cache",
  agent,
  previousHitRate,
  ranges = DEFAULT_CACHE_RANGES,
  range: controlledRange,
  onRangeChange,
  className,
}: CacheFlowProps) {
  const titleId = useId();
  const [range, setRange] = useControlled(controlledRange, ranges[0]?.id ?? "24h", onRangeChange);
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);

  const visibleSources = activeSourceId ? sources.filter((s) => s.id === activeSourceId) : sources;
  const totalRate = visibleSources.reduce((s, x) => s + Math.max(0, x.rate), 0);
  const cacheHitRateNum = totalRate > 0
    ? visibleSources.reduce((s, x) => s + Math.max(0, x.rate) * x.hitRate, 0) / totalRate
    : 0;
  const hitRatePerSec = totalRate * cacheHitRateNum;
  const missRatePerSec = Math.max(0, totalRate - hitRatePerSec);

  const shareTotal = Math.max(1e-6, models.reduce((s, m) => s + Math.max(0, m.share), 0));
  const normalizedModels = models.map((m) => ({
    ...m,
    normShare: Math.max(0, m.share) / shareTotal,
  }));
  const errorRatePerSec = normalizedModels.reduce(
    (s, m) => s + missRatePerSec * m.normShare * (m.errorRate ?? 0),
    0,
  );

  const hitPct = Math.round(cacheHitRateNum * 100);
  const prevDelta = previousHitRate !== undefined ? Math.round((cacheHitRateNum - previousHitRate) * 100) : undefined;
  const diagramDescription = `Cache hit rate ${hitPct}%. ${sources.map((s) => `${s.name} ${s.rate} req/s`).join(", ")}. ${missRatePerSec.toFixed(1)} req/s to models, ${errorRatePerSec.toFixed(2)} req/s errors.`;

  return (
    <section className={cx("cf-card cf-cacheflow", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          {agent && <PixelMark seed={agent} />}
          <div>
            <h3 id={titleId} className="cf-card-title">{title}</h3>
            {subtitle && <span className="cf-cacheflow-sub cf-muted">{subtitle}</span>}
          </div>
        </div>
        {ranges.length > 0 && (
          <SegmentedControl
            aria-label="Period"
            value={range}
            onChange={setRange}
            options={ranges.map((r) => ({ value: r.id, label: r.label }))}
          />
        )}
      </header>

      <div className="cf-cacheflow-stats">
        <div className="cf-cacheflow-kpi">
          <span className="cf-cacheflow-big">{hitPct}%</span>
          <span className="cf-muted">Cache hit</span>
          {prevDelta !== undefined && (
            <Badge tone={prevDelta >= 0 ? "success" : "warning"}>
              {prevDelta >= 0 ? `+${prevDelta}%` : `${prevDelta}%`}
            </Badge>
          )}
        </div>
        <div className="cf-cacheflow-kpi">
          <strong>{totalRate.toFixed(1)}/s</strong>
          <span className="cf-muted">Incoming</span>
        </div>
        <div className="cf-cacheflow-kpi">
          <strong>{hitRatePerSec.toFixed(1)}/s</strong>
          <span className="cf-muted">Cached</span>
        </div>
        <div className="cf-cacheflow-kpi">
          <strong>{errorRatePerSec.toFixed(2)}/s</strong>
          <span className="cf-muted">Errors</span>
        </div>
      </div>

      <div className="cf-cacheflow-diagram" role="img" aria-label={diagramDescription}>
        <div className="cf-cacheflow-col">
          {sources.map((s) => {
            const faded = activeSourceId !== null && activeSourceId !== s.id;
            return (
              <div key={s.id} className="cf-cacheflow-node" data-faded={faded || undefined}>
                {s.logo}
                <span className="cf-cacheflow-name">{s.name}</span>
                <span className="cf-time">{s.rate}/s</span>
              </div>
            );
          })}
        </div>

        <div className="cf-cacheflow-col cf-cacheflow-mid">
          <div className="cf-cacheflow-hub">
            <strong>Semantic Cache</strong>
            <span className="cf-time">{hitPct}% hit · {hitRatePerSec.toFixed(1)}/s</span>
          </div>
          <div className="cf-cacheflow-bar" aria-hidden="true">
            <span className="cf-cacheflow-bar-hit" style={{ width: `${hitPct}%` }} />
            <span className="cf-cacheflow-bar-miss" style={{ width: `${100 - hitPct}%` }} />
          </div>
        </div>

        <div className="cf-cacheflow-col">
          <div className="cf-cacheflow-node" data-kind="hit">
            <strong>Cached answer</strong>
            <span className="cf-time">{hitRatePerSec.toFixed(1)}/s</span>
          </div>
          {normalizedModels.map((m) => {
            const modelRate = missRatePerSec * m.normShare;
            const errRate = modelRate * (m.errorRate ?? 0);
            return (
              <div key={m.id} className="cf-cacheflow-node">
                {m.logo}
                <span className="cf-cacheflow-name">{m.name}</span>
                <span className="cf-time">
                  {modelRate.toFixed(1)}/s{errRate > 0 ? ` · ${errRate.toFixed(2)} err` : ""}
                </span>
              </div>
            );
          })}
          {errorRatePerSec > 0 && (
            <div className="cf-cacheflow-node" data-kind="error">
              <strong>Errors</strong>
              <span className="cf-time">{errorRatePerSec.toFixed(2)}/s</span>
            </div>
          )}
        </div>
      </div>

      <div className="cf-cacheflow-chips" role="group" aria-label="Filter by source">
        {sources.map((s) => {
          const pressed = activeSourceId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              className="cf-cacheflow-chip"
              aria-pressed={pressed}
              title={s.name}
              onClick={() => setActiveSourceId(pressed ? null : s.id)}
            >
              {s.logo}
              <span>{s.name}</span>
              <span className="cf-time">{Math.round(s.hitRate * 100)}%</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 7. DecisionLoop                                                     */
/* ------------------------------------------------------------------ */

export interface LoopEvent {
  id: string;
  title: string;
  text?: string;
  source?: string;
  fields?: Array<{ label: string; value: string }>;
  decision: { choice: string; scores: Record<string, number> };
  outcome?: string;
}

export interface LoopAction {
  id: string;
  label: string;
  via?: string;
  logo?: ReactNode;
  count?: number;
}

export interface LoopRule {
  id: string;
  code: string;
  why?: string;
  test: (event: LoopEvent) => boolean;
}

export interface LoopModel {
  id: string;
  name: string;
  subtitle?: string;
  details?: Array<{ label: string; value: string; icon?: ReactNode }>;
}

export interface LoopReview {
  label: string;
  via?: string;
  count?: number;
}

export interface DecisionLoopProps {
  events: LoopEvent[];
  actions: LoopAction[];
  rules: LoopRule[];
  model: LoopModel;
  review?: LoopReview;
  threshold?: number;
  defaultThreshold?: number;
  onThresholdChange?: (t: number) => void;
  autoPlay?: boolean;
  onRoute?: (event: LoopEvent, to: string) => void;
  className?: string;
}

/** Event -> model score -> guard rules -> action or human review loop with adjustable confidence threshold. */
export function DecisionLoop({
  events,
  actions,
  rules,
  model,
  review = { label: "Human review" },
  threshold: controlledThreshold,
  defaultThreshold = 0.85,
  onThresholdChange,
  autoPlay = true,
  onRoute,
  className,
}: DecisionLoopProps) {
  const titleId = useId();
  const [threshold, setThreshold] = useControlled(controlledThreshold, defaultThreshold, onThresholdChange);
  const [playing, setPlaying] = useState(autoPlay);
  const [eventIdx, setEventIdx] = useState(0);
  const [openInfo, setOpenInfo] = useState<string | null>(null);
  const routedRef = useRef<string | null>(null);

  const safeIdx = Math.min(eventIdx, Math.max(0, events.length - 1));
  const current = events[safeIdx];

  useEffect(() => {
    if (!playing || events.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setEventIdx((i) => (i + 1) % events.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [playing, events.length]);

  const evaluation = useMemo(() => {
    if (!current) return null;
    const choiceScore = current.decision.scores[current.decision.choice] ?? 0;
    const passesThreshold = choiceScore >= threshold;
    let failedRule: LoopRule | null = null;
    const ruleStates = rules.map((rule) => {
      if (!passesThreshold || failedRule) {
        return { rule, state: "skipped" as const };
      }
      const ok = rule.test(current);
      if (!ok) failedRule = rule;
      return { rule, state: ok ? ("pass" as const) : ("fail" as const) };
    });
    const destination = !passesThreshold || failedRule ? "review" : current.decision.choice;
    return { choiceScore, passesThreshold, ruleStates, destination };
  }, [current, rules, threshold]);

  useEffect(() => {
    if (!current || !evaluation) return;
    const key = `${current.id}:${evaluation.destination}`;
    if (routedRef.current !== key) {
      routedRef.current = key;
      onRoute?.(current, evaluation.destination);
    }
  }, [current, evaluation, onRoute]);

  const adjustThreshold = (delta: number) => {
    const next = Math.min(0.95, Math.max(0.5, Number((threshold + delta).toFixed(2))));
    setThreshold(next);
  };

  const destLabel = evaluation
    ? evaluation.destination === "review"
      ? review.label
      : actions.find((a) => a.id === evaluation.destination)?.label ?? evaluation.destination
    : "";

  return (
    <section
      className={cx("cf-card cf-dloop", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && openInfo) {
          e.preventDefault();
          setOpenInfo(null);
        }
      }}
    >
      <header className="cf-card-head">
        <h3 id={titleId} className="cf-card-title">Decision loop</h3>
        <div className="cf-int-head">
          <Button size="sm" variant="ghost" onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </Button>
          {!playing && events.length > 1 && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setEventIdx((i) => (i - 1 + events.length) % events.length)}>
                Previous
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEventIdx((i) => (i + 1) % events.length)}>
                Next
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="cf-sr" role="status" aria-live="polite">
        {current && evaluation
          ? `${current.title}: ${current.decision.choice} at ${evaluation.choiceScore.toFixed(2)} -> ${destLabel}`
          : "No events"}
      </div>

      {!current || !evaluation ? (
        <EmptyState title="No events" description="Provide events to observe decisions." />
      ) : (
        <div className="cf-dloop-grid">
          <div className="cf-dloop-col">
            <span className="cf-dloop-kicker">Event</span>
            <strong className="cf-dloop-title">{current.title}</strong>
            {current.source && <span className="cf-time">{current.source}</span>}
            {current.text && <p className="cf-muted">{current.text}</p>}
            {current.fields && current.fields.length > 0 && (
              <dl className="cf-dloop-fields">
                {current.fields.map((f) => (
                  <div key={f.label} className="cf-dloop-field">
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="cf-dloop-col">
            <div className="cf-int-head">
              <button
                type="button"
                className="cf-dloop-info-btn"
                aria-expanded={openInfo === "model"}
                onClick={() => setOpenInfo(openInfo === "model" ? null : "model")}
              >
                <PixelMark seed={model.id} active={playing} />
                <span>
                  <strong>{model.name}</strong>
                  {model.subtitle && <span className="cf-muted"> · {model.subtitle}</span>}
                </span>
              </button>
            </div>
            {openInfo === "model" && model.details && (
              <div className="cf-dloop-popover">
                {model.details.map((d) => (
                  <div key={d.label} className="cf-int-head">
                    {d.icon}
                    <span className="cf-muted">{d.label}:</span>
                    <strong>{d.value}</strong>
                  </div>
                ))}
              </div>
            )}
            <div className="cf-dloop-scores">
              {Object.entries(current.decision.scores).map(([name, val]) => (
                <div key={name} className="cf-dloop-score-row" data-chosen={name === current.decision.choice || undefined}>
                  <span>{name}</span>
                  <span className="cf-bar"><span style={{ width: `${Math.round(val * 100)}%`, background: name === current.decision.choice ? "var(--cf-accent)" : "var(--cf-border-strong)" }} /></span>
                  <span className="cf-time">{val.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="cf-dloop-threshold">
              <span className="cf-muted">Threshold {threshold.toFixed(2)}</span>
              <div className="cf-row-actions">
                <Button size="sm" variant="ghost" aria-label="Lower threshold" onClick={() => adjustThreshold(-0.05)} disabled={threshold <= 0.5}>
                  −
                </Button>
                <Button size="sm" variant="ghost" aria-label="Raise threshold" onClick={() => adjustThreshold(0.05)} disabled={threshold >= 0.95}>
                  +
                </Button>
              </div>
            </div>
          </div>

          <div className="cf-dloop-col">
            <span className="cf-dloop-kicker">Rules</span>
            <ul className="cf-rows">
              <li className="cf-dloop-rule" data-state={evaluation.passesThreshold ? "pass" : "fail"}>
                <code>score &gt;= {threshold.toFixed(2)}</code>
                <Badge tone={evaluation.passesThreshold ? "success" : "danger"}>
                  {evaluation.passesThreshold ? "Holds" : "Fails"}
                </Badge>
              </li>
              {evaluation.ruleStates.map(({ rule, state }) => (
                <li key={rule.id} className="cf-dloop-rule" data-state={state} title={rule.why}>
                  <code>{rule.code}</code>
                  <Badge tone={state === "pass" ? "success" : state === "fail" ? "danger" : "neutral"}>
                    {state === "pass" ? "Holds" : state === "fail" ? "Fails" : "Not checked"}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>

          <div className="cf-dloop-col">
            <span className="cf-dloop-kicker">Actions</span>
            <ul className="cf-rows">
              {actions.map((act) => {
                const hit = evaluation.destination === act.id;
                return (
                  <li key={act.id}>
                    <button
                      type="button"
                      className="cf-dloop-action"
                      data-hit={hit || undefined}
                      aria-expanded={openInfo === act.id}
                      onClick={() => setOpenInfo(openInfo === act.id ? null : act.id)}
                    >
                      <span className="cf-int-head">
                        {act.logo}
                        <strong>{act.label}</strong>
                      </span>
                      <span className="cf-time">{formatShortCount((act.count ?? 0) + (hit ? 1 : 0))}</span>
                    </button>
                    {openInfo === act.id && act.via && (
                      <div className="cf-dloop-popover">Via {act.via}</div>
                    )}
                  </li>
                );
              })}
              <li>
                <div className="cf-dloop-action" data-hit={evaluation.destination === "review" || undefined} data-review="true">
                  <strong>{review.label}</strong>
                  <span className="cf-time">{formatShortCount((review.count ?? 0) + (evaluation.destination === "review" ? 1 : 0))}</span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 8. DecisionPipeline                                                 */
/* ------------------------------------------------------------------ */

export interface PipeStep {
  id: string;
  label: string;
  kind: string;
  ask?: string;
}

export interface PipeResult {
  value: string;
  score?: number;
  wire?: string;
  missing?: boolean;
  ask?: string;
  ms: number;
  cost: number;
}

export interface PipeRun {
  id: string;
  title: string;
  text?: string;
  source?: string;
  results: Record<string, PipeResult>;
  action: { label: string; status: string; via?: string; logo?: ReactNode; person?: boolean };
}

export interface DecisionPipelineProps {
  steps: PipeStep[];
  runs: PipeRun[];
  autoPlay?: boolean;
  className?: string;
}

/** Chain of small typed model calls (extract, check, infer, route) passing typed values between steps. */
export function DecisionPipeline({
  steps,
  runs,
  autoPlay = true,
  className,
}: DecisionPipelineProps) {
  const titleId = useId();
  const [playing, setPlaying] = useState(autoPlay);
  const [runIdx, setRunIdx] = useState(0);
  const [openStep, setOpenStep] = useState<string | null>(null);

  const safeIdx = Math.min(runIdx, Math.max(0, runs.length - 1));
  const current = runs[safeIdx];

  useEffect(() => {
    if (!playing || openStep !== null || runs.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setRunIdx((i) => (i + 1) % runs.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [playing, openStep, runs.length]);

  const totalMs = current
    ? steps.reduce((s, st) => s + (current.results[st.id]?.ms ?? 0), 0)
    : 0;
  const totalCost = current
    ? steps.reduce((s, st) => s + (current.results[st.id]?.cost ?? 0), 0)
    : 0;

  return (
    <section
      className={cx("cf-card cf-dpipe", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && openStep) {
          e.preventDefault();
          setOpenStep(null);
        }
      }}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <h3 id={titleId} className="cf-card-title">Decision pipeline</h3>
          {current && (
            <span className="cf-time">
              {steps.length} calls · {formatShortMs(totalMs)} · {formatTinyUsd(totalCost)}
            </span>
          )}
        </div>
        <div className="cf-int-head">
          <Button size="sm" variant="ghost" onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </Button>
          {!playing && runs.length > 1 && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setRunIdx((i) => (i - 1 + runs.length) % runs.length)}>
                Previous
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRunIdx((i) => (i + 1) % runs.length)}>
                Next
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="cf-sr" role="status" aria-live="polite">
        {current
          ? `${current.title}: ${current.action.label}, ${current.action.status} — ${steps.length} calls in ${formatShortMs(totalMs)} for ${formatTinyUsd(totalCost)}`
          : "No runs"}
      </div>

      {!current ? (
        <EmptyState title="No pipeline runs" description="Provide runs to trace each typed call." />
      ) : (
        <div className="cf-dpipe-body">
          <div className="cf-dpipe-input">
            <strong>{current.title}</strong>
            {current.source && <span className="cf-time">{current.source}</span>}
            {current.text && <p className="cf-muted">{current.text}</p>}
          </div>

          <div className="cf-dpipe-steps">
            {steps.map((st) => {
              const res = current.results[st.id];
              const state = !res ? "waiting" : res.missing ? "skipped" : "done";
              const isOpen = openStep === st.id;
              return (
                <div key={st.id} className="cf-dpipe-step-wrap">
                  <button
                    type="button"
                    className="cf-dpipe-step"
                    data-state={state}
                    aria-expanded={isOpen}
                    onClick={() => setOpenStep(isOpen ? null : st.id)}
                  >
                    <span className="cf-int-head">
                      <Badge tone="neutral">{st.kind}</Badge>
                      <strong>{st.label}</strong>
                    </span>
                    <span className="cf-dpipe-val">
                      {res ? res.value : "Waiting"}
                    </span>
                    <span className="cf-time">
                      {res ? `${formatShortMs(res.ms)} · ${formatTinyUsd(res.cost)}` : state}
                    </span>
                  </button>
                  {res?.wire && <span className="cf-dpipe-wire">{res.wire}</span>}
                  {isOpen && (
                    <div className="cf-dpipe-tray">
                      {st.ask && <div className="cf-muted">Prompt: {res?.ask ?? st.ask}</div>}
                      {res ? (
                        <div>
                          <strong>Output:</strong> {res.value}
                          {res.score !== undefined ? ` (${Math.round(res.score * 100)}%)` : ""}
                        </div>
                      ) : (
                        <div className="cf-muted">No output yet</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="cf-dpipe-step-wrap">
              <button
                type="button"
                className="cf-dpipe-step cf-dpipe-action"
                aria-expanded={openStep === "__action"}
                onClick={() => setOpenStep(openStep === "__action" ? null : "__action")}
              >
                <span className="cf-int-head">
                  {current.action.logo}
                  <strong>{current.action.label}</strong>
                </span>
                <Badge tone={current.action.person ? "warning" : "success"}>{current.action.status}</Badge>
                {current.action.via && <span className="cf-time">{current.action.via}</span>}
              </button>
              {openStep === "__action" && (
                <div className="cf-dpipe-tray">
                  <div>Status: {current.action.status}</div>
                  {current.action.via && <div className="cf-muted">Via: {current.action.via}</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 9. AgentConsensus                                                   */
/* ------------------------------------------------------------------ */

export interface ConsensusAgent {
  id: string;
  name: string;
  color?: string;
}

export interface ConsensusOption {
  id: string;
  label: string;
  detail?: string;
  icon?: ReactNode;
}

export interface ConsensusVote {
  agent: string;
  option?: string;
  reason?: string;
}

export interface AgentConsensusProps {
  agents: ConsensusAgent[];
  options: ConsensusOption[];
  votes: ConsensusVote[];
  quorum?: number;
  round?: number;
  question?: string;
  title?: string;
  className?: string;
}

/** Multi-agent voting board showing agreement, quorum consensus, and dissenting reasons. */
export function AgentConsensus({
  agents,
  options,
  votes,
  quorum = 0.5,
  round,
  question,
  title = "Consensus",
  className,
}: AgentConsensusProps) {
  const titleId = useId();
  const voteByAgent = new Map(votes.map((v) => [v.agent, v]));
  const answeredCount = votes.filter((v) => Boolean(v.option)).length;

  const countsByOption = new Map<string, number>();
  for (const opt of options) countsByOption.set(opt.id, 0);
  for (const v of votes) {
    if (v.option && countsByOption.has(v.option)) {
      countsByOption.set(v.option, (countsByOption.get(v.option) ?? 0) + 1);
    }
  }

  let winningOption: ConsensusOption | undefined;
  let winningCount = 0;
  for (const opt of options) {
    const c = countsByOption.get(opt.id) ?? 0;
    if (c > winningCount) {
      winningCount = c;
      winningOption = opt;
    }
  }
  const hasConsensus = Boolean(winningOption && agents.length > 0 && winningCount / agents.length > quorum);

  const statusText = hasConsensus && winningOption
    ? `${winningCount} of ${agents.length} agree · Consensus: ${winningOption.label}`
    : answeredCount < agents.length
      ? `${round !== undefined ? `Round ${round} · ` : ""}${answeredCount} of ${agents.length} answered`
      : "No consensus";

  return (
    <section className={cx("cf-card cf-consensus", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <h3 id={titleId} className="cf-card-title">{title}</h3>
          {question && <span className="cf-muted">{question}</span>}
        </div>
        <div className="cf-int-head" role="status" aria-live="polite">
          <Badge tone={hasConsensus ? "success" : "neutral"}>{statusText}</Badge>
        </div>
      </header>

      <div className="cf-consensus-grid">
        <ul className="cf-consensus-agents" aria-label="Voting agents">
          {agents.map((ag, idx) => {
            const v = voteByAgent.get(ag.id);
            const picked = v?.option ? options.find((o) => o.id === v.option) : undefined;
            const color = routingColor(idx, ag.color);
            const dissents = Boolean(hasConsensus && winningOption && v?.option && v.option !== winningOption.id);
            return (
              <li
                key={ag.id}
                className="cf-consensus-agent"
                data-dissent={dissents || undefined}
                style={{ "--cf-agent-color": color } as CSSProperties}
              >
                <span className="cf-int-head">
                  <PixelMark seed={ag.id} color={color} active={!v?.option} />
                  <strong>{ag.name}</strong>
                </span>
                <span className="cf-muted">
                  {picked ? picked.label : "Thinking…"}
                </span>
                {dissents && v?.reason && <span className="cf-consensus-dissent">{v.reason}</span>}
              </li>
            );
          })}
        </ul>

        <ul className="cf-consensus-options" aria-label="Answer options">
          {options.map((opt) => {
            const count = countsByOption.get(opt.id) ?? 0;
            const pct = agents.length > 0 ? Math.round((count / agents.length) * 100) : 0;
            const isWinner = hasConsensus && winningOption?.id === opt.id;
            return (
              <li
                key={opt.id}
                className="cf-consensus-option"
                data-winner={isWinner || undefined}
                data-dimmed={hasConsensus && !isWinner ? true : undefined}
              >
                <div className="cf-int-head">
                  {opt.icon}
                  <strong>{opt.label}</strong>
                  {isWinner && <Badge tone="success">Consensus</Badge>}
                  <span className="cf-time" style={{ marginLeft: "auto" }}>{count} votes</span>
                </div>
                {opt.detail && <span className="cf-muted">{opt.detail}</span>}
                <span className="cf-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%`, background: isWinner ? "var(--cf-success)" : "var(--cf-accent)" }} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 10. BeliefTrail                                                     */
/* ------------------------------------------------------------------ */

export interface BeliefSource {
  id: string;
  title: string;
  domain?: string;
  icon?: ReactNode;
  href?: string;
  belief?: number;
  note?: string;
}

export interface BeliefTrailProps {
  sources: BeliefSource[];
  expected?: number;
  prior?: number;
  labels?: { no: string; yes: string };
  agent?: { id: string; name: string; color?: string };
  question?: string;
  title?: string;
  className?: string;
}

/** Source-by-source belief shift trail showing prior, per-source delta, and final verdict. */
export function BeliefTrail({
  sources,
  expected,
  prior = 50,
  labels = { no: "No", yes: "Yes" },
  agent = { id: "researcher", name: "Researcher" },
  question,
  title = "Belief trail",
  className,
}: BeliefTrailProps) {
  const titleId = useId();
  const totalRows = Math.max(sources.length, expected ?? sources.length);
  const completed = sources.filter((s) => s.belief !== undefined);
  const latestBelief = completed.at(-1)?.belief ?? prior;
  const isReading = sources.some((s) => s.belief === undefined) || (expected !== undefined && completed.length < expected);
  const verdictIsYes = latestBelief >= 50;
  const verdictPct = verdictIsYes ? latestBelief : 100 - latestBelief;

  const statusText = isReading
    ? `Reading ${completed.length}/${totalRows}`
    : `${verdictIsYes ? labels.yes : labels.no} · ${Math.round(verdictPct)}%`;

  let runningPrev = prior;

  return (
    <section className={cx("cf-card cf-belief", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <PixelMark seed={agent.id} color={agent.color} active={isReading} />
          <span className="cf-sr">{agent.name}</span>
          <div>
            <h3 id={titleId} className="cf-card-title">{title}</h3>
            {question && <span className="cf-muted">{question}</span>}
          </div>
        </div>
        <div className="cf-int-head" role="status" aria-live="polite">
          <Badge tone={isReading ? "accent" : verdictIsYes ? "success" : "danger"}>{statusText}</Badge>
        </div>
      </header>

      <div className="cf-belief-scale" aria-hidden="true">
        <span>{labels.no}</span>
        <span>50%</span>
        <span>{labels.yes}</span>
      </div>

      <ol className="cf-belief-list">
        {Array.from({ length: totalRows }).map((_, idx) => {
          const src = sources[idx];
          if (!src) {
            return (
              <li key={`pending-${idx}`} className="cf-belief-row" data-pending="true">
                <span className="cf-muted">Waiting for source {idx + 1}…</span>
              </li>
            );
          }
          const hasBelief = src.belief !== undefined;
          const delta = hasBelief ? Math.round((src.belief ?? 0) - runningPrev) : null;
          if (hasBelief) runningPrev = src.belief!;
          const deltaStr = delta === null ? "Reading" : delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "0";
          const tip = [src.domain, src.note].filter(Boolean).join(" · ");
          const titleNode = src.href ? (
            <a href={src.href} className="cf-belief-link">{src.title}</a>
          ) : (
            <span>{src.title}</span>
          );

          return (
            <li key={src.id} className="cf-belief-row" data-reading={!hasBelief || undefined} title={tip || undefined}>
              <div className="cf-belief-src">
                {src.icon}
                {titleNode}
                {src.note && <span className="cf-sr"> — {src.note}</span>}
              </div>
              <div className="cf-belief-track" aria-hidden="true">
                <span className="cf-belief-mid" />
                {hasBelief && (
                  <span
                    className="cf-belief-dot"
                    style={{ left: `${Math.min(100, Math.max(0, src.belief!))}%` }}
                  />
                )}
              </div>
              <div className="cf-belief-val">
                <span>{hasBelief ? `${Math.round(src.belief!)}%` : "…"}</span>
                <span className="cf-time">{deltaStr}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <footer className="cf-belief-verdict">
        <span className="cf-muted">Verdict</span>
        <Badge tone={isReading ? "neutral" : verdictIsYes ? "success" : "danger"}>
          {isReading ? "Pending" : `${verdictIsYes ? labels.yes : labels.no} · ${Math.round(verdictPct)}%`}
        </Badge>
      </footer>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 11. RerankList                                                      */
/* ------------------------------------------------------------------ */

export interface RerankChunk {
  id: string;
  title: string;
  snippet?: string;
  source?: string;
  similarity: number;
  relevance: number;
}

export interface RerankQuery {
  id: string;
  query: string;
  chunks: RerankChunk[];
  topK?: number;
}

export interface RerankModel {
  id: string;
  name: string;
  subtitle?: string;
}

export interface RerankListProps {
  queries: RerankQuery[];
  model?: RerankModel;
  topK?: number;
  autoPlay?: boolean;
  className?: string;
}

/** Vector search chunks reranked by relevance with a top-K prompt cutoff line and rank-delta indicators. */
export function RerankList({
  queries,
  model = { id: "reranker", name: "Reranker", subtitle: "Reranker" },
  topK: defaultTopK = 3,
  autoPlay = true,
  className,
}: RerankListProps) {
  const titleId = useId();
  const [queryIdx, setQueryIdx] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [phase, setPhase] = useState<"initial" | "reranked">(autoPlay ? "initial" : "reranked");
  const [activeChunkIdx, setActiveChunkIdx] = useState(0);
  const [pausedHover, setPausedHover] = useState(false);

  const safeQ = Math.min(queryIdx, Math.max(0, queries.length - 1));
  const current = queries[safeQ];

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!playing || reduced) {
      setPhase("reranked");
      return;
    }
    setPhase("initial");
    const t1 = window.setTimeout(() => {
      if (!pausedHover) setPhase("reranked");
    }, 650);
    const t2 = queries.length > 1
      ? window.setTimeout(() => {
          if (!pausedHover) setQueryIdx((i) => (i + 1) % queries.length);
        }, 4200)
      : undefined;
    return () => {
      window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
    };
  }, [safeQ, playing, pausedHover, queries.length]);

  const ordered = useMemo(() => {
    if (!current) return [];
    const bySim = [...current.chunks].sort((a, b) => b.similarity - a.similarity);
    const simRank = new Map(bySim.map((c, idx) => [c.id, idx]));
    if (phase === "initial") {
      return bySim.map((c, idx) => ({ chunk: c, rank: idx + 1, delta: 0 }));
    }
    const byRel = [...current.chunks].sort((a, b) => b.relevance - a.relevance);
    return byRel.map((c, idx) => {
      const prevIdx = simRank.get(c.id) ?? idx;
      return { chunk: c, rank: idx + 1, delta: prevIdx - idx };
    });
  }, [current, phase]);

  const k = current?.topK ?? defaultTopK;
  const keptTitles = ordered.slice(0, k).map((o) => o.chunk.title).join(", ");

  const onListKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    if (!ordered.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveChunkIdx((i) => Math.min(ordered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveChunkIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveChunkIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveChunkIdx(ordered.length - 1);
    }
  };

  return (
    <section
      className={cx("cf-card cf-rerank", className)}
      aria-labelledby={titleId}
      onMouseEnter={() => setPausedHover(true)}
      onMouseLeave={() => setPausedHover(false)}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <PixelMark seed={model.id} active={playing && phase === "initial"} />
          <div>
            <h3 id={titleId} className="cf-card-title">{model.name}</h3>
            <span className="cf-muted">{model.subtitle ?? "Reranker"}</span>
          </div>
        </div>
        <div className="cf-int-head">
          <Button size="sm" variant="ghost" onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </Button>
          {!playing && queries.length > 1 && (
            <>
              <Button size="sm" variant="ghost" aria-label="Previous query" onClick={() => setQueryIdx((i) => (i - 1 + queries.length) % queries.length)}>
                Prev
              </Button>
              <Button size="sm" variant="ghost" aria-label="Next query" onClick={() => setQueryIdx((i) => (i + 1) % queries.length)}>
                Next
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="cf-sr" role="status" aria-live="polite">
        {current && phase === "reranked"
          ? `Top ${k} chunks sent to prompt: ${keptTitles || "none"}`
          : current
            ? `Reranking ${current.chunks.length} chunks`
            : "No queries"}
      </div>

      {!current ? (
        <EmptyState title="No queries" description="Provide queries and retrieved chunks." />
      ) : (
        <>
          <div className="cf-rerank-query">{current.query}</div>
          <ol
            className="cf-rerank-list"
            tabIndex={0}
            aria-label="Reranked chunks"
            onKeyDown={onListKeyDown}
          >
            {ordered.map(({ chunk, rank, delta }, idx) => {
              const inPrompt = rank <= k;
              const score = phase === "initial" ? chunk.similarity : chunk.relevance;
              const showCutoff = k > 0 && k < ordered.length && rank === k;
              return (
                <li
                  key={chunk.id}
                  className="cf-rerank-row"
                  data-kept={inPrompt || undefined}
                  data-dropped={!inPrompt || undefined}
                  data-focused={idx === activeChunkIdx || undefined}
                  data-cutoff={showCutoff || undefined}
                  title={chunk.snippet ?? chunk.title}
                  onClick={() => setActiveChunkIdx(idx)}
                >
                  <span className="cf-rerank-rank">#{rank}</span>
                  <div className="cf-rerank-text">
                    <strong>{chunk.title}</strong>
                    {chunk.source && <span className="cf-muted"> · {chunk.source}</span>}
                    {chunk.snippet && <div className="cf-rerank-snippet cf-muted">{chunk.snippet}</div>}
                  </div>
                  <div className="cf-rerank-metrics">
                    {phase === "reranked" && delta !== 0 && (
                      <span className="cf-rerank-delta" data-dir={delta > 0 ? "up" : "down"}>
                        {delta > 0 ? `↑${delta}` : `↓${Math.abs(delta)}`}
                      </span>
                    )}
                    <span className="cf-bar cf-rerank-bar" aria-hidden="true">
                      <span
                        style={{
                          width: `${Math.round(score * 100)}%`,
                          background: phase === "initial" ? "var(--cf-border-strong)" : "var(--cf-rkl-rel-bg, var(--cf-accent))",
                        }}
                      />
                    </span>
                    <span className="cf-time">{score.toFixed(2)}</span>
                    <span className="cf-sr">{inPrompt ? "Included in prompt" : "Below cutoff"}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

