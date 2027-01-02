"use client";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, ChevronDownIcon, CopyIcon } from "../lib/icons.js";
import { formatDuration, statusTone, type RunStatus } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Badge, Spinner } from "./status.js";

export interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  lineNumbers?: boolean;
  /** Alias for `lineNumbers`. */
  showLineNumbers?: boolean;
  highlightLines?: number[];
  wrap?: boolean;
  maxHeight?: number | string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  onCopy?: (code: string) => void;
  className?: string;
}

/** Read-only code view with optional line numbers, line highlights, collapse and copy button. */
export function CodeBlock({
  code, language, filename, lineNumbers, showLineNumbers, highlightLines = [],
  wrap = false, maxHeight, collapsible = false, defaultCollapsed = false, onCopy, className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const showNums = showLineNumbers ?? lineNumbers ?? true;
  const lines = code.replace(/\n$/, "").split("\n");

  const copy = () => {
    void navigator.clipboard?.writeText(code);
    onCopy?.(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <figure className={cx("cf-card cf-codeblock", className)}>
      <figcaption className="cf-codeblock-head">
        <span className="cf-muted">{filename ?? language ?? "Code"}</span>
        <div className="cf-fold-actions">
          {collapsible && (
            <Button size="sm" variant="ghost" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? `Expand (${lines.length} lines)` : "Collapse"}
            </Button>
          )}
          <Button size="sm" variant="ghost" icon={copied ? <CheckIcon /> : <CopyIcon />} onClick={copy}>
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </figcaption>
      {!collapsed && (
        <pre
          className="cf-codeblock-pre"
          data-wrap={wrap || undefined}
          style={maxHeight !== undefined ? { maxHeight, overflowY: "auto" } : undefined}
        >
          <code>
            {lines.map((line, idx) => {
              const num = idx + 1;
              return (
                <span key={num} className="cf-code-line" data-highlight={highlightLines.includes(num) || undefined}>
                  {showNums && <span className="cf-code-num" aria-hidden="true">{num}</span>}
                  <span>{line || " "}</span>
                </span>
              );
            })}
          </code>
        </pre>
      )}
    </figure>
  );
}

export interface ThinkingPhase {
  id: string;
  label: string;
  status: RunStatus;
  detail?: ReactNode;
}

export interface ThinkingIndicatorProps {
  label?: string;
  elapsedMs?: number;
  phases?: ThinkingPhase[];
  sources?: { title: string; detail?: string }[];
  expanded?: boolean;
  className?: string;
}

/** Compact or expandable reasoning indicator with phase list and consulted sources. */
export function ThinkingIndicator({
  label = "Thinking", elapsedMs, phases = [], sources = [], expanded = false, className,
}: ThinkingIndicatorProps) {
  const [open, setOpen] = useState(expanded);
  const hasDetails = phases.length > 0 || sources.length > 0;

  return (
    <div className={cx("cf-thinking", className)}>
      <div className="cf-thinking-head">
        <Spinner size={14} label={label} />
        <span className="cf-thinking-label">{label}</span>
        {elapsedMs !== undefined && <span className="cf-time">{formatDuration(elapsedMs)}</span>}
        {hasDetails && (
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
            Details <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
          </Button>
        )}
      </div>
      {open && hasDetails && (
        <div className="cf-thinking-body">
          {phases.length > 0 && (
            <ul className="cf-thinking-phases">
              {phases.map((phase) => (
                <li key={phase.id} data-tone={statusTone[phase.status]}>
                  <span className="cf-dot" data-live={phase.status === "running" || undefined} aria-hidden="true" />
                  <span>{phase.label}</span>
                  {phase.detail && <span className="cf-muted">{phase.detail}</span>}
                </li>
              ))}
            </ul>
          )}
          {sources.length > 0 && (
            <div className="cf-thinking-sources">
              <span className="cf-muted">Sources:</span>
              {sources.map((s) => <Badge key={s.title}>{s.title}</Badge>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface ReasoningSummaryProps {
  durationMs: number;
  models: { name: string; share?: string }[];
  sources: { title: string; count?: number }[];
  stepsCount?: number;
  className?: string;
}

/** Post-answer disclosure summarizing time, models and sources consulted. */
export function ReasoningSummary({ durationMs, models, sources, stepsCount, className }: ReasoningSummaryProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cx("cf-card cf-reasoning", className)}>
      <button type="button" className="cf-setup-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>Reasoned for {formatDuration(durationMs)}{stepsCount !== undefined ? ` across ${stepsCount} steps` : ""}</span>
        <ChevronDownIcon className={open ? "cf-rot-180" : undefined} />
      </button>
      {open && (
        <div className="cf-card-body cf-reasoning-body">
          <div>
            <span className="cf-muted">Models</span>
            <ul>{models.map((m) => <li key={m.name}>{m.name}{m.share ? ` (${m.share})` : ""}</li>)}</ul>
          </div>
          <div>
            <span className="cf-muted">Sources</span>
            <ul>{sources.map((s) => <li key={s.title}>{s.title}{s.count !== undefined ? ` · ${s.count}` : ""}</li>)}</ul>
          </div>
        </div>
      )}
    </div>
  );
}

export interface MessageActionsProps {
  onCopy?: () => void;
  onRegenerate?: () => void;
  rating?: "up" | "down" | null;
  onRate?: (next: "up" | "down" | null) => void;
  speaking?: boolean;
  onSpeakToggle?: () => void;
  className?: string;
}

/** Action bar beneath an assistant message: copy, regenerate, rate and read aloud. */
export function MessageActions({ onCopy, onRegenerate, rating = null, onRate, speaking, onSpeakToggle, className }: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="toolbar" aria-label="Message actions" className={cx("cf-msg-actions", className)}>
      {onCopy && (
        <IconButton
          size="sm"
          tooltip={false}
          label={copied ? "Copied" : "Copy message"}
          icon={copied ? <CheckIcon /> : <CopyIcon />}
          onClick={() => {
            onCopy();
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        />
      )}
      {onRegenerate && <Button size="sm" variant="ghost" onClick={onRegenerate}>Regenerate</Button>}
      {onRate && (
        <>
          <Button size="sm" variant="ghost" aria-pressed={rating === "up"} aria-label="Good answer" onClick={() => onRate(rating === "up" ? null : "up")}>👍</Button>
          <Button size="sm" variant="ghost" aria-pressed={rating === "down"} aria-label="Poor answer" onClick={() => onRate(rating === "down" ? null : "down")}>👎</Button>
        </>
      )}
      {onSpeakToggle && (
        <Button size="sm" variant="ghost" aria-pressed={Boolean(speaking)} onClick={onSpeakToggle}>
          {speaking ? "Stop reading" : "Read aloud"}
        </Button>
      )}
    </div>
  );
}

export interface StreamCitation {
  id?: string;
  title: string;
  href?: string;
}

export interface StreamControlsProps {
  status: "streaming" | "paused" | "done" | "stopped" | "failed";
  onPause?: () => void;
  onResume?: () => void;
  onStop?: () => void;
  onRetry?: () => void;
  onContinue?: () => void;
  onRegenerate?: () => void;
  className?: string;
}

/** Stream lifecycle buttons for streaming, paused, completed or failed turns. */
export function StreamControls({
  status, onPause, onResume, onStop, onRetry, onContinue, onRegenerate, className,
}: StreamControlsProps) {
  return (
    <div className={cx("cf-fold-actions", className)} role="group" aria-label="Run controls">
      {status === "streaming" && onPause && <Button size="sm" variant="secondary" onClick={onPause}>Pause</Button>}
      {status === "paused" && onResume && <Button size="sm" variant="primary" onClick={onResume}>Resume</Button>}
      {(status === "streaming" || status === "paused") && onStop && <Button size="sm" variant="ghost" onClick={onStop}>Stop</Button>}
      {(status === "stopped" || status === "failed") && onRetry && <Button size="sm" variant="primary" onClick={onRetry}>Retry</Button>}
      {(status === "stopped" || status === "paused") && onContinue && <Button size="sm" variant="secondary" onClick={onContinue}>Continue</Button>}
      {status === "done" && onRegenerate && <Button size="sm" variant="ghost" onClick={onRegenerate}>Regenerate</Button>}
    </div>
  );
}

export interface ResponseStreamProps {
  text: string;
  status?: "streaming" | "paused" | "done" | "stopped" | "failed";
  streaming?: boolean;
  speed?: number | string;
  error?: ReactNode;
  steer?: string;
  steers?: string[];
  bends?: string[];
  agent?: string;
  citations?: StreamCitation[];
  queuedNotes?: string[];
  onPause?: () => void;
  onResume?: () => void;
  onStop?: () => void;
  onRetry?: () => void;
  onCopy?: (text: string) => void;
  onRegenerate?: () => void;
  onContinue?: () => void;
  onQueue?: (note: string) => void;
  onSteer?: (note: string) => void;
  className?: string;
}

/** Streaming answer lifecycle with pause, resume, stop, retry, steering and queued follow-up guidance. */
export function ResponseStream({
  text, status: statusProp, streaming, speed, error, steer, steers = [], bends = [], agent, citations = [],
  queuedNotes = [], onPause, onResume, onStop, onRetry, onCopy, onRegenerate, onContinue, onQueue, onSteer, className,
}: ResponseStreamProps) {
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const id = useId();
  const status = statusProp ?? (error ? "failed" : streaming ? "streaming" : "done");
  const badgeTone = status === "failed" ? "danger" : status === "done" ? "success" : status === "paused" ? "warning" : "accent";
  const label = { streaming: "Streaming", paused: "Paused", done: "Complete", stopped: "Stopped", failed: "Failed" }[status];
  const allNotes = [...queuedNotes, ...(steer ? [steer] : []), ...steers, ...bends];
  const steerHandler = onQueue ?? onSteer;
  const speedText = typeof speed === "number" ? `${speed} tok/s` : speed;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim() || !steerHandler) return;
    steerHandler(draft.trim());
    setDraft("");
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={`${id}-status`}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <span id={`${id}-status`} role="status"><Badge tone={badgeTone}>{label}</Badge></span>
          {agent && <span className="cf-muted">{agent}</span>}
          {speedText && <span className="cf-time">{speedText}</span>}
        </div>
        <div className="cf-fold-actions">
          {onCopy && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(text);
                onCopy(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
          <StreamControls
            status={status}
            onPause={onPause}
            onResume={onResume}
            onStop={onStop}
            onRetry={onRetry}
            onContinue={onContinue}
            onRegenerate={onRegenerate}
          />
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        <p className="cf-answer-text" aria-busy={status === "streaming"}>
          {text}
          {status === "streaming" && <span className="cf-caret" aria-hidden="true" />}
        </p>
        {error && <p className="cf-error" role="alert">{error}</p>}
        {citations.length > 0 && (
          <div className="cf-thinking-sources" aria-label="Citations">
            <span className="cf-muted">Sources:</span>
            {citations.map((c, idx) => (
              c.href
                ? <a key={c.id ?? idx} className="cf-link cf-time" href={c.href}>{c.title}</a>
                : <Badge key={c.id ?? idx}>{c.title}</Badge>
            ))}
          </div>
        )}
        {allNotes.length > 0 && (
          <ul className="cf-queue-notes" aria-label="Queued guidance">
            {allNotes.map((note, idx) => <li key={idx}><Badge>Queued</Badge><span>{note}</span></li>)}
          </ul>
        )}
        {steerHandler && (status === "streaming" || status === "paused") && (
          <form className="cf-time-row" onSubmit={submit}>
            <div className="cf-input">
              <input type="text" aria-label="Queue follow-up guidance" placeholder="Queue guidance for the next step…" value={draft} onChange={(e) => setDraft(e.target.value)} />
            </div>
            <Button size="sm" type="submit" disabled={!draft.trim()}>Queue</Button>
          </form>
        )}
      </div>
    </section>
  );
}
