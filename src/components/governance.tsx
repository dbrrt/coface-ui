"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { NumberInput } from "./controls-extra.js";
import { Select, TextField } from "./fields.js";
import { SegmentedControl } from "./navigation.js";
import { DatePicker } from "./pickers-extra.js";
import { Avatar, Badge, EmptyState } from "./status.js";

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
  compact?: boolean;
  filterRisk?: "low" | "medium" | "high" | "all";
  undoMs?: number;
  onDecide?: (item: QueueApprovalItem, decision: "approved" | "rejected" | "skipped") => void;
  onApproveAll?: (items: QueueApprovalItem[]) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Sequential gate of pending approvals or quick decisions resolved one at a time. */
export function ApprovalQueue({
  title = "Pending approvals", items, compact = false, filterRisk = "all", undoMs = 0,
  onDecide, onApproveAll, headingLevel = 3, className,
}: ApprovalQueueProps) {
  const [resolved, setResolved] = useState<Record<string, "approved" | "rejected" | "skipped">>({});
  const [lastDecision, setLastDecision] = useState<{ item: QueueApprovalItem; decision: "approved" | "rejected" | "skipped" } | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const scoped = filterRisk === "all" ? items : items.filter((item) => (item.risk ?? "low") === filterRisk);
  const remaining = scoped.filter((item) => !resolved[item.id]);
  const current = remaining[0];
  const doneCount = scoped.length - remaining.length;

  useEffect(() => {
    if (!lastDecision || !undoMs) return;
    const t = setTimeout(() => setLastDecision(null), undoMs);
    return () => clearTimeout(t);
  }, [lastDecision, undoMs]);

  const act = (decision: "approved" | "rejected" | "skipped") => {
    if (!current) return;
    setResolved({ ...resolved, [current.id]: decision });
    if (undoMs > 0) setLastDecision({ item: current, decision });
    onDecide?.(current, decision);
  };

  const undo = () => {
    if (!lastDecision) return;
    const next = { ...resolved };
    delete next[lastDecision.item.id];
    setResolved(next);
    setLastDecision(null);
  };

  const approveAll = () => {
    const next = { ...resolved };
    for (const item of remaining) next[item.id] = "approved";
    setResolved(next);
    onApproveAll?.(remaining);
  };

  return (
    <section className={cx("cf-card", className)} data-compact={compact || undefined} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          <span className="cf-time" role="status">{doneCount} of {scoped.length} done</span>
          {onApproveAll && remaining.length > 1 && (
            <Button size="sm" variant="secondary" onClick={approveAll}>Approve all ({remaining.length})</Button>
          )}
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        {lastDecision && (
          <div className="cf-int-head" role="status">
            <span className="cf-muted">Marked {lastDecision.item.title} as {lastDecision.decision}</span>
            <Button size="sm" variant="ghost" onClick={undo}>Undo</Button>
          </div>
        )}
        {current ? (
          <>
            <div className="cf-int-head">
              <strong>{current.title}</strong>
              {current.risk && <Badge tone={current.risk === "high" ? "danger" : current.risk === "medium" ? "warning" : "neutral"}>{current.risk} risk</Badge>}
            </div>
            <p className="cf-muted">Requested by {current.agent}</p>
            {!compact && <p style={{ margin: 0 }}>{current.summary}</p>}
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
  tabs?: ("all" | "pending" | "approved" | "rejected" | "high" | "medium" | "low")[];
  filter?: string;
  defaultFilter?: string;
  onFilterChange?: (filter: string) => void;
  bulkActions?: boolean;
  onDecide?: (id: string, decision: "approved" | "rejected") => void;
  onBatchDecide?: (ids: string[], decision: "approved" | "rejected") => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const riskOrder = { high: 0, medium: 1, low: 2 };

/** Risk-ranked review workspace supporting J/K/A/R keyboard triage, status tabs and batch actions. */
export function ReviewCenter({
  title = "Review center", items, tabs, filter: filterProp, defaultFilter = "all", onFilterChange,
  bulkActions = false, onDecide, onBatchDecide, headingLevel = 3, className,
}: ReviewCenterProps) {
  const [activeTab, setActiveTab] = useControlled(filterProp, defaultFilter, onFilterChange);
  const filtered = items.filter((item) => {
    if (activeTab === "all") return true;
    if (activeTab === "high" || activeTab === "medium" || activeTab === "low") return item.risk === activeTab;
    return (item.status ?? "pending") === activeTab;
  });
  const sorted = [...filtered].sort((a, b) => riskOrder[a.risk] - riskOrder[b.risk]);
  const [selectedId, setSelectedId] = useState(sorted[0]?.id ?? "");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = sorted.find((i) => i.id === selectedId) ?? sorted[0];
  const showBulk = bulkActions || Boolean(onBatchDecide);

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

  const batchAct = (decision: "approved" | "rejected") => {
    const targets = checkedIds.length > 0 ? checkedIds : sorted.map((i) => i.id);
    onBatchDecide?.(targets, decision);
    setCheckedIds([]);
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">J / K to move · A approve · R reject</span>
        </div>
        <div className="cf-fold-actions">
          {tabs && tabs.length > 0 && (
            <SegmentedControl
              aria-label="Filter reviews"
              value={activeTab}
              onChange={setActiveTab}
              options={tabs.map((t) => ({ value: t, label: t[0]!.toUpperCase() + t.slice(1) }))}
            />
          )}
          {showBulk && sorted.length > 0 && (
            <>
              <Button size="sm" variant="ghost" onClick={() => batchAct("rejected")}>
                Reject {checkedIds.length > 0 ? `(${checkedIds.length})` : "all"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => batchAct("approved")}>
                Approve {checkedIds.length > 0 ? `(${checkedIds.length})` : "all"}
              </Button>
            </>
          )}
        </div>
      </header>
      <div className="cf-card-body cf-prompt-lib">
        <div className="cf-prompt-tabs" role="listbox" aria-label="Items by risk">
          {sorted.map((item) => (
            <button key={item.id} type="button" role="option" aria-selected={item.id === active?.id} onClick={() => setSelectedId(item.id)}>
              <span className="cf-int-head">
                {showBulk && (
                  <input
                    type="checkbox"
                    aria-label={`Select ${item.title}`}
                    checked={checkedIds.includes(item.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      setCheckedIds(e.target.checked ? [...checkedIds, item.id] : checkedIds.filter((id) => id !== item.id))
                    }
                  />
                )}
                <span>{item.title}</span>
              </span>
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
  confidenceThreshold?: number;
  filterLowConfidence?: boolean;
  onVerify?: (id: string, nextValue: string) => void;
  onAcceptAll?: (fields: ExtractedField[]) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Side-by-side verification of extracted fields against quoted source evidence. */
export function ExtractionReview({
  title = "Extracted fields", sourceName, fields, confidenceThreshold = 0.8,
  filterLowConfidence = false, onVerify, onAcceptAll, headingLevel = 3, className,
}: ExtractionReviewProps) {
  const [onlyLow, setOnlyLow] = useState(filterLowConfidence);
  const visibleFields = onlyLow ? fields.filter((f) => f.confidence < confidenceThreshold) : fields;
  const [selectedId, setSelectedId] = useState(visibleFields[0]?.id ?? "");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = visibleFields.find((f) => f.id === selectedId) ?? visibleFields[0];

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">{sourceName}</span>
        </div>
        <div className="cf-fold-actions">
          <Button size="sm" variant="ghost" aria-pressed={onlyLow} onClick={() => setOnlyLow(!onlyLow)}>
            Low confidence
          </Button>
          {onAcceptAll && (
            <Button size="sm" variant="primary" onClick={() => onAcceptAll(visibleFields.map((f) => ({ ...f, value: drafts[f.id] ?? f.value, verified: true })))}>
              Accept all
            </Button>
          )}
        </div>
      </header>
      <div className="cf-card-body cf-prompt-lib">
        <ul className="cf-diff-list">
          {visibleFields.map((field) => {
            const val = drafts[field.id] ?? field.value;
            const isLow = field.confidence < confidenceThreshold;
            return (
              <li key={field.id} data-selected={field.id === active?.id || undefined} onClick={() => setSelectedId(field.id)}>
                <div className="cf-fold-text" style={{ flex: 1 }}>
                  <TextField label={field.label} value={val} onChange={(next) => setDrafts({ ...drafts, [field.id]: next })} />
                  <span className="cf-int-head">
                    <span className="cf-time">{Math.round(field.confidence * 100)}% confidence</span>
                    {isLow && <Badge tone="warning">Needs check</Badge>}
                  </span>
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
  threshold?: number;
  /** Alias for `threshold`. */
  autoPassAbove?: number;
  defaultThreshold?: number;
  onThresholdChange?: (next: number) => void;
  scores: number[];
  reasoning?: ReactNode;
  onOverride?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Adjustable confidence cutoff showing how many items pass automatically versus needing review. */
export function ConfidenceGate({
  title = "Confidence gate", threshold: thresholdProp, autoPassAbove, defaultThreshold = 0.85,
  onThresholdChange, scores, reasoning, onOverride, headingLevel = 3, className,
}: ConfidenceGateProps) {
  const [threshold, setThreshold] = useControlled(thresholdProp ?? autoPassAbove, defaultThreshold, onThresholdChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const pct = Math.round(threshold * 100);
  const autoCount = scores.filter((s) => s >= threshold).length;
  const reviewCount = scores.length - autoCount;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          <Badge tone="accent">{pct}% cutoff</Badge>
          {onOverride && <Button size="sm" variant="secondary" onClick={onOverride}>Override gate</Button>}
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        {reasoning && <p className="cf-muted" style={{ margin: 0 }}>{reasoning}</p>}
        <label className="cf-color-slider">
          <span className="cf-muted">Minimum confidence to run without asking</span>
          <input
            type="range"
            min={50}
            max={99}
            value={pct}
            aria-label="Confidence threshold percentage"
            onChange={(e) => setThreshold(Number(e.target.value) / 100)}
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
  severity?: "low" | "medium" | "high";
}

export interface ConflictRadarProps {
  title?: string;
  conflicts: ConflictEntry[];
  severity?: "low" | "medium" | "high";
  strategyOptions?: { id: string; label: string }[];
  onResolve?: (resource: string, winnerAgent: string) => void;
  onAutoResolve?: (strategyId: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Resource-by-agent overlap matrix highlighting contested files and letting a winner be chosen. */
export function ConflictRadar({
  title = "Conflict radar", conflicts, severity, strategyOptions = [],
  onResolve, onAutoResolve, headingLevel = 3, className,
}: ConflictRadarProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [strategy, setStrategy] = useState(strategyOptions[0]?.id ?? "latest");
  const allAgents = Array.from(new Set(conflicts.flatMap((c) => c.agents)));
  const unresolvedCount = conflicts.filter((c) => !c.resolvedBy).length;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {severity && <Badge tone={severity === "high" ? "danger" : severity === "medium" ? "warning" : "neutral"}>{severity} severity</Badge>}
        </div>
        <div className="cf-fold-actions">
          <span className="cf-time">{unresolvedCount} unresolved</span>
          {strategyOptions.length > 0 && (
            <select
              className="cf-table-edit"
              aria-label="Resolution strategy"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
            >
              {strategyOptions.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
            </select>
          )}
          {onAutoResolve && unresolvedCount > 0 && (
            <Button size="sm" variant="primary" onClick={() => onAutoResolve(strategy)}>Auto-resolve</Button>
          )}
        </div>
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
                <th scope="row" className="cf-mono">
                  {c.resource}
                  {c.severity && <Badge tone={c.severity === "high" ? "danger" : c.severity === "medium" ? "warning" : "neutral"} className="cf-ml-1">{c.severity}</Badge>}
                </th>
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

export type BillingRepeat = "once" | "monthly" | "quarterly" | "yearly";
export type BillingTiming = "upfront" | "in-arrears";

export interface CatalogItem {
  name: string;
  repeat: BillingRepeat;
  price: number;
}

export interface ScheduleLine {
  id: string;
  kind?: "product" | "discount" | "minimum";
  name: string;
  repeat?: BillingRepeat;
  billed?: BillingTiming;
  price: number;
}

const DEFAULT_CATALOG: CatalogItem[] = [
  { name: "Platform seat", repeat: "monthly", price: 400 },
  { name: "Implementation", repeat: "once", price: 2500 },
  { name: "Dedicated cluster", repeat: "monthly", price: 1200 },
];

const DEFAULT_SCHEDULE_LINES: ScheduleLine[] = [
  { id: "line-1", kind: "product", name: "Platform seat", repeat: "monthly", billed: "upfront", price: 400 },
  { id: "line-2", kind: "product", name: "Implementation", repeat: "once", billed: "upfront", price: 2500 },
];

export interface BillingScheduleProps {
  title?: string;
  phase?: string;
  catalog?: CatalogItem[];
  defaultLines?: ScheduleLine[];
  defaultStart?: string;
  totalAmount?: number;
  currency?: string;
  phases?: BillingPhase[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange?: (value: any) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Editable milestone or phase billing schedule with live share and currency totals. */
export function BillingSchedule({
  title = "Billing schedule",
  phase = "Build-out phase",
  catalog = DEFAULT_CATALOG,
  defaultLines = DEFAULT_SCHEDULE_LINES,
  defaultStart = "2026-01-01",
  totalAmount,
  currency = "€",
  phases,
  onChange,
  headingLevel = 3,
  className,
}: BillingScheduleProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  // Phase builder state (affectUI 1:1 mode when `phases` is not provided)
  const [phaseName, setPhaseName] = useState(phase);
  const [startDate, setStartDate] = useState(defaultStart);
  const [durationMonths, setDurationMonths] = useState(3);
  const [lines, setLines] = useState<ScheduleLine[]>(defaultLines);

  if (phases && totalAmount !== undefined) {
    const sum = phases.reduce((acc, p) => acc + p.percent, 0);
    const tone: Tone = sum === 100 ? "success" : "warning";

    return (
      <section className={cx("cf-card", className)} aria-labelledby={titleId}>
        <header className="cf-card-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <Badge tone={tone}>{sum}% allocated</Badge>
        </header>
        <ul className="cf-rows" aria-labelledby={titleId}>
          {phases.map((phaseItem) => (
            <li key={phaseItem.id} className="cf-billing-row">
              <span className="cf-fold-text">
                <strong>{phaseItem.label}</strong>
                <span className="cf-muted">{phaseItem.due}</span>
              </span>
              {onChange ? (
                <div className="cf-billing-pct">
                  <NumberInput
                    label={`${phaseItem.label} percentage`}
                    hideLabel
                    min={0}
                    max={100}
                    value={phaseItem.percent}
                    onChange={(next) => onChange(phases.map((p) => (p.id === phaseItem.id ? { ...p, percent: next ?? 0 } : p)))}
                  />
                </div>
              ) : <span className="cf-time">{phaseItem.percent}%</span>}
              <span className="cf-time">{currency}{((totalAmount * phaseItem.percent) / 100).toLocaleString()}</span>
            </li>
          ))}
        </ul>
        {sum !== 100 && <p className="cf-card-foot cf-error-text" role="alert">Phases must total 100% (currently {sum}%).</p>}
      </section>
    );
  }

  const computeTotal = (nextLines: ScheduleLine[], months: number) => {
    let subtotal = 0;
    let discountPct = 0;
    let minimum = 0;
    for (const line of nextLines) {
      const kind = line.kind ?? "product";
      if (kind === "discount") {
        discountPct += Math.max(0, Math.min(100, line.price));
      } else if (kind === "minimum") {
        minimum = Math.max(minimum, line.price);
      } else {
        const mult =
          line.repeat === "monthly" ? months
          : line.repeat === "quarterly" ? Math.ceil(months / 3)
          : line.repeat === "yearly" ? Math.ceil(months / 12)
          : 1;
        subtotal += line.price * mult;
      }
    }
    const afterDiscount = subtotal * (1 - Math.min(100, discountPct) / 100);
    return Math.round(Math.max(minimum, afterDiscount));
  };

  const emit = (nextPhase: string, nextStart: string, nextDuration: number, nextLines: ScheduleLine[]) => {
    onChange?.({
      phase: nextPhase,
      startDate: nextStart,
      durationMonths: nextDuration,
      lines: nextLines,
      total: computeTotal(nextLines, nextDuration),
    });
  };

  const updateLines = (nextLines: ScheduleLine[]) => {
    setLines(nextLines);
    emit(phaseName, startDate, durationMonths, nextLines);
  };

  const addProduct = (item: CatalogItem) => {
    const next: ScheduleLine[] = [
      ...lines,
      {
        id: `line-${Date.now()}-${lines.length}`,
        kind: "product",
        name: item.name,
        repeat: item.repeat,
        billed: "upfront",
        price: item.price,
      },
    ];
    updateLines(next);
  };

  const total = computeTotal(lines, durationMonths);

  return (
    <section className={cx("cf-card cf-billing-builder", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Badge tone="accent" aria-live="polite">{currency}{total.toLocaleString()}</Badge>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-billing-meta">
          <TextField
            label="Phase name"
            value={phaseName}
            onChange={(next) => {
              setPhaseName(next);
              emit(next, startDate, durationMonths, lines);
            }}
          />
          <DatePicker
            label="Start date"
            value={startDate}
            onChange={(next) => {
              const v = next ?? defaultStart;
              setStartDate(v);
              emit(phaseName, v, durationMonths, lines);
            }}
          />
          <Select
            label="Duration"
            value={String(durationMonths)}
            options={[
              { value: "1", label: "1 month" },
              { value: "3", label: "3 months" },
              { value: "6", label: "6 months" },
              { value: "12", label: "12 months" },
            ]}
            onChange={(next) => {
              const m = Number(next);
              setDurationMonths(m);
              emit(phaseName, startDate, m, lines);
            }}
          />
        </div>
        <table className="cf-table cf-billing-table" aria-label={`${phaseName} lines`}>
          <thead>
            <tr>
              <th scope="col">Product / rule</th>
              <th scope="col">Repeats</th>
              <th scope="col">Billed</th>
              <th scope="col">Amount</th>
              <th scope="col"><span className="cf-sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const kind = line.kind ?? "product";
              return (
                <tr key={line.id}>
                  <td><strong>{line.name}</strong></td>
                  <td>
                    {kind === "product" ? (
                      <Select
                        aria-label={`${line.name} repeats`}
                        size="sm"
                        value={line.repeat ?? "monthly"}
                        options={[
                          { value: "once", label: "Once" },
                          { value: "monthly", label: "Monthly" },
                          { value: "quarterly", label: "Quarterly" },
                          { value: "yearly", label: "Yearly" },
                        ]}
                        onChange={(rep) =>
                          updateLines(lines.map((l) => (l.id === line.id ? { ...l, repeat: rep as BillingRepeat } : l)))
                        }
                      />
                    ) : <span className="cf-muted">—</span>}
                  </td>
                  <td>
                    {kind === "product" ? (
                      <Select
                        aria-label={`${line.name} timing`}
                        size="sm"
                        value={line.billed ?? "upfront"}
                        options={[
                          { value: "upfront", label: "Upfront" },
                          { value: "in-arrears", label: "In arrears" },
                        ]}
                        onChange={(bil) =>
                          updateLines(lines.map((l) => (l.id === line.id ? { ...l, billed: bil as BillingTiming } : l)))
                        }
                      />
                    ) : <span className="cf-muted">—</span>}
                  </td>
                  <td>
                    <NumberInput
                      aria-label={`${line.name} ${kind === "discount" ? "discount percent" : "price"}`}
                      size="sm"
                      min={0}
                      max={kind === "discount" ? 100 : undefined}
                      prefix={kind === "discount" ? undefined : currency}
                      unit={kind === "discount" ? "%" : undefined}
                      value={line.price}
                      onValueChange={(val) =>
                        updateLines(lines.map((l) => (l.id === line.id ? { ...l, price: val ?? 0 } : l)))
                      }
                    />
                  </td>
                  <td>
                    <IconButton
                      size="sm"
                      label={`Remove ${line.name}`}
                      icon={<CloseIcon />}
                      onClick={() => updateLines(lines.filter((l) => l.id !== line.id))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="cf-fold-actions">
          {catalog.map((item) => (
            <Button key={item.name} size="sm" variant="secondary" onClick={() => addProduct(item)}>
              + {item.name}
            </Button>
          ))}
          {!lines.some((l) => l.kind === "discount") && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                updateLines([...lines, { id: `disc-${Date.now()}`, kind: "discount", name: "Discount", price: 10 }])
              }
            >
              + Discount
            </Button>
          )}
          {!lines.some((l) => l.kind === "minimum") && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                updateLines([...lines, { id: `min-${Date.now()}`, kind: "minimum", name: "Minimum commitment", price: 1000 }])
              }
            >
              + Minimum
            </Button>
          )}
        </div>
      </div>
      <footer className="cf-card-foot" aria-live="polite">
        <span className="cf-muted">{phaseName} · {durationMonths} mo from {startDate}</span>
        <strong>Total: {currency}{total.toLocaleString()}</strong>
      </footer>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared helpers for governance.tsx                                   */
/* ------------------------------------------------------------------ */

const GOV_FIELD_COLORS = [
  "var(--cf-accent, #2563eb)",
  "var(--cf-purple, #7c3aed)",
  "var(--cf-teal, #0d9488)",
  "var(--cf-orange, #ea580c)",
  "var(--cf-pink, #db2777)",
  "var(--cf-success, #16a34a)",
];

function GovPixelMark({ seed, color, active = false, size = 18 }: { seed: string; color?: string; active?: boolean; size?: number }) {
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

/* ------------------------------------------------------------------ */
/* 1. ThreatModel                                                      */
/* ------------------------------------------------------------------ */

export interface ThreatNode {
  id: string;
  name: string;
  detail?: string;
  kind: "person" | "agent" | "service" | "store";
  col: number;
  row: number;
  photo?: string;
  logo?: ReactNode;
  color?: string;
  tags?: string[];
}

export interface ThreatBoundary {
  id: string;
  label: string;
  nodes: string[];
}

export interface ThreatFlow {
  id: string;
  from: string;
  to: string;
  label: string;
  data?: "pii" | "secret" | "internal" | "public";
  encrypted?: boolean;
  redacted?: boolean;
  risk?: { level: "high" | "medium"; reason?: string; fix?: string };
}

export interface ThreatModelProps {
  name: string;
  nodes: ThreatNode[];
  boundaries?: ThreatBoundary[];
  flows: ThreatFlow[];
  trace?: string[];
  pace?: number;
  onResolve?: (flowId: string) => void;
  className?: string;
}

/** Data-flow diagram with trust boundaries highlighting PII/secret exposures and actionable fixes. */
export function ThreatModel({
  name,
  nodes,
  boundaries = [],
  flows,
  trace,
  pace = 1300,
  onResolve,
  className,
}: ThreatModelProps) {
  const [selected, setSelected] = useState<{ kind: "node" | "flow"; id: string } | null>(null);
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);
  const [hoveredFlowId, setHoveredFlowId] = useState<string | null>(null);
  const [traceIdx, setTraceIdx] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const traceList = trace && trace.length > 0 ? trace : flows.map((f) => f.id);
  const activeFlowId = traceList[traceIdx % Math.max(1, traceList.length)];

  useEffect(() => {
    if (selected || traceList.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ms = Math.min(4000, Math.max(500, pace));
    const id = window.setInterval(() => {
      setTraceIdx((i) => (i + 1) % traceList.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [selected, traceList.length, pace]);

  useEffect(() => {
    if (selected) {
      dialogRef.current?.focus();
    }
  }, [selected]);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const boundaryOf = (nodeId: string) => boundaries.find((b) => b.nodes.includes(nodeId));

  const effectiveFlows = flows.map((f) =>
    resolvedIds.includes(f.id) ? { ...f, risk: undefined, encrypted: true, redacted: true } : f,
  );
  const selectedNode = selected?.kind === "node" ? nodeMap.get(selected.id) : undefined;
  const selectedFlow = selected?.kind === "flow" ? effectiveFlows.find((f) => f.id === selected.id) : undefined;
  const activeFlow = effectiveFlows.find((f) => f.id === activeFlowId);

  const closeCard = () => {
    setSelected(null);
    triggerRef.current?.focus();
  };

  return (
    <section
      className={cx("cf-tmodel", className)}
      aria-label={name}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) {
          e.preventDefault();
          closeCard();
        }
      }}
    >
      <div className="cf-sr" role="status" aria-live="polite">
        {activeFlow
          ? `Tracing ${activeFlow.label}: ${nodeMap.get(activeFlow.from)?.name ?? activeFlow.from} to ${nodeMap.get(activeFlow.to)?.name ?? activeFlow.to}${activeFlow.risk ? `, ${activeFlow.risk.level} risk` : ""}`
          : name}
      </div>

      {boundaries.length > 0 && (
        <div className="cf-tmodel-boundaries">
          {boundaries.map((b) => (
            <div key={b.id} className="cf-tmodel-boundary">
              <Badge tone="neutral">{b.label}</Badge>
              <span className="cf-muted">
                {b.nodes.map((nid) => nodeMap.get(nid)?.name ?? nid).join(", ")}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="cf-tmodel-grid">
        {nodes.map((n) => {
          const touching = effectiveFlows.filter((f) => f.from === n.id || f.to === n.id);
          const openRisks = touching.filter((f) => Boolean(f.risk));
          const hasPii = touching.some((f) => f.data === "pii");
          const boundary = boundaryOf(n.id);
          const isTarget = activeFlow?.to === n.id;
          return (
            <button
              key={n.id}
              type="button"
              className="cf-tmodel-node"
              data-kind={n.kind}
              data-active={isTarget || undefined}
              data-risk={openRisks.some((r) => r.risk?.level === "high") ? "high" : openRisks.length > 0 ? "medium" : undefined}
              style={{ gridColumn: Math.max(1, Math.round(n.col * 2)), gridRow: Math.max(1, Math.round(n.row * 2)) }}
              aria-expanded={selected?.kind === "node" && selected.id === n.id}
              aria-label={`${n.name}, ${n.kind}, ${touching.length} flows, ${openRisks.length} open risks`}
              onClick={(e) => {
                triggerRef.current = e.currentTarget;
                setSelected(selected?.kind === "node" && selected.id === n.id ? null : { kind: "node", id: n.id });
              }}
            >
              <div className="cf-int-head">
                {n.kind === "person" ? (
                  <Avatar name={n.name} src={n.photo} size={24} decorative />
                ) : n.kind === "agent" ? (
                  <GovPixelMark seed={n.id} color={n.color} active={activeFlow?.from === n.id && Boolean(activeFlow?.risk)} />
                ) : n.logo ? (
                  n.logo
                ) : (
                  <Badge tone="neutral">{n.kind === "store" ? "DB" : "SVC"}</Badge>
                )}
                <div className="cf-fold-text">
                  <strong>{n.name}</strong>
                  {n.detail && <span className="cf-muted">{n.detail}</span>}
                </div>
              </div>
              <div className="cf-tmodel-tags">
                {boundary && <Badge tone="neutral">{boundary.label}</Badge>}
                {n.tags?.slice(0, 3).map((tag) => (
                  <Badge key={tag} tone="neutral">{tag}</Badge>
                ))}
                {hasPii && <Badge tone="warning">PII</Badge>}
                {openRisks.length > 0 ? (
                  <Badge tone={openRisks.some((r) => r.risk?.level === "high") ? "danger" : "warning"}>
                    {openRisks.length} {openRisks.length === 1 ? "risk" : "risks"}
                  </Badge>
                ) : (
                  <span className="cf-time">{touching.length} flows</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="cf-tmodel-flows" aria-label="Data flows">
        {effectiveFlows.map((f) => {
          const fromNode = nodeMap.get(f.from);
          const toNode = nodeMap.get(f.to);
          const isTracing = activeFlowId === f.id;
          const isHovered = hoveredFlowId === f.id;
          const tipId = `${f.id}-tip`;
          const crossBoundary = boundaryOf(f.from)?.id !== boundaryOf(f.to)?.id;
          return (
            <div key={f.id} className="cf-tmodel-flow-item">
              <button
                type="button"
                className="cf-tmodel-flow-btn"
                data-risk={f.risk?.level}
                data-tracing={isTracing || undefined}
                aria-expanded={selected?.kind === "flow" && selected.id === f.id}
                aria-describedby={isHovered ? tipId : undefined}
                aria-label={`${f.label}, ${fromNode?.name ?? f.from} to ${toNode?.name ?? f.to}${f.risk ? `, ${f.risk.level} risk` : ""}`}
                onMouseEnter={() => setHoveredFlowId(f.id)}
                onMouseLeave={() => setHoveredFlowId(null)}
                onFocus={() => setHoveredFlowId(f.id)}
                onBlur={() => setHoveredFlowId(null)}
                onClick={(e) => {
                  triggerRef.current = e.currentTarget;
                  setSelected(selected?.kind === "flow" && selected.id === f.id ? null : { kind: "flow", id: f.id });
                }}
              >
                <span className="cf-tmodel-flow-badge" data-risk={f.risk?.level}>
                  {f.risk ? "!" : f.encrypted ? "🔒" : "•"}
                </span>
                <span className="cf-tmodel-route" dir="ltr">
                  {fromNode?.name ?? f.from} → {toNode?.name ?? f.to}
                </span>
                <span className="cf-muted">{f.label}</span>
                {f.data && f.data !== "internal" && <Badge tone={f.data === "pii" || f.data === "secret" ? "warning" : "neutral"}>{f.data.toUpperCase()}</Badge>}
                {crossBoundary && <Badge tone="neutral">Cross-boundary</Badge>}
                {f.risk && <Badge tone={f.risk.level === "high" ? "danger" : "warning"}>{f.risk.level} risk</Badge>}
              </button>
              {isHovered && (
                <div id={tipId} role="tooltip" className="cf-tmodel-tip">
                  {f.label} ({f.data ?? "internal"})
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selectedNode && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-label={selectedNode.name}
          className="cf-tmodel-card"
        >
          <header className="cf-card-head">
            <strong>{selectedNode.name}</strong>
            <Button size="sm" variant="ghost" onClick={closeCard} aria-label="Close card">
              <CloseIcon />
            </Button>
          </header>
          <div className="cf-tmodel-card-meta">
            <span>Kind: {selectedNode.kind}</span>
            {boundaryOf(selectedNode.id) && <span>Boundary: {boundaryOf(selectedNode.id)?.label}</span>}
          </div>
          <ul className="cf-rows">
            {effectiveFlows
              .filter((f) => f.from === selectedNode.id || f.to === selectedNode.id)
              .map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className="cf-tmodel-flow-btn"
                    onClick={() => setSelected({ kind: "flow", id: f.id })}
                  >
                    <span dir="ltr">{nodeMap.get(f.from)?.name ?? f.from} → {nodeMap.get(f.to)?.name ?? f.to}</span>
                    <span className="cf-muted">{f.label}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}

      {selectedFlow && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-label={selectedFlow.label}
          className="cf-tmodel-card"
        >
          <header className="cf-card-head">
            <strong>{selectedFlow.label}</strong>
            <Button size="sm" variant="ghost" onClick={closeCard} aria-label="Close card">
              <CloseIcon />
            </Button>
          </header>
          <div className="cf-tmodel-card-meta">
            <span dir="ltr">Route: {nodeMap.get(selectedFlow.from)?.name ?? selectedFlow.from} → {nodeMap.get(selectedFlow.to)?.name ?? selectedFlow.to}</span>
            <span>Data: {selectedFlow.data ?? "internal"}</span>
            <span>Encrypted: {selectedFlow.encrypted ? "Yes" : "No"}</span>
            <span>Redacted: {selectedFlow.redacted ? "Yes" : "No"}</span>
            {boundaryOf(selectedFlow.from)?.id !== boundaryOf(selectedFlow.to)?.id && (
              <span>
                Crosses: {boundaryOf(selectedFlow.from)?.label ?? "External"} → {boundaryOf(selectedFlow.to)?.label ?? "External"}
              </span>
            )}
          </div>
          {selectedFlow.risk ? (
            <div className="cf-tmodel-risk-box">
              <Badge tone={selectedFlow.risk.level === "high" ? "danger" : "warning"}>{selectedFlow.risk.level} risk</Badge>
              {selectedFlow.risk.reason && <p>{selectedFlow.risk.reason}</p>}
              {selectedFlow.risk.fix && <p className="cf-muted">Fix: {selectedFlow.risk.fix}</p>}
              {onResolve && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setResolvedIds((ids) => [...ids, selectedFlow.id]);
                    onResolve(selectedFlow.id);
                  }}
                >
                  Mark fixed
                </Button>
              )}
            </div>
          ) : (
            <Badge tone="success">Protected</Badge>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. TaintFlow                                                        */
/* ------------------------------------------------------------------ */

export interface TaintParticipant {
  id: string;
  name: string;
  kind?: "person" | "agent" | "tool" | "source";
  tainted?: boolean;
  color?: string;
}

export interface TaintMessage {
  id: string;
  from: string;
  to: string;
  label: string;
  kind?: "call" | "return" | "blocked";
  tainted?: boolean;
  blocked?: boolean;
  source?: string;
  reason?: string;
  payload?: string;
}

export interface TaintFlowProps {
  participants: TaintParticipant[];
  messages: TaintMessage[];
  running?: boolean;
  guard?: string;
  title?: string;
  className?: string;
}

/** Sequence diagram tracking untrusted prompt injection taint propagation until a guardrail blocks it. */
export function TaintFlow({
  participants,
  messages,
  running = true,
  guard = "Guardrail",
  title = "Taint flow",
  className,
}: TaintFlowProps) {
  const titleId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const firstTainted = messages.find((m) => m.tainted);
  const taintedParticipants = useMemo(() => {
    const set = new Set<string>(participants.filter((p) => p.tainted).map((p) => p.id));
    for (const m of messages) {
      if (m.tainted && !m.blocked) {
        set.add(m.from);
        set.add(m.to);
      }
    }
    return set;
  }, [participants, messages]);

  const selectedMessage = messages.find((m) => m.id === selectedId) ?? null;

  const statusAnnouncement = firstTainted
    ? `Taint started at ${participantMap.get(firstTainted.from)?.name ?? firstTainted.from}: ${firstTainted.label}`
    : "No taint detected";

  const closeCard = () => {
    setSelectedId(null);
    triggerRef.current?.focus();
  };

  return (
    <section
      className={cx("cf-taint", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selectedMessage) {
          e.preventDefault();
          closeCard();
        }
      }}
    >
      <header className="cf-taint-head">
        <h3 id={titleId} className="cf-card-title">{title}</h3>
        <span className="cf-time" role="status" aria-live="polite">{statusAnnouncement}</span>
      </header>

      <div className="cf-taint-scroll">
        <ul className="cf-taint-participants" aria-label="Participants">
          {participants.map((p) => {
            const isTainted = taintedParticipants.has(p.id);
            return (
              <li
                key={p.id}
                className="cf-taint-participant"
                data-tainted={isTainted || undefined}
                data-running={running || undefined}
              >
                <div className="cf-int-head">
                  {p.kind === "agent" ? (
                    <GovPixelMark seed={p.id} color={isTainted ? "var(--cf-danger)" : p.color} active={running} />
                  ) : (
                    <span className="cf-dot" data-tone={isTainted ? "danger" : "neutral"} aria-hidden="true" />
                  )}
                  <strong>{p.name}</strong>
                </div>
                <span className="cf-time">
                  {p.kind ?? "service"}
                  {isTainted ? " · Tainted" : ""}
                </span>
              </li>
            );
          })}
        </ul>

        <ol className="cf-taint-messages" aria-label="Messages">
          {messages.map((m, idx) => {
            const fromName = participantMap.get(m.from)?.name ?? m.from;
            const toName = participantMap.get(m.to)?.name ?? m.to;
            const isBlocked = Boolean(m.blocked || m.kind === "blocked");
            const isTainted = Boolean(m.tainted);
            const stateWord = isBlocked ? "Blocked" : isTainted ? "Tainted" : "Clean";
            const isSelected = selectedId === m.id;
            return (
              <li key={m.id} className="cf-taint-row" data-tainted={isTainted || undefined} data-blocked={isBlocked || undefined}>
                <button
                  type="button"
                  className="cf-taint-msg-btn"
                  aria-expanded={isSelected}
                  aria-label={`Step ${idx + 1}: ${fromName} to ${toName}, ${m.label}, ${stateWord}`}
                  onClick={(e) => {
                    triggerRef.current = e.currentTarget;
                    setSelectedId(isSelected ? null : m.id);
                  }}
                >
                  <span className="cf-time">#{idx + 1}</span>
                  <span className="cf-taint-route" dir="ltr">{fromName} → {toName}</span>
                  <span className="cf-taint-label" data-blocked={isBlocked || undefined}>{m.label}</span>
                  <span className="cf-int-head">
                    {isTainted && !isBlocked && <Badge tone="danger" dot>Tainted</Badge>}
                    {isBlocked && <Badge tone="warning">Blocked · Shield</Badge>}
                    {!isTainted && !isBlocked && <Badge tone="neutral">Clean</Badge>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {selectedMessage && (
        <div
          className="cf-taint-dialog"
          role="dialog"
          aria-label={selectedMessage.label}
        >
          <header className="cf-card-head">
            <strong>{selectedMessage.label}</strong>
            <Button size="sm" variant="ghost" onClick={closeCard} aria-label="Close details">
              <CloseIcon />
            </Button>
          </header>
          <div className="cf-taint-meta">
            <Badge tone={selectedMessage.blocked || selectedMessage.kind === "blocked" ? "warning" : selectedMessage.tainted ? "danger" : "success"}>
              {selectedMessage.blocked || selectedMessage.kind === "blocked" ? "Blocked" : selectedMessage.tainted ? "Tainted" : "Clean"}
            </Badge>
            <span dir="ltr">
              {participantMap.get(selectedMessage.from)?.name ?? selectedMessage.from} → {participantMap.get(selectedMessage.to)?.name ?? selectedMessage.to}
            </span>
          </div>
          {selectedMessage.source && <p className="cf-muted">Origin: {selectedMessage.source}</p>}
          {(selectedMessage.blocked || selectedMessage.kind === "blocked") && selectedMessage.reason && (
            <p className="cf-error-text">{guard}: {selectedMessage.reason}</p>
          )}
          {selectedMessage.payload && (
            <pre className="cf-taint-payload">{selectedMessage.payload}</pre>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. SourceMap                                                        */
/* ------------------------------------------------------------------ */

export interface FieldOrigin {
  source: string;
  logo?: ReactNode;
  call?: string;
  record?: string;
}

export interface SourceField {
  id: string;
  label: string;
  type: string;
  value?: string;
  quote?: string;
  from?: FieldOrigin;
  flag?: { fixed?: string };
}

export interface SourceDoc {
  id: string;
  title: string;
  text: string;
  fields: SourceField[];
  source?: string;
  meta?: string;
}

export interface SourceMapProps {
  docs: SourceDoc[];
  model?: { id: string; name: string; subtitle?: string };
  autoPlay?: boolean;
  selected?: string | null;
  onSelect?: (field: SourceField, doc: SourceDoc) => void;
  onFill?: (count: number, doc: SourceDoc) => void;
  className?: string;
}

/** Links each extracted typed field back to the exact quoted span in the source document or flags ungrounded fields. */
export function SourceMap({
  docs,
  model = { id: "extractor", name: "Extractor" },
  autoPlay = true,
  selected: controlledSelected,
  onSelect,
  onFill,
  className,
}: SourceMapProps) {
  const titleId = useId();
  const [docIdx, setDocIdx] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [filledCount, setFilledCount] = useState<number>(() => (autoPlay ? 0 : docs[0]?.fields.length ?? 0));
  const [hoveredFieldId, setHoveredFieldId] = useState<string | null>(null);
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);

  const safeDocIdx = Math.min(docIdx, Math.max(0, docs.length - 1));
  const currentDoc = docs[safeDocIdx];
  const selectedId = controlledSelected !== undefined ? controlledSelected : localSelectedId;
  const activeFieldId = hoveredFieldId ?? selectedId;

  useEffect(() => {
    if (!currentDoc) return;
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!playing || reduced) {
      setFilledCount(currentDoc.fields.length);
      return;
    }
    setFilledCount(0);
    let step = 0;
    const timer = window.setInterval(() => {
      if (hoveredFieldId || selectedId) return;
      step += 1;
      if (step <= currentDoc.fields.length) {
        setFilledCount(step);
        onFill?.(step, currentDoc);
      } else if (docs.length > 1) {
        setDocIdx((i) => (i + 1) % docs.length);
      }
    }, 800);
    return () => window.clearInterval(timer);
  }, [currentDoc?.id, playing, hoveredFieldId, selectedId, docs.length]);

  const highlightedSpans = useMemo(() => {
    if (!currentDoc) return [];
    const text = currentDoc.text;
    const hits: Array<{ start: number; end: number; field: SourceField; color: string }> = [];
    currentDoc.fields.slice(0, filledCount).forEach((field, idx) => {
      if (!field.quote) return;
      const pos = text.indexOf(field.quote);
      if (pos >= 0) {
        hits.push({
          start: pos,
          end: pos + field.quote.length,
          field,
          color: GOV_FIELD_COLORS[idx % GOV_FIELD_COLORS.length] ?? "var(--cf-accent)",
        });
      }
    });
    hits.sort((a, b) => a.start - b.start);
    const segments: Array<{ text: string; hit?: (typeof hits)[number] }> = [];
    let cursor = 0;
    for (const h of hits) {
      if (h.start < cursor) continue;
      if (h.start > cursor) segments.push({ text: text.slice(cursor, h.start) });
      segments.push({ text: text.slice(h.start, h.end), hit: h });
      cursor = h.end;
    }
    if (cursor < text.length) segments.push({ text: text.slice(cursor) });
    return segments;
  }, [currentDoc, filledCount]);

  const inInputCount = currentDoc
    ? currentDoc.fields.filter((f) => Boolean(f.quote && currentDoc.text.includes(f.quote))).length
    : 0;

  return (
    <section className={cx("cf-card cf-smap", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <GovPixelMark seed={model.id} active={playing && currentDoc ? filledCount < currentDoc.fields.length : false} />
          <div>
            <h3 id={titleId} className="cf-card-title">{currentDoc?.title ?? "Source map"}</h3>
            <span className="cf-muted">
              {model.name}
              {model.subtitle ? ` · ${model.subtitle}` : ""}
              {currentDoc?.source ? ` · ${currentDoc.source}` : ""}
            </span>
          </div>
        </div>
        <div className="cf-int-head">
          <Button size="sm" variant="ghost" onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </Button>
          {!playing && docs.length > 1 && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setDocIdx((i) => (i - 1 + docs.length) % docs.length)}>
                Previous
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDocIdx((i) => (i + 1) % docs.length)}>
                Next
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="cf-sr" role="status" aria-live="polite">
        {currentDoc
          ? `${currentDoc.title}: ${inInputCount} of ${currentDoc.fields.length} fields found in the input`
          : "No document"}
      </div>

      {!currentDoc ? (
        <EmptyState title="No documents" description="Provide source documents to map extracted fields." />
      ) : (
        <div className="cf-smap-grid">
          <div className="cf-smap-doc" tabIndex={0} aria-label="Source document text">
            {currentDoc.meta && <div className="cf-time">{currentDoc.meta}</div>}
            <p className="cf-smap-text">
              {highlightedSpans.map((seg, i) =>
                seg.hit ? (
                  <mark
                    key={i}
                    className="cf-smap-mark"
                    data-active={activeFieldId === seg.hit.field.id || undefined}
                    data-dimmed={Boolean(activeFieldId && activeFieldId !== seg.hit.field.id) || undefined}
                    style={{ "--cf-field-color": seg.hit.color } as CSSProperties}
                    onMouseEnter={() => setHoveredFieldId(seg.hit!.field.id)}
                    onMouseLeave={() => setHoveredFieldId(null)}
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
            </p>
          </div>

          <ul className="cf-smap-fields" aria-label="Extracted fields">
            {currentDoc.fields.map((field, idx) => {
              const filled = idx < filledCount;
              const inText = Boolean(field.quote && currentDoc.text.includes(field.quote));
              const color = GOV_FIELD_COLORS[idx % GOV_FIELD_COLORS.length];
              const isSelected = selectedId === field.id;
              const originText = inText
                ? "from the input"
                : field.from
                  ? `looked up in ${field.from.source}`
                  : "not in input";
              return (
                <li key={field.id}>
                  <button
                    type="button"
                    className="cf-smap-field"
                    data-active={activeFieldId === field.id || undefined}
                    data-dimmed={Boolean(activeFieldId && activeFieldId !== field.id) || undefined}
                    data-missing={!inText && !field.from ? "true" : undefined}
                    style={{ "--cf-field-color": color } as CSSProperties}
                    aria-pressed={onSelect ? isSelected : undefined}
                    aria-label={`${field.label}: ${field.value ?? "pending"}, ${originText}`}
                    onMouseEnter={() => setHoveredFieldId(field.id)}
                    onMouseLeave={() => setHoveredFieldId(null)}
                    onFocus={() => setHoveredFieldId(field.id)}
                    onBlur={() => setHoveredFieldId(null)}
                    onClick={() => {
                      setLocalSelectedId(isSelected ? null : field.id);
                      onSelect?.(field, currentDoc);
                    }}
                  >
                    <div className="cf-int-head">
                      <span className="cf-smap-swatch" style={{ background: color }} aria-hidden="true" />
                      <strong>{field.label}</strong>
                      <span className="cf-smap-type cf-time">{field.type}</span>
                    </div>
                    <div className="cf-smap-val">
                      {!filled ? (
                        <span className="cf-muted">Reading…</span>
                      ) : field.flag?.fixed ? (
                        <>
                          <del className="cf-muted">{field.value}</del>{" "}
                          <strong>{field.flag.fixed}</strong>
                        </>
                      ) : field.value ? (
                        <span>{field.value}</span>
                      ) : (
                        <span className="cf-muted">—</span>
                      )}
                    </div>
                    <div className="cf-smap-origin">
                      {inText ? (
                        <span className="cf-time">In input</span>
                      ) : field.from ? (
                        <span className="cf-int-head">
                          {field.from.logo}
                          <span className="cf-time">
                            {field.from.source}
                            {field.from.call ? ` · ${field.from.call}` : ""}
                            {field.from.record ? ` (${field.from.record})` : ""}
                          </span>
                        </span>
                      ) : (
                        <Badge tone="warning">Not in input</Badge>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

