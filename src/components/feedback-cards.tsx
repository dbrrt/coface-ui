"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import type { Tone } from "../lib/run.js";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Checkbox } from "./fields.js";
import { Badge } from "./status.js";

export interface NoticeItem {
  id: string;
  title: string;
  body?: ReactNode;
  tone?: Tone;
  time?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NotificationStackProps {
  items: NoticeItem[];
  onDismiss?: (id: string) => void;
  onDismissAll?: () => void;
  "aria-label"?: string;
  className?: string;
}

/** Stacked notices that can be acted on or dismissed one by one. */
export function NotificationStack({ items, onDismiss, onDismissAll, "aria-label": ariaLabel = "Notifications", className }: NotificationStackProps) {
  return (
    <section className={cx("cf-notices", className)} aria-label={ariaLabel}>
      {items.length > 1 && onDismissAll && (
        <div className="cf-notices-head">
          <span className="cf-muted">{items.length} notices</span>
          <Button size="sm" variant="ghost" onClick={onDismissAll}>Clear all</Button>
        </div>
      )}
      {items.length === 0 ? (
        <p className="cf-muted">No new notices.</p>
      ) : (
        <ul className="cf-notice-list">
          {items.map((item) => (
            <li key={item.id} className="cf-card cf-notice-card" data-tone={item.tone ?? "neutral"}>
              <span className="cf-dot" aria-hidden="true" />
              <div className="cf-fold-text">
                <div className="cf-notice-top">
                  <strong>{item.title}</strong>
                  {item.time && <span className="cf-time">{item.time}</span>}
                </div>
                {item.body && <p className="cf-muted">{item.body}</p>}
                {item.actionLabel && item.onAction && (
                  <div className="cf-fold-actions"><Button size="sm" variant="secondary" onClick={item.onAction}>{item.actionLabel}</Button></div>
                )}
              </div>
              {onDismiss && <IconButton size="sm" tooltip={false} label={`Dismiss ${item.title}`} icon={<CloseIcon />} onClick={() => onDismiss(item.id)} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export interface TrackerStep {
  id: string;
  label: string;
  done: boolean;
  detail?: ReactNode;
}

export interface ProgressTrackerProps {
  title?: string;
  steps: TrackerStep[];
  onToggle?: (id: string, done: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Onboarding checklist with completion count and progress bar. */
export function ProgressTracker({ title = "Getting started", steps, onToggle, headingLevel = 3, className }: ProgressTrackerProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const done = steps.filter((s) => s.done).length;
  const pct = steps.length > 0 ? Math.round((done / steps.length) * 100) : 0;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{done} of {steps.length}</span>
      </header>
      <div className="cf-card-body">
        <div className="cf-bar" aria-hidden="true"><span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} /></div>
        <ul className="cf-tracker-list">
          {steps.map((step) => (
            <li key={step.id} data-done={step.done || undefined}>
              {onToggle ? (
                <Checkbox label={step.label} description={step.detail} checked={step.done} onChange={(next) => onToggle(step.id, next)} />
              ) : (
                <span className="cf-tracker-static">
                  <span className="cf-tracker-mark" aria-hidden="true">{step.done ? <CheckIcon /> : "○"}</span>
                  <span className="cf-fold-text"><span>{step.label}</span>{step.detail && <span className="cf-muted">{step.detail}</span>}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export interface SetupGroup {
  id: string;
  title: string;
  tasks: { id: string; label: string; done: boolean; actionLabel?: string; onAction?: () => void }[];
}

export interface SetupGuideProps {
  title?: string;
  groups: SetupGroup[];
  onToggle?: (groupId: string, taskId: string, done: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Collapsible onboarding groups with per-task completion and action links. */
export function SetupGuide({ title = "Setup guide", groups, onToggle, headingLevel = 3, className }: SetupGuideProps) {
  const [openIds, setOpenIds] = useState<string[]>(() => (groups[0] ? [groups[0].id] : []));
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const toggleOpen = (id: string) =>
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head"><Heading id={titleId} className="cf-card-title">{title}</Heading></header>
      <div className="cf-setup-groups">
        {groups.map((group) => {
          const open = openIds.includes(group.id);
          const done = group.tasks.filter((t) => t.done).length;
          return (
            <div key={group.id} className="cf-setup-group">
              <button type="button" className="cf-setup-toggle" aria-expanded={open} onClick={() => toggleOpen(group.id)}>
                <span>{group.title}</span>
                <span className="cf-time">{done}/{group.tasks.length}</span>
                <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
              </button>
              {open && (
                <ul className="cf-tracker-list">
                  {group.tasks.map((task) => (
                    <li key={task.id} className="cf-setup-task" data-done={task.done || undefined}>
                      <Checkbox
                        label={task.label}
                        checked={task.done}
                        onChange={(next) => onToggle?.(group.id, task.id, next)}
                      />
                      {task.actionLabel && task.onAction && !task.done && (
                        <Button size="sm" variant="secondary" onClick={task.onAction}>{task.actionLabel}</Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export interface TipItem {
  id: string;
  title: string;
  description: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export interface TipsPanelProps {
  title?: string;
  tips: TipItem[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Grid of short, actionable tips. */
export function TipsPanel({ title = "Tips", tips, headingLevel = 3, className }: TipsPanelProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head"><Heading id={titleId} className="cf-card-title">{title}</Heading></header>
      <div className="cf-card-body cf-tips-grid">
        {tips.map((tip) => (
          <article key={tip.id} className="cf-tip">
            <strong>{tip.title}</strong>
            <p className="cf-muted">{tip.description}</p>
            {tip.actionLabel && tip.onAction && <Button size="sm" variant="secondary" onClick={tip.onAction}>{tip.actionLabel}</Button>}
          </article>
        ))}
      </div>
    </section>
  );
}

export interface MetricDelta {
  id: string;
  label: string;
  before: string;
  after: string;
  delta: string;
  tone?: Tone;
}

export interface ChangeSummaryProps {
  title?: string;
  items: MetricDelta[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Before-and-after metric deltas, one per row. */
export function ChangeSummary({ title = "Summary of changes", items, headingLevel = 3, className }: ChangeSummaryProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head"><Heading id={titleId} className="cf-card-title">{title}</Heading></header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {items.map((item) => (
          <li key={item.id} className="cf-change-row">
            <span>{item.label}</span>
            <span className="cf-time">{item.before} → {item.after}</span>
            <Badge tone={item.tone ?? "neutral"}>{item.delta}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface RecommendationOption {
  id: string;
  label: string;
  detail?: ReactNode;
  confidence: number;
}

export interface SmartRecommendationProps {
  title: string;
  reason: ReactNode;
  options: RecommendationOption[];
  onApply?: (option: RecommendationOption) => void;
  onUndo?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Ranked recommendation with confidence, alternatives and an undo step after applying. */
export function SmartRecommendation({ title, reason, options, onApply, onUndo, headingLevel = 3, className }: SmartRecommendationProps) {
  const [selectedId, setSelectedId] = useState(options[0]?.id ?? "");
  const [applied, setApplied] = useState<RecommendationOption | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = options.find((o) => o.id === selectedId) ?? options[0];

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {active && <Badge tone="accent">{Math.round(active.confidence * 100)}% confidence</Badge>}
      </header>
      <div className="cf-card-body cf-decision">
        <p className="cf-muted">{reason}</p>
        {applied ? (
          <div className="cf-rec-applied" role="status">
            <span>Applied: <strong>{applied.label}</strong></span>
            {onUndo && <Button size="sm" variant="ghost" onClick={() => { setApplied(null); onUndo(); }}>Undo</Button>}
          </div>
        ) : (
          <>
            <div role="radiogroup" aria-labelledby={titleId} className="cf-options">
              {options.map((opt) => (
                <label key={opt.id} className="cf-option">
                  <input type="radio" name={titleId} checked={opt.id === active?.id} onChange={() => setSelectedId(opt.id)} />
                  <span className="cf-fold-text">
                    <span>{opt.label}</span>
                    {opt.detail && <span className="cf-muted">{opt.detail}</span>}
                  </span>
                  <span className="cf-time">{Math.round(opt.confidence * 100)}%</span>
                </label>
              ))}
            </div>
            {active && onApply && (
              <footer className="cf-approval-foot">
                <Button size="sm" variant="primary" onClick={() => { setApplied(active); onApply(active); }}>Apply suggestion</Button>
              </footer>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export interface ProjectSubtask {
  id: string;
  title: string;
  done: boolean;
  assignee?: string;
}

export interface ProjectCardProps {
  title: string;
  summary?: ReactNode;
  status?: { label: string; tone?: Tone };
  subtasks: ProjectSubtask[];
  onToggleSubtask?: (subtaskId: string, done: boolean) => void;
  defaultOpen?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Project summary card that expands to inspect and toggle subtasks. */
export function ProjectCard({
  title, summary, status, subtasks, onToggleSubtask, defaultOpen = false, headingLevel = 3, className,
}: ProjectCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const done = subtasks.filter((s) => s.done).length;
  const pct = subtasks.length > 0 ? Math.round((done / subtasks.length) * 100) : 0;

  return (
    <article className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {summary && <p className="cf-muted">{summary}</p>}
        </div>
        <div className="cf-fold-actions">
          {status && <Badge tone={status.tone ?? "neutral"}>{status.label}</Badge>}
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
            {done}/{subtasks.length} tasks <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
          </Button>
        </div>
      </header>
      <div className="cf-card-body">
        <div className="cf-bar" aria-hidden="true"><span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} /></div>
        {open && (
          <ul className="cf-tracker-list">
            {subtasks.map((task) => (
              <li key={task.id} className="cf-setup-task" data-done={task.done || undefined}>
                {onToggleSubtask ? (
                  <Checkbox label={task.title} checked={task.done} onChange={(next) => onToggleSubtask(task.id, next)} />
                ) : (
                  <span>{task.done ? "✓" : "○"} {task.title}</span>
                )}
                {task.assignee && <span className="cf-muted">{task.assignee}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
