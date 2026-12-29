"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import type { Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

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
}

export interface DecisionMatrixProps {
  title?: string;
  rules: DecisionRuleRow[];
  filterMatchedOnly?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Policy / DMN decision table showing evaluated rules, outcomes, and confidence. */
export function DecisionMatrix({ title = "Decision rules", rules, filterMatchedOnly = false, headingLevel = 3, className }: DecisionMatrixProps) {
  const [onlyMatched, setOnlyMatched] = useState(filterMatchedOnly);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const visible = onlyMatched ? rules.filter((r) => r.matched) : rules;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Button size="sm" variant="ghost" aria-pressed={onlyMatched} onClick={() => setOnlyMatched(!onlyMatched)}>Matched only</Button>
      </header>
      <div className="cf-table-scroll" tabIndex={0}>
        <table className="cf-table">
          <thead><tr><th scope="col">Condition</th><th scope="col">Outcome</th><th scope="col" data-align="end">Confidence</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id} data-selected={r.matched || undefined}>
                <td>{r.condition}</td>
                <td>{r.outcome}</td>
                <td data-align="end">{r.confidence !== undefined ? `${Math.round(r.confidence * 100)}%` : "—"}</td>
                <td><Badge tone={r.matched ? "success" : "neutral"}>{r.matched ? "Hit" : "Miss"}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
