"use client";
import { Menu } from "@base-ui/react/menu";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon, PlayIcon, RotateIcon, ShieldIcon, StopIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import { Button, IconButton } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Badge, Kbd } from "./status.js";

export type RunControlsStatus = "idle" | "running" | "stopped" | "done" | "failed";
export type RunMode = "chat" | "act";
export type RunPermission = "ask" | "edits" | "full";

export interface RunSteerNote {
  at: number;
  text: string;
}

export interface RunQueuedMessage {
  id: string;
  text: string;
}

export interface RunControlsProps {
  status?: RunControlsStatus;
  agent?: { id: string; name: string };
  /** Prompt that started the current run. Without it, shows a quiet start state. */
  prompt?: string;
  /** Answer text streamed so far. */
  answer?: string;
  /** Steering notes inserted into the answer at character offset `at`. */
  steers?: RunSteerNote[];
  /** Messages queued to run after the current turn finishes. */
  queue?: RunQueuedMessage[];
  mode?: RunMode;
  defaultMode?: RunMode;
  onModeChange?: (mode: RunMode) => void;
  permission?: RunPermission;
  defaultPermission?: RunPermission;
  onPermissionChange?: (permission: RunPermission) => void;
  /** Share of context window in use, 0 to 1. Turns warning tone from 0.8. */
  context?: number;
  /** Elapsed duration in seconds, shown as "Done in m:ss". */
  took?: number;
  onSend?: (text: string) => void;
  onSteer?: (text: string) => void;
  onQueue?: (text: string) => void;
  onUnqueue?: (id: string) => void;
  onStop?: () => void;
  onResume?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  placeholder?: string;
  className?: string;
}

const PERMISSIONS: { id: RunPermission; label: string; description: string }[] = [
  { id: "ask", label: "Ask first", description: "Confirm before edits or commands" },
  { id: "edits", label: "Auto-approve edits", description: "Edit files without asking" },
  { id: "full", label: "Full access", description: "Run commands and edits freely" },
];

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  try {
    const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, opts?: { granularity: string }) => { segment: (s: string) => Iterable<{ isWordLike?: boolean }> } }).Segmenter;
    if (Segmenter) {
      const segmenter = new Segmenter(undefined, { granularity: "word" });
      let count = 0;
      for (const seg of segmenter.segment(trimmed)) {
        if (seg.isWordLike) count++;
      }
      return count;
    }
  } catch {
    // Fallback below.
  }
  return trimmed.split(/\s+/).length;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function renderSegmentedAnswer(answer: string, steers: RunSteerNote[]): ReactNode[] {
  if (!steers.length) return answer ? [<span key="t-0">{answer}</span>] : [];
  const sorted = [...steers]
    .map((s, idx) => ({ ...s, idx, at: Math.max(0, Math.min(answer.length, Math.round(s.at))) }))
    .sort((a, b) => a.at - b.at || a.idx - b.idx);

  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const note of sorted) {
    if (note.at > cursor) {
      nodes.push(<span key={`seg-${cursor}-${note.at}`}>{answer.slice(cursor, note.at)}</span>);
      cursor = note.at;
    }
    nodes.push(
      <span key={`steer-${note.idx}-${note.at}`} className="cf-rc-steer">
        <span className="cf-rc-steer-tag">Steer</span>
        <span className="cf-rc-steer-text">{note.text}</span>
      </span>,
    );
  }
  if (cursor < answer.length) {
    nodes.push(<span key={`seg-end-${cursor}`}>{answer.slice(cursor)}</span>);
  }
  return nodes;
}

