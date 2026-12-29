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
}

/** Either one of the options or the person's own words. */
export type DecisionAnswer = { optionId: string } | { text: string };

export interface DecisionCardProps {
  question: string;
  agent: string;
  context?: ReactNode;
  options: DecisionOption[];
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
  question, agent, context, options, allowOther = false, answer, defaultAnswer = null, onAnswer, headingLevel = 3, className,
}: DecisionCardProps) {
  const [given, setGiven] = useControlled<DecisionAnswer | null>(answer, defaultAnswer, (next) => next && onAnswer?.(next));
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState("");
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const other = choice === options.length;
  const ready = choice !== null && (!other || text.trim() !== "");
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
          <p className="cf-muted">Asked by {agent}</p>
        </div>
        <span role="status">{given ? <Badge tone="success" icon={<CheckIcon />}>Answered</Badge> : <Badge tone="warning">Needs an answer</Badge>}</span>
      </header>
      {given ? (
        <p className="cf-approval-reason">{"text" in given ? given.text : options.find((option) => option.id === given.optionId)?.label}</p>
      ) : (
        <form className="cf-decision" onSubmit={submit}>
          {context && <p className="cf-approval-reason">{context}</p>}
          <div role="radiogroup" aria-labelledby={`${id}-title`} className="cf-options">
            {options.map((option, index) => (
              <label key={option.id} className="cf-option">
                <input type="radio" name={id} checked={choice === index} onChange={() => setChoice(index)} />
                <span className="cf-fold-text">
                  <span>{option.label}</span>
                  {option.detail && <span className="cf-muted">{option.detail}</span>}
                </span>
                {option.recommended && <Badge>Suggested</Badge>}
              </label>
            ))}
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

export type PermissionState =
  | { status: "pending" | "denied" | "revoked" }
  | { status: "granted"; scopeIds: string[]; /** Epoch milliseconds, or null for no end. */ until: number | null };

export interface PermissionRequestProps {
  agent: string;
  /** What access is asked for: "the Billing mailbox". */
  resource: string;
  reason?: ReactNode;
  scopes: PermissionScope[];
  /** Choices for how long. Null has no end. The first is preselected. */
  durations?: { label: string; ms: number | null }[];
  value?: PermissionState;
  defaultValue?: PermissionState;
  /** Your server has to enforce the scopes and the end time. This card only shows them. */
  onChange?: (state: PermissionState) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const defaultDurations = [
  { label: "1 hour", ms: 3_600_000 },
  { label: "1 day", ms: 86_400_000 },
  { label: "Until I end it", ms: null },
];

/** Access for an agent, narrowed to what it needs and for how long. It can be ended at any time. */
export function PermissionRequest({
  agent, resource, reason, scopes, durations = defaultDurations, value, defaultValue = { status: "pending" }, onChange,
  headingLevel = 3, className,
}: PermissionRequestProps) {
  const [state, setState] = useControlled(value, defaultValue, onChange);
  const [picked, setPicked] = useState(() => scopes.filter((scope) => scope.required).map((scope) => scope.id));
  const [duration, setDuration] = useState("0");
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
    change({ status: "granted", scopeIds: picked, until: ms === null ? null : Date.now() + ms });
  };
  const granted = state.status === "granted" && !ended;
  return (
    <article ref={root} tabIndex={-1} aria-labelledby={titleId} className={cx("cf-run-card cf-approval", className)}>
      <header className="cf-approval-head">
        <Avatar name={agent} kind="agent" decorative />
        <div>
          <Heading id={titleId} className="cf-card-title">Access to {resource}</Heading>
          <p className="cf-muted">{agent}</p>
        </div>
        <span role="status">
          {state.status === "pending" ? <Badge tone="warning">Requested</Badge>
            : granted ? <Badge tone="success" icon={<CheckIcon />}>Allowed</Badge>
            : <Badge icon={<CloseIcon />}>{state.status === "denied" ? "Denied" : "Ended"}</Badge>}
        </span>
      </header>
      {state.status === "pending" && (
        <>
          {reason && <p className="cf-approval-reason">{reason}</p>}
          <div role="group" aria-label="What it may do" className="cf-options">
            {scopes.map((scope) => (
              <Checkbox
                key={scope.id} label={scope.label} description={scope.required ? <>{scope.detail} Required.</> : scope.detail}
                checked={picked.includes(scope.id)} disabled={scope.required}
                onChange={(checked) => setPicked(checked ? [...picked, scope.id] : picked.filter((other) => other !== scope.id))}
              />
            ))}
          </div>
          <Select label="For how long" value={duration} onChange={(next) => setDuration(next ?? "0")} options={durations.map(({ label }, index) => ({ value: String(index), label }))} />
          <footer className="cf-approval-foot">
            <Button onClick={() => change({ status: "denied" })}>Deny</Button>
            <Button variant="primary" disabled={picked.length === 0} onClick={grant}>Allow</Button>
          </footer>
        </>
      )}
      {granted && (
        <>
          <ul className="cf-checks">
            {scopes.filter((scope) => state.scopeIds.includes(scope.id)).map((scope) => <li key={scope.id}><CheckIcon />{scope.label}</li>)}
          </ul>
          <footer className="cf-approval-foot">
            <span className="cf-time">{until === null ? "No end set" : now !== null && `Ends in ${formatDuration(Math.ceil((until - now) / 1000) * 1000)}`}</span>
            <Button onClick={() => change({ status: "revoked" })}>End access</Button>
          </footer>
        </>
      )}
    </article>
  );
}

export interface AutonomyLevel {
  id: string;
  label: string;
  /** What the agent does without asking. */
  alone: string[];
  /** What it still asks for. */
  asks: string[];
}

export interface AutonomyControlProps {
  title?: string;
  /** From least to most freedom. */
  levels: AutonomyLevel[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** How freely an agent may act, spelled out as what it does alone and what it asks for. */
export function AutonomyControl({
  title = "Autonomy", levels, value, defaultValue = levels[0]?.id ?? "", onChange, headingLevel = 3, className,
}: AutonomyControlProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const level = levels.find((other) => other.id === selected);
  const list = (label: string, items: string[]) => (
    <div>
      <p className="cf-muted">{label}</p>
      {items.length === 0 ? <p>Nothing</p> : <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>}
    </div>
  );
  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <SegmentedControl aria-label={title} value={selected} onChange={setSelected} options={levels.map(({ id, label }) => ({ value: id, label }))} />
      </header>
      {level && <div className="cf-card-body cf-autonomy" aria-live="polite">{list("Does alone", level.alone)}{list("Asks first", level.asks)}</div>}
    </section>
  );
}

export interface HelpRequestProps {
  title: string;
  agent: string;
  /** Who the agent was talking to. */
  person: string;
  /** Why it stopped. */
  reason: ReactNode;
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
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A conversation an agent could not finish, with enough of it to take over. */
export function HelpRequest({
  title, agent, person, reason, waitingSince, messages = [], owner = null, onTake, onReturn, headingLevel = 3, className,
}: HelpRequestProps) {
  const { busy, failed, run } = useAction();
  const now = useNow(!owner && waitingSince !== undefined);
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const action = owner ? onReturn : onTake;
  return (
    <article ref={root} tabIndex={-1} aria-labelledby={titleId} className={cx("cf-run-card cf-approval", className)}>
      <header className="cf-approval-head">
        <Avatar name={person} decorative />
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <p className="cf-muted">{person}, handed over by {agent}</p>
        </div>
        <span role="status"><Badge tone={owner ? "success" : "warning"}>{owner ? `With ${owner}` : "Needs a person"}</Badge></span>
      </header>
      <p className="cf-approval-reason">{reason}</p>
      {messages.length > 0 && (
        <ol className="cf-approval-preview cf-excerpt" aria-label="Last messages">
          {messages.map((message) => <li key={message.id}><span className="cf-muted">{message.from}</span><span>{message.text}</span></li>)}
        </ol>
      )}
      {failed && <p className="cf-error-text" role="alert">That did not work. Try again.</p>}
      {(action || waitingSince !== undefined) && (
        <footer className="cf-approval-foot">
          {!owner && waitingSince !== undefined && now !== null && <span className="cf-time">Waiting {formatDuration(Math.max(0, Math.floor((now - waitingSince) / 1000) * 1000))}</span>}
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
