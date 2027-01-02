"use client";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useAction, useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import { formatDuration } from "../lib/run.js";
import { Button } from "./actions.js";
import { Checkbox, Select } from "./fields.js";
import { SegmentedControl } from "./navigation.js";
import { Avatar, Badge } from "./status.js";

export interface DecisionOption {
  id: string;
  label: string;
  /** What follows from this choice. */
  detail?: ReactNode;
  recommended?: boolean;
  pros?: string[];
  cons?: string[];
}

/** Either one of the options or the person's own words. */
export type DecisionAnswer = { optionId: string } | { text: string };

export interface DecisionCardProps {
  question: string;
  agent: string;
  context?: ReactNode;
  options: DecisionOption[];
  /** Explicit recommended option id or text. */
  recommendation?: string;
  /** Epoch milliseconds or formatted string deadline. */
  deadline?: number | string;
  /** Adds a free text answer. */
  allowOther?: boolean;
  answer?: DecisionAnswer | null;
  defaultAnswer?: DecisionAnswer | null;
  onAnswer?: (answer: DecisionAnswer) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** An agent cannot continue without a choice. Nothing is preselected, not even what it recommends. */
export function DecisionCard({
  question, agent, context, options, recommendation, deadline, allowOther = false,
  answer, defaultAnswer = null, onAnswer, headingLevel = 3, className,
}: DecisionCardProps) {
  const [given, setGiven] = useControlled<DecisionAnswer | null>(answer, defaultAnswer, (next) => next && onAnswer?.(next));
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState("");
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const other = choice === options.length;
  const ready = choice !== null && (!other || text.trim() !== "");
  const now = useNow(!given && typeof deadline === "number");
  const deadlineText = typeof deadline === "number"
    ? (now !== null ? `Due in ${formatDuration(Math.max(0, Math.ceil((deadline - now) / 1000) * 1000))}` : undefined)
    : deadline;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    root.current?.focus();
    setGiven(other ? { text: text.trim() } : { optionId: options[choice]!.id });
  };
  return (
    <article ref={root} tabIndex={-1} aria-labelledby={`${id}-title`} className={cx("cf-run-card cf-approval", className)}>
      <header className="cf-approval-head">
        <Avatar name={agent} kind="agent" decorative />
        <div>
          <Heading id={`${id}-title`} className="cf-card-title">{question}</Heading>
          <p className="cf-muted">Asked by {agent}{deadlineText ? ` · ${deadlineText}` : ""}</p>
        </div>
        <span role="status">{given ? <Badge tone="success" icon={<CheckIcon />}>Answered</Badge> : <Badge tone="warning">Needs an answer</Badge>}</span>
      </header>
      {given ? (
        <p className="cf-approval-reason">{"text" in given ? given.text : options.find((option) => option.id === given.optionId)?.label}</p>
      ) : (
        <form className="cf-decision" onSubmit={submit}>
          {context && <p className="cf-approval-reason">{context}</p>}
          {recommendation && !options.some((o) => o.id === recommendation) && (
            <p className="cf-approval-reason"><strong>Recommendation:</strong> {recommendation}</p>
          )}
          <div role="radiogroup" aria-labelledby={`${id}-title`} className="cf-options">
            {options.map((option, index) => {
              const isRec = Boolean(option.recommended || recommendation === option.id);
              return (
                <label key={option.id} className="cf-option">
                  <input type="radio" name={id} checked={choice === index} onChange={() => setChoice(index)} />
                  <span className="cf-fold-text">
                    <span>{option.label}</span>
                    {option.detail && <span className="cf-muted">{option.detail}</span>}
                    {option.pros && option.pros.length > 0 && (
                      <span className="cf-time">Pros: {option.pros.join(", ")}</span>
                    )}
                    {option.cons && option.cons.length > 0 && (
                      <span className="cf-time">Cons: {option.cons.join(", ")}</span>
                    )}
                  </span>
                  {isRec && <Badge>Suggested</Badge>}
                </label>
              );
            })}
            {allowOther && (
              <label className="cf-option">
                <input type="radio" name={id} checked={other} onChange={() => setChoice(options.length)} />
                <span>Something else</span>
              </label>
            )}
          </div>
          {other && <textarea autoFocus className="cf-textarea" aria-label="Your answer" value={text} onChange={(event) => setText(event.target.value)} />}
          <footer className="cf-approval-foot"><Button type="submit" variant="primary" disabled={!ready}>Send answer</Button></footer>
        </form>
      )}
    </article>
  );
}