/** Agent run panel paired with stop, resume, retry, steer, queue, Chat/Act mode, and permission controls. */
export function RunControls({
  status = "idle",
  agent = { id: "agent", name: "Agent" },
  prompt,
  answer = "",
  steers = [],
  queue = [],
  mode,
  defaultMode = "act",
  onModeChange,
  permission,
  defaultPermission = "ask",
  onPermissionChange,
  context,
  took,
  onSend,
  onSteer,
  onQueue,
  onUnqueue,
  onStop,
  onResume,
  onRetry,
  onDismiss,
  placeholder,
  className,
}: RunControlsProps) {
  const fieldId = useId();
  const hintId = useId();
  const [currentMode, setCurrentMode] = useControlled<RunMode>(mode, defaultMode, onModeChange);
  const [currentPermission, setCurrentPermission] = useControlled<RunPermission>(
    permission,
    defaultPermission,
    onPermissionChange,
  );
  const [draft, setDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const running = status === "running";
  const words = useMemo(() => countWords(answer), [answer]);

  // Auto-scroll run panel to bottom while streaming.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !running) return;
    el.scrollTop = el.scrollHeight;
  }, [answer, steers.length, running]);

  const statusLine =
    status === "running"
      ? "Writing…"
      : status === "stopped"
        ? `Stopped at ${words} ${words === 1 ? "word" : "words"}`
        : status === "done"
          ? took !== undefined
            ? `Done in ${formatClock(took)}`
            : "Done"
          : status === "failed"
            ? "Run failed"
            : "Ready";

  // Announce status and queue count changes only — never streamed words.
  const announcement = useMemo(() => {
    const parts: string[] = [];
    if (status !== "idle") parts.push(statusLine);
    if (queue.length > 0) parts.push(`${queue.length} queued ${queue.length === 1 ? "message" : "messages"}`);
    return parts.join(". ");
  }, [status, statusLine, queue.length]);

  const permInfo = PERMISSIONS.find((p) => p.id === currentPermission) ?? PERMISSIONS[0]!;
  const clampedContext = context !== undefined ? Math.max(0, Math.min(1, context)) : undefined;
  const contextPct = clampedContext !== undefined ? Math.round(clampedContext * 100) : undefined;
  const contextWarn = clampedContext !== undefined && clampedContext >= 0.8;

  const submitPrimary = () => {
    const text = draft.trim();
    if (!text) return;
    if (running) {
      if (onSteer) {
        onSteer(text);
        setDraft("");
      } else if (onQueue) {
        onQueue(text);
        setDraft("");
      }
    } else if (onSend) {
      onSend(text);
      setDraft("");
    }
  };

  const submitQueue = () => {
    const text = draft.trim();
    if (!text || !onQueue) return;
    onQueue(text);
    setDraft("");
  };

  const handleRootKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      if (menuOpen) return;
      if (running && onStop) {
        event.preventDefault();
        onStop();
      }
    }
  };

  const handleFieldKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter") {
      if (event.shiftKey) return;
      if (event.altKey && running) {
        event.preventDefault();
        submitQueue();
        return;
      }
      event.preventDefault();
      submitPrimary();
    }
  };

  const fieldLabel = running ? `Steer or queue a message for ${agent.name}` : `Message ${agent.name}`;
  const fieldPlaceholder =
    placeholder ?? (running ? "Steer mid-answer, or ⌥Enter to queue…" : `Ask ${agent.name}…`);
  const hintText = running
    ? "Enter steers now, Option+Enter queues, Shift+Enter adds a line, Escape stops."
    : "Enter sends, Shift+Enter adds a line.";

  const statusTone =
    status === "running"
      ? "accent"
      : status === "done"
        ? "success"
        : status === "failed"
          ? "danger"
          : status === "stopped"
            ? "warning"
            : "neutral";

  return (
    <section
      className={cx("cf-rc", className)}
      data-status={status}
      onKeyDown={handleRootKeyDown}
    >
      <div className="cf-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* White fixed-height run panel */}
      <div className="cf-rc-panel">
        <header className="cf-rc-panel-head">
          <div className="cf-rc-agent">
            <PixelMark seed={agent.id} working={running} size={15} />
            <span className="cf-rc-agent-name" title={agent.name}>{agent.name}</span>
          </div>
          <div className="cf-rc-panel-meta">
            <Badge tone={statusTone} dot={running ? "live" : undefined}>
              {statusLine}
            </Badge>
            {status === "stopped" && onResume && (
              <Button size="sm" variant="secondary" icon={<PlayIcon />} onClick={onResume}>
                Resume
              </Button>
            )}
            {(status === "failed" || status === "stopped") && onRetry && (
              <Button size="sm" variant="ghost" icon={<RotateIcon />} onClick={onRetry}>
                Retry
              </Button>
            )}
            {(status === "failed" || status === "done" || status === "stopped") && onDismiss && (
              <IconButton label="Dismiss run" size="sm" variant="ghost" icon={<CloseIcon />} onClick={onDismiss} />
            )}
          </div>
        </header>

        <div
          ref={scrollRef}
          className="cf-rc-scroll"
          tabIndex={0}
          role="region"
          aria-label="Current run output"
        >
          {!prompt && !answer ? (
            <p className="cf-muted cf-rc-quiet">
              Send a prompt to start {agent.name}. Switch between Chat and Act below.
            </p>
          ) : (
            <div className="cf-rc-turn">
              {prompt && (
                <div className="cf-rc-prompt">
                  <span className="cf-rc-prompt-bubble">{prompt}</span>
                </div>
              )}
              {(answer || running || steers.length > 0) && (
                <div className="cf-rc-answer">
                  {renderSegmentedAnswer(answer, steers)}
                  {running && <span className="cf-rc-caret" aria-hidden="true" />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Queued messages on the grey tray */}
      {queue.length > 0 && (
        <div className="cf-rc-queue" role="region" aria-label="Queued messages">
          <div className="cf-rc-queue-head">
            <span className="cf-muted">Queued ({queue.length})</span>
          </div>
          <ul className="cf-rc-queue-list">
            {queue.map((item) => (
              <li key={item.id} className="cf-rc-queue-item">
                <span className="cf-rc-queue-text">{item.text}</span>
                {onUnqueue && (
                  <IconButton
                    label={`Remove queued message: ${item.text}`}
                    size="sm"
                    variant="ghost"
                    icon={<CloseIcon />}
                    onClick={() => onUnqueue(item.id)}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Composer */}
      <div className="cf-rc-composer">
        <label htmlFor={fieldId} className="cf-sr-only">
          {fieldLabel}
        </label>
        <span id={hintId} className="cf-sr-only">
          {hintText}
        </span>
        <textarea
          id={fieldId}
          className="cf-rc-textarea"
          rows={2}
          value={draft}
          placeholder={fieldPlaceholder}
          aria-describedby={hintId}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleFieldKeyDown}
        />

        <div className="cf-rc-toolbar">
          <div className="cf-rc-toolbar-start">
            <SegmentedControl
              aria-label="Run mode"
              value={currentMode}
              onChange={(val) => setCurrentMode(val as RunMode)}
              options={[
                { value: "chat", label: "Chat" },
                { value: "act", label: "Act" },
              ]}
            />

            {currentMode === "act" && (
              <Menu.Root open={menuOpen} onOpenChange={setMenuOpen}>
                <Menu.Trigger
                  className="cf-button cf-rc-perm-trigger"
                  data-variant="ghost"
                  data-size="sm"
                  data-danger={currentPermission === "full" || undefined}
                  aria-label={`Permissions: ${permInfo.label}`}
                >
                  <ShieldIcon />
                  <span className="cf-rc-perm-label">{permInfo.label}</span>
                  <ChevronDownIcon className="cf-rc-perm-caret" />
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Positioner className="cf-positioner" side="top" align="start" sideOffset={6}>
                    <Menu.Popup className="cf-popup cf-menu cf-rc-perm-menu">
                      <Menu.RadioGroup
                        value={currentPermission}
                        onValueChange={(val) => setCurrentPermission(val as RunPermission)}
                      >
                        {PERMISSIONS.map((perm) => (
                          <Menu.RadioItem
                            key={perm.id}
                            value={perm.id}
                            className="cf-menu-item"
                            data-destructive={perm.id === "full" || undefined}
                          >
                            <span className="cf-rc-perm-option">
                              <span className="cf-menu-text">{perm.label}</span>
                              <span className="cf-muted">{perm.description}</span>
                            </span>
                            <Menu.RadioItemIndicator className="cf-menu-end">
                              <CheckIcon />
                            </Menu.RadioItemIndicator>
                          </Menu.RadioItem>
                        ))}
                      </Menu.RadioGroup>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            )}

            {clampedContext !== undefined && (
              <span
                className="cf-rc-context"
                data-warn={contextWarn || undefined}
                role="img"
                aria-label={`Context usage: ${contextPct}%`}
                title={`Context usage: ${contextPct}%`}
              >
                <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
                  <circle cx="9" cy="9" r="6.5" fill="none" stroke="var(--cf-line-hover)" strokeWidth="2.2" />
                  <circle
                    className="cf-rc-context-arc"
                    cx="9"
                    cy="9"
                    r="6.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={100 - (contextPct ?? 0)}
                    transform="rotate(-90 9 9)"
                  />
                </svg>
                <span className="cf-rc-context-pct">{contextPct}%</span>
              </span>
            )}
          </div>

          <div className="cf-rc-toolbar-end" key={running ? "running" : "idle"}>
            {running ? (
              <>
                {onQueue && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!draft.trim()}
                    onClick={submitQueue}
                  >
                    Queue
                  </Button>
                )}
                {onSteer && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!draft.trim()}
                    onClick={submitPrimary}
                  >
                    Steer
                  </Button>
                )}
                {onStop && (
                  <Button
                    size="sm"
                    variant="danger"
                    icon={<StopIcon />}
                    onClick={onStop}
                  >
                    <span>Stop</span>
                    <span className="cf-rc-esc-hint" aria-hidden="true">
                      <Kbd keys="esc" />
                    </span>
                  </Button>
                )}
              </>
            ) : (
              <Button
                size="sm"
                variant="primary"
                disabled={!draft.trim() || !onSend}
                onClick={submitPrimary}
              >
                Send
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
