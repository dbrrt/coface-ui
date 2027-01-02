"use client";
import { useEffect, useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Checkbox } from "./fields.js";
import { Avatar, Badge } from "./status.js";

export interface NoticeAction {
  label: string;
  href?: string;
  onClick?: () => void;
  external?: boolean;
}

export interface NoticeItem {
  id: string;
  title: string;
  body?: ReactNode;
  text?: ReactNode;
  badge?: ReactNode;
  tone?: Tone;
  time?: string;
  pattern?: string;
  action?: NoticeAction;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NotificationStackProps {
  items?: NoticeItem[];
  /** Alias of `items` (affectUI 1:1). */
  notices?: NoticeItem[];
  maxVisible?: number;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onDismiss?: (id: string) => void;
  onDismissAll?: () => void;
  onClearAll?: () => void;
  emptyLabel?: ReactNode;
  "aria-label"?: string;
  className?: string;
}

/** Stacked notices that can be acted on or dismissed one by one. */
export function NotificationStack({
  items,
  notices,
  maxVisible,
  expanded: expandedProp,
  onExpandedChange,
  onDismiss,
  onDismissAll,
  onClearAll,
  emptyLabel = "No new notices.",
  "aria-label": ariaLabel = "Notifications",
  className,
}: NotificationStackProps) {
  const list = notices ?? items ?? [];
  const [expanded, setExpanded] = useControlled(expandedProp, true, onExpandedChange);
  const clearAll = onClearAll ?? onDismissAll;
  const visible = !expanded && maxVisible ? list.slice(0, maxVisible) : maxVisible && expandedProp === undefined ? list.slice(0, maxVisible) : list;
  const hiddenCount = list.length - visible.length;

  return (
    <section className={cx("cf-notices", className)} aria-label={ariaLabel}>
      {(list.length > 1 && (clearAll || maxVisible)) && (
        <div className="cf-notices-head">
          <span className="cf-muted">{list.length} notices</span>
          <div className="cf-fold-actions">
            {maxVisible && list.length > maxVisible && (
              <Button size="sm" variant="ghost" onClick={() => setExpanded(!expanded)}>
                {expanded && visible.length === list.length ? "Collapse" : `Show all (${list.length})`}
              </Button>
            )}
            {clearAll && <Button size="sm" variant="ghost" onClick={clearAll}>Clear all</Button>}
          </div>
        </div>
      )}
      {list.length === 0 ? (
        <p className="cf-muted">{emptyLabel}</p>
      ) : (
        <ul className="cf-notice-list">
          {visible.map((item) => {
            const body = item.text ?? item.body;
            const act = item.action ?? (item.actionLabel && item.onAction ? { label: item.actionLabel, onClick: item.onAction } : undefined);
            return (
              <li key={item.id} className="cf-card cf-notice-card" data-tone={item.tone ?? "neutral"} data-pattern={item.pattern}>
                <span className="cf-dot" aria-hidden="true" />
                <div className="cf-fold-text">
                  <div className="cf-notice-top">
                    {item.badge && <Badge tone={item.tone ?? "neutral"}>{item.badge}</Badge>}
                    <strong>{item.title}</strong>
                    {item.time && <span className="cf-time">{item.time}</span>}
                  </div>
                  {body && <p className="cf-muted">{body}</p>}
                  {act && (
                    <div className="cf-fold-actions">
                      {act.href ? (
                        <a
                          href={act.href}
                          className="cf-button"
                          data-variant="secondary"
                          data-size="sm"
                          target={act.external ? "_blank" : undefined}
                          rel={act.external ? "noreferrer noopener" : undefined}
                          onClick={act.onClick}
                        >
                          {act.label}
                        </a>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={act.onClick}>{act.label}</Button>
                      )}
                    </div>
                  )}
                </div>
                {onDismiss && <IconButton size="sm" tooltip={false} label={`Dismiss ${item.title}`} icon={<CloseIcon />} onClick={() => onDismiss(item.id)} />}
              </li>
            );
          })}
          {hiddenCount > 0 && (
            <li className="cf-muted cf-notice-more">+{hiddenCount} more</li>
          )}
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
  autoPlay?: boolean;
  interval?: number;
  orientation?: "vertical" | "horizontal";
  collapsible?: boolean;
  onChange?: (steps: TrackerStep[]) => void;
  onToggle?: (id: string, done: boolean) => void;
  onStepClick?: (step: TrackerStep) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Onboarding checklist with completion count, progress bar and optional auto-play. */
export function ProgressTracker({
  title = "Getting started",
  steps: stepsProp,
  autoPlay = false,
  interval = 2200,
  orientation = "vertical",
  collapsible = false,
  onChange,
  onToggle,
  onStepClick,
  headingLevel = 3,
  className,
}: ProgressTrackerProps) {
  const [internalSteps, setInternalSteps] = useState<TrackerStep[]>(stepsProp);
  const [playing, setPlaying] = useState(autoPlay);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setInternalSteps(stepsProp);
  }, [stepsProp]);

  const controlled = Boolean(onToggle);
  const steps = controlled ? stepsProp : internalSteps;

  useEffect(() => {
    if (!playing || steps.length === 0) return;
    const timer = window.setInterval(() => {
      setInternalSteps((prev) => {
        const nextOpen = prev.find((s) => !s.done);
        const updated = nextOpen
          ? prev.map((s) => (s.id === nextOpen.id ? { ...s, done: true } : s))
          : prev.map((s) => ({ ...s, done: false }));
        onChange?.(updated);
        return updated;
      });
    }, interval);
    return () => window.clearInterval(timer);
  }, [playing, interval, steps.length, onChange]);

  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const done = steps.filter((s) => s.done).length;
  const pct = steps.length > 0 ? Math.round((done / steps.length) * 100) : 0;
  const interactive = Boolean(onToggle || onChange || autoPlay);

  const handleToggle = (step: TrackerStep, next: boolean) => {
    setPlaying(false);
    onStepClick?.(step);
    if (onToggle) {
      onToggle(step.id, next);
    } else {
      const updated = steps.map((s) => (s.id === step.id ? { ...s, done: next } : s));
      setInternalSteps(updated);
      onChange?.(updated);
    }
  };

  return (
    <section
      className={cx("cf-card", className)}
      aria-labelledby={titleId}
      data-orientation={orientation}
      onKeyDown={() => playing && setPlaying(false)}
    >
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          <span className="cf-time">{done} of {steps.length}</span>
          {collapsible && (
            <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
              <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
            </Button>
          )}
        </div>
      </header>
      <div className="cf-card-body">
        <div
          role="progressbar"
          aria-label={title}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${done} of ${steps.length}`}
          className="cf-bar"
        >
          <span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} />
        </div>
        {open && (
          <ul className="cf-tracker-list" data-orientation={orientation}>
            {steps.map((step) => (
              <li key={step.id} data-done={step.done || undefined}>
                {interactive ? (
                  <Checkbox
                    label={step.label}
                    description={step.detail}
                    checked={step.done}
                    onChange={(next) => handleToggle(step, next)}
                  />
                ) : onStepClick ? (
                  <button type="button" className="cf-tracker-static cf-tracker-btn" onClick={() => onStepClick(step)}>
                    <span className="cf-tracker-mark" aria-hidden="true">{step.done ? <CheckIcon /> : "○"}</span>
                    <span className="cf-fold-text"><span>{step.label}</span>{step.detail && <span className="cf-muted">{step.detail}</span>}</span>
                  </button>
                ) : (
                  <span className="cf-tracker-static">
                    <span className="cf-tracker-mark" aria-hidden="true">{step.done ? <CheckIcon /> : "○"}</span>
                    <span className="cf-fold-text"><span>{step.label}</span>{step.detail && <span className="cf-muted">{step.detail}</span>}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export interface SetupGroup {
  id: string;
  title: string;
  tasks: { id: string; label: string; done: boolean; locked?: boolean; actionLabel?: string; onAction?: () => void }[];
}

export interface SetupGuideProps {
  title?: string;
  groups: SetupGroup[];
  defaultOpen?: string[] | boolean;
  completedLabel?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  onEdit?: () => void;
  onClose?: () => void;
  onChange?: (doneIds: string[]) => void;
  onToggle?: (groupId: string, taskId: string, done: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Collapsible onboarding groups with progress bar, per-task completion and action links. */
export function SetupGuide({
  title = "Setup guide",
  groups,
  defaultOpen,
  completedLabel,
  dismissible,
  onDismiss,
  onEdit,
  onClose,
  onChange,
  onToggle,
  headingLevel = 3,
  className,
}: SetupGuideProps) {
  const [openIds, setOpenIds] = useState<string[]>(() => {
    if (Array.isArray(defaultOpen)) return defaultOpen;
    if (defaultOpen === true) return groups.map((g) => g.id);
    if (defaultOpen === false) return [];
    return groups[0] ? [groups[0].id] : [];
  });
  const [localDone, setLocalDone] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const g of groups) for (const t of g.tasks) map[t.id] = t.done;
    return map;
  });
  const [dismissed, setDismissed] = useState(false);

  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  if (dismissed) return null;

  const isTaskDone = (task: { id: string; done: boolean }) => (onToggle ? task.done : (localDone[task.id] ?? task.done));
  const allTasks = groups.flatMap((g) => g.tasks);
  const doneCount = allTasks.filter(isTaskDone).length;
  const pct = allTasks.length > 0 ? Math.round((doneCount / allTasks.length) * 100) : 0;
  const closeFn = onClose ?? onDismiss;

  const toggleOpen = (id: string) =>
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleTask = (groupId: string, taskId: string, next: boolean) => {
    onToggle?.(groupId, taskId, next);
    const updated = { ...localDone, [taskId]: next };
    setLocalDone(updated);
    if (onChange) {
      const doneIds = allTasks
        .filter((t) => (t.id === taskId ? next : (updated[t.id] ?? t.done)))
        .map((t) => t.id);
      onChange(doneIds);
    }
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          {completedLabel && doneCount === allTasks.length && allTasks.length > 0 ? (
            <Badge tone="success">{completedLabel}</Badge>
          ) : (
            <span className="cf-time">{doneCount}/{allTasks.length}</span>
          )}
          {onEdit && <Button size="sm" variant="ghost" onClick={onEdit}>Edit</Button>}
          {(closeFn || dismissible) && (
            <IconButton
              size="sm"
              tooltip={false}
              label={`Close ${title}`}
              icon={<CloseIcon />}
              onClick={() => {
                setDismissed(true);
                closeFn?.();
              }}
            />
          )}
        </div>
      </header>
      <div className="cf-card-body">
        <div
          role="progressbar"
          aria-label={title}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="cf-bar"
        >
          <span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} />
        </div>
      </div>
      <div className="cf-setup-groups">
        {groups.map((group) => {
          const open = openIds.includes(group.id);
          const done = group.tasks.filter(isTaskDone).length;
          return (
            <div key={group.id} className="cf-setup-group" data-done={done === group.tasks.length && group.tasks.length > 0 || undefined}>
              <button type="button" className="cf-setup-toggle" aria-expanded={open} onClick={() => toggleOpen(group.id)}>
                <span>{group.title}</span>
                <span className="cf-time">{done}/{group.tasks.length}</span>
                <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
              </button>
              {open && (
                <ul className="cf-tracker-list">
                  {group.tasks.map((task) => {
                    const checked = isTaskDone(task);
                    return (
                      <li key={task.id} className="cf-setup-task" data-done={checked || undefined}>
                        <Checkbox
                          label={task.label}
                          checked={checked}
                          disabled={task.locked}
                          onChange={(next) => toggleTask(group.id, task.id, next)}
                        />
                        {task.actionLabel && task.onAction && !checked && (
                          <Button size="sm" variant="secondary" onClick={task.onAction}>{task.actionLabel}</Button>
                        )}
                      </li>
                    );
                  })}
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
  done?: boolean;
}

export interface TipsPanelProps {
  title?: string;
  tips: TipItem[];
  autoRotate?: boolean;
  intervalMs?: number;
  dismissible?: boolean;
  onDismiss?: () => void;
  onClose?: () => void;
  closeLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Grid of short, actionable tips with done state and optional auto-rotation. */
export function TipsPanel({
  title = "Tips",
  tips,
  autoRotate = false,
  intervalMs = 5000,
  dismissible = false,
  onDismiss,
  onClose,
  closeLabel = "Close",
  headingLevel = 3,
  className,
}: TipsPanelProps) {
  const [takenIds, setTakenIds] = useState<string[]>(() => tips.filter((t) => t.done).map((t) => t.id));
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  useEffect(() => {
    if (!autoRotate || tips.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % tips.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoRotate, intervalMs, tips.length]);

  if (dismissed) return null;

  const shownTips = autoRotate && tips[activeIndex] ? [tips[activeIndex]!] : tips;
  const doneCount = tips.filter((t) => takenIds.includes(t.id) || t.done).length;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          <span className="cf-time" aria-live="polite">{doneCount}/{tips.length}</span>
          {dismissible && (
            <IconButton
              size="sm"
              tooltip={false}
              label={`Dismiss ${title}`}
              icon={<CloseIcon />}
              onClick={() => {
                setDismissed(true);
                onDismiss?.();
              }}
            />
          )}
        </div>
      </header>
      <ul className="cf-card-body cf-tips-grid">
        {shownTips.map((tip) => {
          const isDone = takenIds.includes(tip.id) || Boolean(tip.done);
          return (
            <li key={tip.id} className="cf-tip" data-done={isDone || undefined}>
              <strong>{tip.title}</strong>
              <p className="cf-muted">{tip.description}</p>
              {isDone ? (
                <span className="cf-tip-done" role="status"><CheckIcon /> Done</span>
              ) : (
                tip.actionLabel && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setTakenIds((prev) => (prev.includes(tip.id) ? prev : [...prev, tip.id]));
                      tip.onAction?.();
                    }}
                  >
                    {tip.actionLabel}
                  </Button>
                )
              )}
            </li>
          );
        })}
      </ul>
      {onClose && (
        <footer className="cf-card-foot">
          <Button size="sm" variant="secondary" onClick={onClose}>{closeLabel}</Button>
        </footer>
      )}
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

export interface MetricChange {
  id?: string;
  label: string;
  change: string;
  tone?: "good" | "bad" | "neutral" | Tone;
  direction?: "up" | "down" | "flat";
  before?: string;
  after?: string;
}

export interface ChangeSummaryProps {
  title?: string;
  period?: string;
  icon?: ReactNode;
  items?: MetricDelta[];
  /** Alias for affectUI 1:1 metric changes. */
  changes?: MetricChange[];
  defaultExpanded?: boolean;
  filter?: string;
  onSelectChange?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function normalizeChangeTone(tone?: "good" | "bad" | "neutral" | Tone): Tone {
  if (!tone || tone === "neutral") return "neutral";
  if (tone === "good") return "success";
  if (tone === "bad") return "danger";
  return tone;
}

/** Before-and-after metric deltas, one per row. */
export function ChangeSummary({
  title = "Summary of changes",
  period,
  icon,
  items,
  changes,
  defaultExpanded = true,
  filter,
  onSelectChange,
  headingLevel = 3,
  className,
}: ChangeSummaryProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const normalized = (changes
    ? changes.map((c, idx) => ({
        id: c.id ?? `${c.label}-${idx}`,
        label: c.label,
        before: c.before,
        after: c.after,
        delta: c.change,
        tone: normalizeChangeTone(c.tone),
        direction: c.direction,
      }))
    : (items ?? []).map((it) => ({
        id: it.id,
        label: it.label,
        before: it.before,
        after: it.after,
        delta: it.delta,
        tone: it.tone ?? ("neutral" as Tone),
        direction: undefined as "up" | "down" | "flat" | undefined,
      }))
  ).filter((row) => !filter || row.label.toLowerCase().includes(filter.toLowerCase()));

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          {icon && <span className="cf-card-icon" aria-hidden="true">{icon}</span>}
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
        </div>
        <div className="cf-fold-actions">
          {period && <span className="cf-time">{period}</span>}
          {!defaultExpanded && (
            <Button size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              <ChevronDownIcon className={expanded ? "cf-rot-180" : undefined} />
            </Button>
          )}
        </div>
      </header>
      {expanded && (
        <dl className="cf-rows cf-change-list" aria-labelledby={titleId}>
          {normalized.map((item) => {
            const arrow = item.direction === "up" ? "↑ " : item.direction === "down" ? "↓ " : "";
            return (
              <div
                key={item.id}
                className="cf-change-row"
                onClick={onSelectChange ? () => onSelectChange(item.id) : undefined}
              >
                <dt>{item.label}</dt>
                <dd className="cf-change-val">
                  {item.before !== undefined && item.after !== undefined && (
                    <span className="cf-time">{item.before} → {item.after}</span>
                  )}
                  <Badge tone={item.tone}>
                    {arrow && <span aria-hidden="true">{arrow}</span>}
                    {item.delta}
                  </Badge>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}

export interface RecommendationOption {
  id: string;
  label: string;
  detail?: ReactNode;
  reason?: ReactNode;
  confidence?: number;
}

export interface SmartRecommendationProps {
  title: string;
  reason?: ReactNode;
  reasoning?: ReactNode;
  confidence?: number;
  defaultOpen?: boolean;
  options: RecommendationOption[];
  onAccept?: (option: RecommendationOption) => void;
  onApply?: (option: RecommendationOption) => void;
  onUndo?: () => void;
  onFeedback?: (helpful: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Ranked recommendation with confidence, alternatives and an undo step after applying. */
export function SmartRecommendation({
  title,
  reason,
  reasoning,
  confidence,
  defaultOpen = true,
  options,
  onAccept,
  onApply,
  onUndo,
  onFeedback,
  headingLevel = 3,
  className,
}: SmartRecommendationProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [selectedId, setSelectedId] = useState(options[0]?.id ?? "");
  const [applied, setApplied] = useState<RecommendationOption | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const active = options.find((o) => o.id === selectedId) ?? options[0];
  const acceptFn = onAccept ?? onApply;
  const displayConfidence = active?.confidence ?? confidence;
  const displayReason = active?.reason ?? reasoning ?? reason;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">
          <button
            type="button"
            className="cf-rec-toggle"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <span>{title}</span>
            <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
          </button>
        </Heading>
        {displayConfidence !== undefined && (
          <Badge tone="accent">{Math.round(displayConfidence * 100)}% confidence</Badge>
        )}
      </header>
      {open && (
        <div className="cf-card-body cf-decision">
          {displayReason && <p className="cf-muted">{displayReason}</p>}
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
                    {opt.confidence !== undefined && <span className="cf-time">{Math.round(opt.confidence * 100)}%</span>}
                  </label>
                ))}
              </div>
              {(active && acceptFn) || onFeedback ? (
                <footer className="cf-approval-foot">
                  {active && acceptFn && (
                    <Button size="sm" variant="primary" onClick={() => { setApplied(active); acceptFn(active); }}>
                      Apply suggestion
                    </Button>
                  )}
                  {onFeedback && (
                    <div className="cf-fold-actions">
                      <Button size="sm" variant="ghost" onClick={() => onFeedback(true)}>Helpful</Button>
                      <Button size="sm" variant="ghost" onClick={() => onFeedback(false)}>Not helpful</Button>
                    </div>
                  )}
                </footer>
              ) : null}
            </>
          )}
        </div>
      )}
    </section>
  );
}

export interface ProjectSubtask {
  id: string;
  title?: string;
  label?: string;
  done?: boolean;
  assignee?: string;
}

export type ProjectTask = ProjectSubtask;

export interface ProjectMember {
  name: string;
  avatar?: string;
}

export interface ProjectStatusOption {
  id: string;
  label: string;
  tone?: Tone | "red" | "amber" | "green" | "blue" | "violet" | "gray";
}

const DEFAULT_PROJECT_STATUSES: ProjectStatusOption[] = [
  { id: "todo", label: "To do", tone: "neutral" },
  { id: "in_progress", label: "In progress", tone: "accent" },
  { id: "in_review", label: "In review", tone: "warning" },
  { id: "done", label: "Done", tone: "success" },
];

function mapProjectTone(tone?: ProjectStatusOption["tone"]): Tone {
  if (!tone || tone === "gray") return "neutral";
  if (tone === "red") return "danger";
  if (tone === "amber") return "warning";
  if (tone === "green") return "success";
  if (tone === "blue" || tone === "violet") return "accent";
  return tone;
}

export interface ProjectCardProps {
  title: string;
  summary?: ReactNode;
  status?: { label: string; tone?: Tone } | string;
  statuses?: ProjectStatusOption[];
  onStatusChange?: (id: string) => void;
  due?: string;
  dueDate?: string;
  progress?: number;
  members?: ProjectMember[];
  people?: ProjectMember[];
  tasks?: ProjectTask[];
  subtasks?: ProjectSubtask[];
  onTasksChange?: (tasks: ProjectTask[]) => void;
  onToggleSubtask?: (subtaskId: string, done: boolean) => void;
  action?: { label: string; onClick: () => void };
  hint?: ReactNode;
  trigger?: "hover" | "click";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Project summary card with progress ring, member filter, status picker and expandable subtasks. */
export function ProjectCard({
  title,
  summary,
  status,
  statuses = DEFAULT_PROJECT_STATUSES,
  onStatusChange,
  due,
  dueDate,
  progress,
  members,
  people,
  tasks,
  subtasks,
  onTasksChange,
  onToggleSubtask,
  action,
  hint,
  trigger = "click",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  headingLevel = 3,
  className,
}: ProjectCardProps) {
  const [open, setOpen] = useControlled(openProp, defaultOpen, onOpenChange);
  const rawTasks = tasks ?? subtasks ?? [];
  const [localDone, setLocalDone] = useState<Record<string, boolean>>({});
  const [memberFilter, setMemberFilter] = useState<string | null>(null);
  const [localStatusId, setLocalStatusId] = useState<string>(
    typeof status === "string" ? status : (statuses[1]?.id ?? "in_progress"),
  );

  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const isControlledTasks = Boolean(onTasksChange || onToggleSubtask);
  const resolvedTasks = rawTasks.map((t) => ({
    ...t,
    done: isControlledTasks ? Boolean(t.done) : (localDone[t.id] ?? Boolean(t.done)),
  }));

  const doneCount = resolvedTasks.filter((s) => s.done).length;
  const pct = progress !== undefined
    ? Math.max(0, Math.min(100, Math.round(progress)))
    : resolvedTasks.length > 0
      ? Math.round((doneCount / resolvedTasks.length) * 100)
      : 0;

  const resolvedMembers = members ?? people ?? [];
  const resolvedDue = due ?? dueDate;
  const filteredTasks = memberFilter
    ? resolvedTasks.filter((t) => t.assignee === memberFilter)
    : resolvedTasks;

  const resolvedStatusBadge = (() => {
    if (status && typeof status === "object") return { label: status.label, tone: status.tone ?? ("neutral" as Tone) };
    const statusId = typeof status === "string" ? status : localStatusId;
    const found = statuses.find((s) => s.id === statusId || s.label === statusId);
    if (found) return { label: found.label, tone: mapProjectTone(found.tone) };
    if (typeof status === "string") return { label: status, tone: "neutral" as Tone };
    return undefined;
  })();

  const handleToggleTask = (task: ProjectTask, next: boolean) => {
    if (onToggleSubtask) {
      onToggleSubtask(task.id, next);
    } else if (onTasksChange) {
      onTasksChange(resolvedTasks.map((t) => (t.id === task.id ? { ...t, done: next } : t)));
    } else {
      setLocalDone((prev) => ({ ...prev, [task.id]: next }));
    }
  };

  const remaining = resolvedTasks.length - doneCount;
  const trayHint = hint ?? (remaining === 0 && resolvedTasks.length > 0 ? "All done" : `${remaining} left`);
  const circumference = 2 * Math.PI * 8;
  const strokeOffset = circumference - (pct / 100) * circumference;

  return (
    <article
      className={cx("cf-card cf-project-card", className)}
      aria-labelledby={titleId}
      onMouseEnter={trigger === "hover" ? () => setOpen(true) : undefined}
      onMouseLeave={trigger === "hover" ? () => setOpen(false) : undefined}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <svg width="22" height="22" viewBox="0 0 22 22" className="cf-project-ring" aria-hidden="true">
            <circle cx="11" cy="11" r="8" fill="none" stroke="var(--cf-border)" strokeWidth="2.4" />
            <circle
              cx="11"
              cy="11"
              r="8"
              fill="none"
              stroke="var(--cf-accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              transform="rotate(-90 11 11)"
            />
          </svg>
          <div>
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {(summary || resolvedDue) && (
              <p className="cf-muted">
                {summary}
                {summary && resolvedDue ? " · " : ""}
                {resolvedDue && <span>Due {resolvedDue}</span>}
              </p>
            )}
          </div>
        </div>
        <div className="cf-fold-actions">
          {resolvedMembers.length > 0 && (
            <div className="cf-project-members" role="group" aria-label="Filter by member">
              {resolvedMembers.map((m) => {
                const active = memberFilter === m.name;
                return (
                  <button
                    key={m.name}
                    type="button"
                    className="cf-project-member-btn"
                    aria-pressed={active}
                    aria-label={`Filter tasks for ${m.name}`}
                    onClick={() => setMemberFilter(active ? null : m.name)}
                  >
                    <Avatar name={m.name} src={m.avatar} size={22} decorative />
                  </button>
                );
              })}
            </div>
          )}
          {onStatusChange ? (
            <select
              aria-label="Project status"
              className="cf-select-native"
              value={typeof status === "string" ? status : localStatusId}
              onChange={(e) => {
                setLocalStatusId(e.target.value);
                onStatusChange(e.target.value);
              }}
            >
              {statuses.map((st) => (
                <option key={st.id} value={st.id}>{st.label}</option>
              ))}
            </select>
          ) : (
            resolvedStatusBadge && <Badge tone={resolvedStatusBadge.tone}>{resolvedStatusBadge.label}</Badge>
          )}
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
            {doneCount}/{resolvedTasks.length} tasks <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
          </Button>
        </div>
      </header>
      <div className="cf-card-body">
        <div className="cf-bar" aria-hidden="true"><span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} /></div>
        {open && (
          <>
            <ul className="cf-tracker-list">
              {filteredTasks.map((task) => {
                const label = task.label ?? task.title ?? "";
                return (
                  <li key={task.id} className="cf-setup-task" data-done={task.done || undefined}>
                    <Checkbox label={label} checked={Boolean(task.done)} onChange={(next) => handleToggleTask(task, next)} />
                    {task.assignee && <span className="cf-muted">{task.assignee}</span>}
                  </li>
                );
              })}
            </ul>
            <div className="cf-usage-line cf-project-tray">
              <span className="cf-muted" aria-live="polite">{trayHint}</span>
              {action && <Button size="sm" variant="secondary" onClick={action.onClick}>{action.label}</Button>}
            </div>
          </>
        )}
      </div>
    </article>
  );
}
