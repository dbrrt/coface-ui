"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ChevronRightIcon, CloseIcon, CopyIcon, PlusIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Avatar, Badge, Spinner } from "./status.js";

export interface StatusBadgeProps {
  status: RunStatus;
  /** Replaces the default English label. */
  label?: string;
}

export function StatusBadge({ status, label = statusLabel[status] }: StatusBadgeProps) {
  return <Badge tone={statusTone[status]} dot={status === "running" ? "live" : true}>{label}</Badge>;
}

function Payload({ label, value }: { label: string; value: unknown }) {
  const [copied, setCopied] = useState(false);
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => setCopied(true), () => {});
  };
  return (
    <div className="cf-payload">
      <div className="cf-payload-head">
        <span>{label}</span>
        <IconButton
          size="sm" tooltip={false} label={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
          icon={copied ? <CheckIcon /> : <CopyIcon />} onClick={copy}
        />
      </div>
      <pre tabIndex={0} role="region" aria-label={label}>{text}</pre>
    </div>
  );
}

export interface ToolCallCardProps {
  /** Tool identifier, for example "search_orders". */
  name: string;
  status: RunStatus;
  /** One line on what the call is for or what it returned. */
  summary?: ReactNode;
  /** Epoch milliseconds. Drives the live timer while running. */
  startedAt?: number;
  /** Final duration. */
  durationMs?: number;
  args?: unknown;
  result?: unknown;
  error?: string;
  onRetry?: () => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function ToolCallCard({
  name, status, summary, startedAt, durationMs, args, result, error, onRetry,
  open, defaultOpen = false, onOpenChange, className,
}: ToolCallCardProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const panelId = useId();
  const running = status === "running";
  const now = useNow(running && startedAt !== undefined);
  const elapsed = durationMs ?? (running && startedAt !== undefined && now !== null ? Math.max(0, now - startedAt) : undefined);
  return (
    <div className={cx("cf-run-card", className)} data-tone={statusTone[status]}>
      <button
        type="button" className="cf-tool-row" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronRightIcon className="cf-disclosure" />
        <code className="cf-tool-name">{name}</code>
        <span className="cf-tool-summary">{summary}</span>
        {elapsed !== undefined && (
          <span className="cf-time">{formatDuration(running ? Math.floor(elapsed / 1000) * 1000 : elapsed)}</span>
        )}
        <StatusBadge status={status} />
      </button>
      {expanded && (
        <div id={panelId} className="cf-tool-panel">
          {args !== undefined && <Payload label="Arguments" value={args} />}
          {result !== undefined && <Payload label="Result" value={result} />}
          {args === undefined && result === undefined && !error && <p className="cf-muted">No details recorded.</p>}
        </div>
      )}
      {error && (
        <div className="cf-tool-error" role="alert">
          <span>{error}</span>
          {onRetry && <Button size="sm" onClick={onRetry}>Retry</Button>}
        </div>
      )}
    </div>
  );
}

export type ApprovalDecision = "approved" | "denied";
export type Risk = "low" | "medium" | "high";

export interface ApprovalCardProps {
  /** What will happen, as an action: "Refund €240 to Ana Ruiz". */
  title: string;
  agent: string;
  reason?: ReactNode;
  risk?: Risk;
  /** Exactly what will run or be sent. */
  children?: ReactNode;
  decision?: ApprovalDecision | null;
  defaultDecision?: ApprovalDecision | null;
  onDecide?: (decision: ApprovalDecision) => void;
  /** Epoch milliseconds. After this the request can no longer be approved. */
  expiresAt?: number;
  onExpire?: () => void;
  approveLabel?: string;
  denyLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const riskTone = { low: "neutral", medium: "warning", high: "danger" } as const;

/** An agent asks before it acts. An unanswered request expires; it is never approved on its own. */
export function ApprovalCard({
  title, agent, reason, risk = "low", children, decision, defaultDecision = null, onDecide, expiresAt, onExpire,
  approveLabel = "Approve", denyLabel = "Deny", headingLevel = 3, className,
}: ApprovalCardProps) {
  const [internal, setInternal] = useState(defaultDecision);
  const answer = decision === undefined ? internal : decision;
  const now = useNow(!answer && expiresAt !== undefined);
  const left = expiresAt !== undefined && now !== null ? expiresAt - now : null;
  const expired = !answer && left !== null && left <= 0;
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;
  useEffect(() => {
    if (expired) expireRef.current?.();
  }, [expired]);

  const root = useRef<HTMLElement>(null);
  const decide = (next: ApprovalDecision) => {
    if (decision === undefined) setInternal(next);
    root.current?.focus();
    onDecide?.(next);
  };
  const Heading = `h${headingLevel}` as const;
  const titleId = useId();
  const tone = answer === "approved" ? "success" : answer === "denied" || expired ? "neutral" : riskTone[risk];
  return (
    <article ref={root} tabIndex={-1} aria-labelledby={titleId} className={cx("cf-run-card cf-approval", className)} data-tone={tone}>
      <header className="cf-approval-head">
        <Avatar name={agent} kind="agent" decorative />
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <p className="cf-muted">Requested by {agent}</p>
        </div>
        <span role="status">
          {answer ? (
            <Badge tone={tone} icon={answer === "approved" ? <CheckIcon /> : <CloseIcon />}>
              {answer === "approved" ? "Approved" : "Denied"}
            </Badge>
          ) : expired ? (
            <Badge>Expired</Badge>
          ) : (
            <Badge tone={riskTone[risk]}>{`${risk[0]!.toUpperCase()}${risk.slice(1)} risk`}</Badge>
          )}
        </span>
      </header>
      {!answer && !expired && (
        <>
          {reason && <p className="cf-approval-reason">{reason}</p>}
          {children && <div className="cf-approval-preview">{children}</div>}
          <footer className="cf-approval-foot">
            {left !== null && <span className="cf-time">Expires in {formatDuration(Math.ceil(left / 1000) * 1000)}</span>}
            <Button onClick={() => decide("denied")}>{denyLabel}</Button>
            <Button variant={risk === "high" ? "danger" : "primary"} onClick={() => decide("approved")}>{approveLabel}</Button>
          </footer>
        </>
      )}
    </article>
  );
}

export interface PlanStep {
  id: string;
  title: string;
  status?: RunStatus;
  detail?: ReactNode;
  durationMs?: number;
}

export interface AgentPlanProps {
  title?: string;
  steps: PlanStep[];
  /** Makes the plan editable: rename, reorder, remove and add steps. */
  onStepsChange?: (steps: PlanStep[]) => void;
  /** Shows the approve button. */
  onApprove?: () => void;
  onRetry?: (step: PlanStep) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A plan to review before it runs, then to follow while it does. */
export function AgentPlan({
  title = "Plan", steps, onStepsChange, onApprove, onRetry, headingLevel = 3, className,
}: AgentPlanProps) {
  const [message, setMessage] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const titleId = useId();
  const pendingFocus = useRef<string | null>(null);
  const Heading = `h${headingLevel}` as const;
  const done = steps.filter((step) => step.status === "done").length;
  const started = steps.some((step) => step.status && step.status !== "queued");
  const editable = Boolean(onStepsChange) && !started;

  useEffect(() => {
    if (!pendingFocus.current) return;
    const input = [...(list.current?.querySelectorAll("input") ?? [])].find((node) => node.dataset.step === pendingFocus.current);
    pendingFocus.current = null;
    input?.focus();
  }, [steps]);

  const move = (index: number, by: -1 | 1) => {
    const next = [...steps];
    const [step] = next.splice(index, 1);
    next.splice(index + by, 0, step!);
    onStepsChange?.(next);
    pendingFocus.current = step!.id;
    setMessage(`${step!.title || "Step"} moved to position ${index + by + 1} of ${steps.length}`);
  };
  const remove = (index: number) => {
    pendingFocus.current = (steps[index + 1] ?? steps[index - 1])?.id ?? null;
    onStepsChange?.(steps.filter((_, other) => other !== index));
    setMessage(`${steps[index]!.title || "Step"} removed`);
  };
  const add = () => {
    const id = `step-${Date.now().toString(36)}-${steps.length}`;
    pendingFocus.current = id;
    onStepsChange?.([...steps, { id, title: "" }]);
  };

  return (
    <section className={cx("cf-card cf-plan", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{started ? `${done} of ${steps.length} done` : `${steps.length} steps`}</span>
      </header>
      <ol ref={list} className="cf-plan-steps">
        {steps.map((step, index) => {
          const status = step.status ?? "queued";
          const name = step.title || `step ${index + 1}`;
          return (
            <li key={step.id} data-tone={statusTone[status]} data-status={status}>
              <span className="cf-plan-marker" aria-hidden="true">
                {status === "running" ? <Spinner /> : status === "done" ? <CheckIcon /> : status === "failed" ? <CloseIcon /> : index + 1}
              </span>
              {editable ? (
                <>
                  <input
                    data-step={step.id} className="cf-plan-input" aria-label={`Step ${index + 1}`} placeholder="Describe the step" value={step.title}
                    onChange={(event) =>
                      onStepsChange?.(steps.map((other) => (other.id === step.id ? { ...other, title: event.target.value } : other)))
                    }
                  />
                  <span className="cf-plan-tools">
                    <IconButton size="sm" tooltip={false} label={`Move ${name} up`} icon={<ArrowUpIcon />} disabled={index === 0} onClick={() => move(index, -1)} />
                    <IconButton size="sm" tooltip={false} label={`Move ${name} down`} icon={<ArrowDownIcon />} disabled={index === steps.length - 1} onClick={() => move(index, 1)} />
                    <IconButton size="sm" tooltip={false} label={`Remove ${name}`} icon={<CloseIcon />} onClick={() => remove(index)} />
                  </span>
                </>
              ) : (
                <>
                  <span className="cf-plan-text">
                    <span>{step.title}</span>
                    {started && <span className="cf-sr-only">, {statusLabel[status]}</span>}
                    {step.detail && <span className="cf-muted">{step.detail}</span>}
                  </span>
                  {step.durationMs !== undefined && <span className="cf-time">{formatDuration(step.durationMs)}</span>}
                  {status === "failed" && onRetry && (
                    <Button size="sm" aria-label={`Retry ${name}`} onClick={() => onRetry(step)}>Retry</Button>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {(editable || (onApprove && !started)) && (
        <footer className="cf-card-foot">
          {editable && <Button variant="ghost" icon={<PlusIcon />} onClick={add}>Add step</Button>}
          {onApprove && !started && (
            <Button variant="primary" disabled={steps.length === 0 || steps.some((step) => !step.title.trim())} onClick={onApprove}>
              Approve plan
            </Button>
          )}
        </footer>
      )}
      <span role="status" className="cf-sr-only">{message}</span>
    </section>
  );
}
