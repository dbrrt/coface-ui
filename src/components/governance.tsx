"use client";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import type { Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { NumberInput } from "./controls-extra.js";
import { TextField } from "./fields.js";
import { Badge } from "./status.js";

export interface QueueApprovalItem {
  id: string;
  title: string;
  agent: string;
  summary: ReactNode;
  risk?: "low" | "medium" | "high";
}

export interface ApprovalQueueProps {
  title?: string;
  items: QueueApprovalItem[];
  onDecide?: (item: QueueApprovalItem, decision: "approved" | "rejected" | "skipped") => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Sequential gate of pending approvals or quick decisions resolved one at a time. */
export function ApprovalQueue({ title = "Pending approvals", items, onDecide, headingLevel = 3, className }: ApprovalQueueProps) {
  const [resolved, setResolved] = useState<Record<string, "approved" | "rejected" | "skipped">>({});
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const remaining = items.filter((item) => !resolved[item.id]);
  const current = remaining[0];
  const doneCount = items.length - remaining.length;

  const act = (decision: "approved" | "rejected" | "skipped") => {
    if (!current) return;
    setResolved({ ...resolved, [current.id]: decision });
    onDecide?.(current, decision);
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time" role="status">{doneCount} of {items.length} done</span>
      </header>
      <div className="cf-card-body cf-decision">
        {current ? (
          <>
            <div className="cf-int-head">
              <strong>{current.title}</strong>
              {current.risk && <Badge tone={current.risk === "high" ? "danger" : current.risk === "medium" ? "warning" : "neutral"}>{current.risk} risk</Badge>}
            </div>
            <p className="cf-muted">Requested by {current.agent}</p>
            <p style={{ margin: 0 }}>{current.summary}</p>
            <footer className="cf-approval-foot">
              <Button size="sm" variant="ghost" onClick={() => act("skipped")}>Skip</Button>
              <Button size="sm" variant="danger" onClick={() => act("rejected")}>Reject</Button>
              <Button size="sm" variant="primary" onClick={() => act("approved")}>Approve</Button>
            </footer>
          </>
        ) : (
          <p className="cf-muted">All items reviewed.</p>
        )}
      </div>
    </section>
  );
}

export interface ReviewItem {
  id: string;
  title: string;
  agent: string;
  risk: "high" | "medium" | "low";
  detail: ReactNode;
  status?: "pending" | "approved" | "rejected";
}

export interface ReviewCenterProps {
  title?: string;
  items: ReviewItem[];
  onDecide?: (id: string, decision: "approved" | "rejected") => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const riskOrder = { high: 0, medium: 1, low: 2 };

/** Risk-ranked review workspace supporting J/K/A/R keyboard triage. */
export function ReviewCenter({ title = "Review center", items, onDecide, headingLevel = 3, className }: ReviewCenterProps) {
  const sorted = [...items].sort((a, b) => riskOrder[a.risk] - riskOrder[b.risk]);
  const [selectedId, setSelectedId] = useState(sorted[0]?.id ?? "");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = sorted.find((i) => i.id === selectedId) ?? sorted[0];

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    const idx = sorted.findIndex((i) => i.id === active?.id);
    if (event.key === "j" || event.key === "ArrowDown") {
      event.preventDefault();
      if (sorted[idx + 1]) setSelectedId(sorted[idx + 1]!.id);
    } else if (event.key === "k" || event.key === "ArrowUp") {
      event.preventDefault();
      if (sorted[idx - 1]) setSelectedId(sorted[idx - 1]!.id);
    } else if (event.key === "a" && active && onDecide) {
      onDecide(active.id, "approved");
    } else if (event.key === "r" && active && onDecide) {
      onDecide(active.id, "rejected");
    }
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">J / K to move · A approve · R reject</span>
      </header>
      <div className="cf-card-body cf-prompt-lib">
        <div className="cf-prompt-tabs" role="listbox" aria-label="Items by risk">
          {sorted.map((item) => (
            <button key={item.id} type="button" role="option" aria-selected={item.id === active?.id} onClick={() => setSelectedId(item.id)}>
              <span>{item.title}</span>
              <span className="cf-muted">{item.risk} risk · {item.status ?? "pending"}</span>
            </button>
          ))}
        </div>
        {active && (
          <div className="cf-decision">
            <div className="cf-int-head">
              <strong>{active.title}</strong>
              <Badge tone={active.risk === "high" ? "danger" : active.risk === "medium" ? "warning" : "neutral"}>{active.risk}</Badge>
            </div>
            <p className="cf-muted">{active.agent}</p>
            <p style={{ margin: 0 }}>{active.detail}</p>
            {onDecide && (
              <footer className="cf-approval-foot">
                <Button size="sm" variant="danger" onClick={() => onDecide(active.id, "rejected")}>Reject</Button>
                <Button size="sm" variant="primary" onClick={() => onDecide(active.id, "approved")}>Approve</Button>
              </footer>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export interface ExtractedField {
  id: string;
  label: string;
  value: string;
  confidence: number;
  evidence: string;
  verified?: boolean;
}

export interface ExtractionReviewProps {
  title?: string;
  sourceName: string;
  fields: ExtractedField[];
  onVerify?: (id: string, nextValue: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Side-by-side verification of extracted fields against quoted source evidence. */
export function ExtractionReview({ title = "Extracted fields", sourceName, fields, onVerify, headingLevel = 3, className }: ExtractionReviewProps) {
  const [selectedId, setSelectedId] = useState(fields[0]?.id ?? "");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = fields.find((f) => f.id === selectedId) ?? fields[0];

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{sourceName}</span>
      </header>
      <div className="cf-card-body cf-prompt-lib">
        <ul className="cf-diff-list">
          {fields.map((field) => {
            const val = drafts[field.id] ?? field.value;
            return (
              <li key={field.id} data-selected={field.id === active?.id || undefined} onClick={() => setSelectedId(field.id)}>
                <div className="cf-fold-text" style={{ flex: 1 }}>
                  <TextField label={field.label} value={val} onChange={(next) => setDrafts({ ...drafts, [field.id]: next })} />
                  <span className="cf-time">{Math.round(field.confidence * 100)}% confidence</span>
                </div>
                {onVerify && (
                  <Button size="sm" variant={field.verified ? "ghost" : "secondary"} onClick={() => onVerify(field.id, val)}>
                    {field.verified ? "Verified" : "Verify"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {active && (
          <aside className="cf-evidence-box" aria-label="Source evidence">
            <span className="cf-muted">Evidence for {active.label}</span>
            <blockquote>{active.evidence}</blockquote>
          </aside>
        )}
      </div>
    </section>
  );
}

export interface ConfidenceGateProps {
  title?: string;
  threshold: number;
  onThresholdChange: (next: number) => void;
  scores: number[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Adjustable confidence cutoff showing how many items pass automatically versus needing review. */
export function ConfidenceGate({ title = "Confidence gate", threshold, onThresholdChange, scores, headingLevel = 3, className }: ConfidenceGateProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const pct = Math.round(threshold * 100);
  const autoCount = scores.filter((s) => s >= threshold).length;
  const reviewCount = scores.length - autoCount;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Badge tone="accent">{pct}% cutoff</Badge>
      </header>
      <div className="cf-card-body cf-decision">
        <label className="cf-color-slider">
          <span className="cf-muted">Minimum confidence to run without asking</span>
          <input
            type="range"
            min={50}
            max={99}
            value={pct}
            aria-label="Confidence threshold percentage"
            onChange={(e) => onThresholdChange(Number(e.target.value) / 100)}
          />
        </label>
        <div className="cf-gate-split">
          <div><Badge tone="success">Auto-run</Badge> <strong>{autoCount}</strong></div>
          <div><Badge tone="warning">Ask first</Badge> <strong>{reviewCount}</strong></div>
        </div>
      </div>
    </section>
  );
}

export interface ConflictEntry {
  resource: string;
  agents: string[];
  resolvedBy?: string;
}

export interface ConflictRadarProps {
  title?: string;
  conflicts: ConflictEntry[];
  onResolve?: (resource: string, winnerAgent: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Resource-by-agent overlap matrix highlighting contested files and letting a winner be chosen. */
export function ConflictRadar({ title = "Conflict radar", conflicts, onResolve, headingLevel = 3, className }: ConflictRadarProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const allAgents = Array.from(new Set(conflicts.flatMap((c) => c.agents)));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{conflicts.filter((c) => !c.resolvedBy).length} unresolved</span>
      </header>
      <div className="cf-table-scroll" tabIndex={0}>
        <table className="cf-table">
          <thead>
            <tr>
              <th scope="col">File</th>
              {allAgents.map((a) => <th key={a} scope="col">{a}</th>)}
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {conflicts.map((c) => (
              <tr key={c.resource}>
                <th scope="row" className="cf-mono">{c.resource}</th>
                {allAgents.map((agent) => {
                  const touching = c.agents.includes(agent);
                  return (
                    <td key={agent}>
                      {touching ? (
                        onResolve && !c.resolvedBy ? (
                          <Button size="sm" variant="secondary" onClick={() => onResolve(c.resource, agent)}>Keep {agent}</Button>
                        ) : (
                          <Badge tone={c.resolvedBy === agent ? "success" : c.agents.length > 1 ? "warning" : "neutral"}>
                            {c.resolvedBy === agent ? "Winner" : "Touched"}
                          </Badge>
                        )
                      ) : <span className="cf-muted">—</span>}
                    </td>
                  );
                })}
                <td>{c.resolvedBy ? <Badge tone="success">Kept {c.resolvedBy}</Badge> : <Badge tone={c.agents.length > 1 ? "danger" : "neutral"}>{c.agents.length > 1 ? "Conflict" : "Clear"}</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export interface BillingPhase {
  id: string;
  label: string;
  percent: number;
  due: string;
}

export interface BillingScheduleProps {
  title?: string;
  totalAmount: number;
  currency?: string;
  phases: BillingPhase[];
  onChange?: (phases: BillingPhase[]) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Editable milestone billing schedule with live share and currency totals. */
export function BillingSchedule({ title = "Billing schedule", totalAmount, currency = "€", phases, onChange, headingLevel = 3, className }: BillingScheduleProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const sum = phases.reduce((acc, p) => acc + p.percent, 0);
  const tone: Tone = sum === 100 ? "success" : "warning";

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Badge tone={tone}>{sum}% allocated</Badge>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {phases.map((phase) => (
          <li key={phase.id} className="cf-billing-row">
            <span className="cf-fold-text">
              <strong>{phase.label}</strong>
              <span className="cf-muted">{phase.due}</span>
            </span>
            {onChange ? (
              <div className="cf-billing-pct">
                <NumberInput
                  label={`${phase.label} percentage`}
                  hideLabel
                  min={0}
                  max={100}
                  value={phase.percent}
                  onChange={(next) => onChange(phases.map((p) => (p.id === phase.id ? { ...p, percent: next ?? 0 } : p)))}
                />
              </div>
            ) : <span className="cf-time">{phase.percent}%</span>}
            <span className="cf-time">{currency}{((totalAmount * phase.percent) / 100).toLocaleString()}</span>
          </li>
        ))}
      </ul>
      {sum !== 100 && <p className="cf-card-foot cf-error-text" role="alert">Phases must total 100% (currently {sum}%).</p>}
    </section>
  );
}