export interface PermissionScope {
  id: string;
  label: string;
  detail?: ReactNode;
  /** The agent cannot do the work without it. */
  required?: boolean;
}

export type PermissionRisk = "safe" | "risky" | "destructive";

export type PermissionState =
  | { status: "pending" | "denied" | "revoked" }
  | { status: "granted"; scopeIds: string[]; /** Epoch milliseconds, or null for no end. */ until: number | null; remembered?: boolean };

export interface PermissionRequestProps {
  agent?: string;
  /** What access is asked for: "the Billing mailbox". */
  resource?: string;
  /** Shorthand action verb or tool call name, e.g. "Write file". */
  action?: string;
  /** Target path/object for `action`, e.g. "/etc/hosts". */
  target?: string;
  toolIcon?: ReactNode;
  risk?: PermissionRisk;
  preview?: ReactNode;
  reason?: ReactNode;
  scopes?: PermissionScope[];
  /** Shorthand single scope label. */
  scope?: string;
  rememberChoice?: boolean;
  expiresIn?: string | number;
  /** Choices for how long. Null has no end. The first is preselected. */
  durations?: { label: string; ms: number | null }[];
  value?: PermissionState;
  defaultValue?: PermissionState;
  /** Your server has to enforce the scopes and the end time. This card only shows them. */
  onChange?: (state: PermissionState) => void;
  onAllow?: (remember?: boolean) => void;
  onDeny?: () => void;
  onRevoke?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const defaultDurations = [
  { label: "1 hour", ms: 3_600_000 },
  { label: "1 day", ms: 86_400_000 },
  { label: "Until I end it", ms: null },
];

const permRiskTone = { safe: "success", risky: "warning", destructive: "danger" } as const;

/** Access for an agent, narrowed to what it needs and for how long. It can be ended at any time. */
export function PermissionRequest({
  agent = "Agent", resource, action, target, toolIcon, risk, preview, reason,
  scopes: scopesProp, scope, rememberChoice = false, expiresIn,
  durations = defaultDurations, value, defaultValue = { status: "pending" }, onChange,
  onAllow, onDeny, onRevoke, headingLevel = 3, className,
}: PermissionRequestProps) {
  const scopes: PermissionScope[] = scopesProp ?? (scope ? [{ id: "default", label: scope, required: true }] : []);
  const [state, setState] = useControlled(value, defaultValue, onChange);
  const [picked, setPicked] = useState(() =>
    scopes.length > 0 ? scopes.filter((s) => s.required).map((s) => s.id) : ["default"]);
  const [duration, setDuration] = useState("0");
  const [remember, setRemember] = useState(false);
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const until = state.status === "granted" ? state.until : null;
  const now = useNow(until !== null);
  const ended = until !== null && now !== null && now >= until;
  const change = (next: PermissionState) => {
    root.current?.focus();
    setState(next);
  };
  const grant = () => {
    const ms = durations[Number(duration)]?.ms ?? null;
    onAllow?.(remember);
    change({ status: "granted", scopeIds: picked, until: ms === null ? null : Date.now() + ms, remembered: remember || undefined });
  };
  const deny = () => {
    onDeny?.();
    change({ status: "denied" });
  };
  const revoke = () => {
    onRevoke?.();
    change({ status: "revoked" });
  };
  const granted = state.status === "granted" && !ended;
  const headingLabel = action
    ? `${action}${target ? ` ${target}` : ""}`
    : `Access to ${resource ?? target ?? "resource"}`;
  const expiresLabel = typeof expiresIn === "number" ? formatDuration(expiresIn) : expiresIn;

  return (
    <article ref={root} tabIndex={-1} aria-labelledby={titleId} className={cx("cf-run-card cf-approval", className)}>
      <header className="cf-approval-head">
        {toolIcon ?? <Avatar name={agent} kind="agent" decorative />}
        <div>
          <Heading id={titleId} className="cf-card-title">{headingLabel}</Heading>
          <p className="cf-muted">{agent}{expiresLabel ? ` · Expires in ${expiresLabel}` : ""}</p>
        </div>
        <span role="status" className="cf-fold-actions">
          {risk && state.status === "pending" && <Badge tone={permRiskTone[risk]}>{risk}</Badge>}
          {state.status === "pending" ? <Badge tone="warning">Requested</Badge>
            : granted ? <Badge tone="success" icon={<CheckIcon />}>Allowed</Badge>
            : <Badge icon={<CloseIcon />}>{state.status === "denied" ? "Denied" : "Ended"}</Badge>}
        </span>
      </header>
      {state.status === "pending" && (
        <>
          {reason && <p className="cf-approval-reason">{reason}</p>}
          {preview && <div className="cf-approval-preview">{preview}</div>}
          {scopes.length > 0 && (
            <div role="group" aria-label="What it may do" className="cf-options">
              {scopes.map((s) => (
                <Checkbox
                  key={s.id} label={s.label} description={s.required ? <>{s.detail} Required.</> : s.detail}
                  checked={picked.includes(s.id)} disabled={s.required}
                  onChange={(checked) => setPicked(checked ? [...picked, s.id] : picked.filter((other) => other !== s.id))}
                />
              ))}
            </div>
          )}
          <Select label="For how long" value={duration} onChange={(next) => setDuration(next ?? "0")} options={durations.map(({ label }, index) => ({ value: String(index), label }))} />
          {rememberChoice && (
            <Checkbox label="Remember this choice" checked={remember} onChange={setRemember} />
          )}
          <footer className="cf-approval-foot">
            <Button onClick={deny}>Deny</Button>
            <Button variant={risk === "destructive" ? "danger" : "primary"} disabled={scopes.length > 0 && picked.length === 0} onClick={grant}>Allow</Button>
          </footer>
        </>
      )}
      {granted && (
        <>
          {scopes.length > 0 && (
            <ul className="cf-checks">
              {scopes.filter((s) => state.scopeIds.includes(s.id)).map((s) => <li key={s.id}><CheckIcon />{s.label}</li>)}
            </ul>
          )}
          <footer className="cf-approval-foot">
            <span className="cf-time">{until === null ? "No end set" : now !== null && `Ends in ${formatDuration(Math.ceil((until - now) / 1000) * 1000)}`}</span>
            <Button onClick={revoke}>End access</Button>
          </footer>
        </>
      )}
    </article>
  );
}

export interface AutonomyLevel {
  id: string;
  label: string;
  description?: ReactNode;
  /** What the agent does without asking. */
  alone: string[];
  /** What it still asks for. */
  asks: string[];
}

export interface AutonomyControlProps {
  title?: string;
  description?: ReactNode;
  /** From least to most freedom. */
  levels: AutonomyLevel[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  locked?: boolean;
  /** Requires explicit confirmation before switching to the highest autonomy level. */
  onConfirmHigh?: (levelId: string) => boolean | void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** How freely an agent may act, spelled out as what it does alone and what it asks for. */
export function AutonomyControl({
  title = "Autonomy", description, levels, value, defaultValue = levels[0]?.id ?? "", onChange,
  locked = false, onConfirmHigh, headingLevel = 3, className,
}: AutonomyControlProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);
  const [pendingHighId, setPendingHighId] = useState<string | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const level = levels.find((other) => other.id === selected);
  const highestId = levels.length > 1 ? levels.at(-1)?.id : undefined;

  const handleSelect = (nextId: string) => {
    if (locked) return;
    if (onConfirmHigh && nextId === highestId && nextId !== selected) {
      setPendingHighId(nextId);
      return;
    }
    setSelected(nextId);
  };

  const confirmHigh = () => {
    if (!pendingHighId) return;
    const res = onConfirmHigh?.(pendingHighId);
    if (res !== false) setSelected(pendingHighId);
    setPendingHighId(null);
  };

  const list = (label: string, items: string[]) => (
    <div>
      <p className="cf-muted">{label}</p>
      {items.length === 0 ? <p>Nothing</p> : <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>}
    </div>
  );
  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <div className="cf-int-head">
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {locked && <Badge>Locked</Badge>}
          </div>
          {description && <p className="cf-muted" style={{ margin: 0 }}>{description}</p>}
        </div>
        <SegmentedControl
          aria-label={title}
          value={selected}
          onChange={handleSelect}
          options={levels.map(({ id, label }) => ({ value: id, label, disabled: locked }))}
        />
      </header>
      {pendingHighId && (
        <div className="cf-card-body cf-int-head" role="alert">
          <span>Enable highest autonomy ({levels.find((l) => l.id === pendingHighId)?.label})?</span>
          <Button size="sm" variant="ghost" onClick={() => setPendingHighId(null)}>Cancel</Button>
          <Button size="sm" variant="danger" onClick={confirmHigh}>Confirm</Button>
        </div>
      )}
      {level && (
        <div className="cf-card-body cf-autonomy" aria-live="polite">
          {level.description && <p className="cf-muted" style={{ gridColumn: "1 / -1", margin: 0 }}>{level.description}</p>}
          {list("Does alone", level.alone)}
          {list("Asks first", level.asks)}
        </div>
      )}
    </section>
  );
}

export interface HelpRequestProps {
  title?: string;
  /** Alias for `title`. */
  topic?: string;
  agent: string;
  /** Who the agent was talking to. */
  person?: string;
  /** Alias for `person`. */
  customer?: string;
  /** Why it stopped. */
  reason: ReactNode;
  ticket?: string;
  channel?: string;
  agents?: string[];
  suggestions?: string[];
  allowCustom?: boolean;
  urgent?: boolean;
  /** Epoch milliseconds. */
  waitingSince?: number;
  /** The end of the conversation, oldest first. */
  messages?: { id: string; from: string; text: string }[];
  /** Who has taken over. */
  owner?: string | null;
  /** If the promise rejects, an error is shown. */
  onTake?: () => void | Promise<unknown>;
  /** Gives the conversation back to the agent. */
  onReturn?: () => void | Promise<unknown>;
  onReply?: (reply: string) => void;
  onDismiss?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A conversation an agent could not finish, with enough of it to take over. */
export function HelpRequest({
  title, topic, agent, person, customer, reason, ticket, channel, agents = [],
  suggestions = [], allowCustom = false, urgent = false,
  waitingSince, messages = [], owner = null, onTake, onReturn, onReply, onDismiss,
  headingLevel = 3, className,
}: HelpRequestProps) {
  const { busy, failed, run } = useAction();
  const [customDraft, setCustomDraft] = useState("");
  const resolvedPerson = person ?? customer ?? "Customer";
  const resolvedTitle = title ?? topic ?? "Needs assistance";
  const now = useNow(!owner && waitingSince !== undefined);
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const action = owner ? onReturn : onTake;
  return (
    <article
      ref={root}
      tabIndex={-1}
      aria-labelledby={titleId}
      data-urgent={urgent || undefined}
      className={cx("cf-run-card cf-approval", className)}
    >
      <header className="cf-approval-head">
        <Avatar name={resolvedPerson} decorative />
        <div>
          <Heading id={titleId} className="cf-card-title">{resolvedTitle}</Heading>
          <p className="cf-muted">
            {resolvedPerson}, handed over by {agent}
            {channel ? ` · ${channel}` : ""}
            {ticket ? ` · #${ticket}` : ""}
            {agents.length > 0 ? ` · Team: ${agents.join(", ")}` : ""}
          </p>
        </div>
        <span role="status" className="cf-fold-actions">
          {urgent && <Badge tone="danger">Urgent</Badge>}
          <Badge tone={owner ? "success" : "warning"}>{owner ? `With ${owner}` : "Needs a person"}</Badge>
        </span>
      </header>
      <p className="cf-approval-reason">{reason}</p>
      {messages.length > 0 && (
        <ol className="cf-approval-preview cf-excerpt" aria-label="Last messages">
          {messages.map((message) => <li key={message.id}><span className="cf-muted">{message.from}</span><span>{message.text}</span></li>)}
        </ol>
      )}
      {suggestions.length > 0 && (
        <div className="cf-fold-actions" role="group" aria-label="Suggested replies">
          {suggestions.map((s) => (
            <Button key={s} size="sm" variant="secondary" onClick={() => onReply?.(s)}>{s}</Button>
          ))}
        </div>
      )}
      {allowCustom && onReply && (
        <form
          className="cf-time-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!customDraft.trim()) return;
            onReply(customDraft.trim());
            setCustomDraft("");
          }}
        >
          <div className="cf-input">
            <input
              type="text"
              aria-label="Custom guidance"
              placeholder="Write a reply or guidance…"
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
            />
          </div>
          <Button size="sm" variant="primary" type="submit" disabled={!customDraft.trim()}>Send</Button>
        </form>
      )}
      {failed && <p className="cf-error-text" role="alert">That did not work. Try again.</p>}
      {(action || waitingSince !== undefined || onDismiss) && (
        <footer className="cf-approval-foot">
          {!owner && waitingSince !== undefined && now !== null && <span className="cf-time">Waiting {formatDuration(Math.max(0, Math.floor((now - waitingSince) / 1000) * 1000))}</span>}
          {onDismiss && <Button variant="ghost" onClick={onDismiss}>Dismiss</Button>}
          {action && (
            <Button
              variant={owner ? "secondary" : "primary"} loading={busy}
              onClick={() => {
                root.current?.focus();
                void run(action);
              }}
            >
              {owner ? `Return to ${agent}` : "Take over"}
            </Button>
          )}
        </footer>
      )}
    </article>
  );
}

/** Alias for `HelpRequest`. */
export const HumanHandoff = HelpRequest;
export type HumanHandoffProps = HelpRequestProps;
