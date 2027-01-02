"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronDownIcon, CloseIcon, PlusIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Popover } from "./overlays.js";
import { Badge } from "./status.js";

export interface SlashCommand {
  command: string;
  description?: string;
}

export interface ChatComposerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onSend: (text: string, files: File[]) => void;
  /** While an answer is written, the send button stops it. */
  running?: boolean;
  onStop?: () => void;
  stopLabel?: string;
  /** Lets files be attached. */
  attachments?: boolean | File[];
  onAttach?: (files: File[]) => void;
  accept?: string;
  slashCommands?: SlashCommand[];
  modelPicker?: ReactNode;
  voice?: boolean;
  onVoiceClick?: () => void;
  maxLength?: number;
  /** Next to the attach button, for example a `ModelPicker`. */
  tools?: ReactNode;
  label?: string;
  placeholder?: string;
  className?: string;
}

/** Where a message is written. Enter sends it and Shift Enter starts a new line. */
export function ChatComposer({
  value, defaultValue = "", onChange, onSend, running = false, onStop, stopLabel = "Stop",
  attachments = false, onAttach, accept, slashCommands = [], modelPicker, voice = false, onVoiceClick,
  maxLength, tools, label = "Message", placeholder = "Ask or give a task", className,
}: ChatComposerProps) {
  const [text, setText] = useControlled(value, defaultValue, onChange);
  const [internalFiles, setInternalFiles] = useState<File[]>([]);
  const files = Array.isArray(attachments) ? attachments : internalFiles;
  const allowAttachments = Boolean(attachments) || Boolean(onAttach);
  const updateFiles = (next: File[]) => {
    if (!Array.isArray(attachments)) setInternalFiles(next);
    onAttach?.(next);
  };
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const overLimit = maxLength !== undefined && text.length > maxLength;
  const ready = !running && !overLimit && (text.trim() !== "" || files.length > 0);
  const normalizedCommands = slashCommands.map((sc) => ({
    ...sc,
    command: sc.command.startsWith("/") ? sc.command : `/${sc.command}`,
  }));
  const matchingCommands = text.startsWith("/") && normalizedCommands.length > 0
    ? normalizedCommands.filter((sc) => sc.command.toLowerCase().startsWith(text.trim().toLowerCase()))
    : [];
  const send = () => {
    if (!ready) return;
    onSend(text.trim(), files);
    setText("");
    updateFiles([]);
    input.current?.focus();
  };
  return (
    <div className={cx("cf-steering cf-composer", className)}>
      <div className="cf-steering-box">
        {files.length > 0 && (
          <ul className="cf-chips" aria-label="Attached files">
            {files.map((file, index) => (
              <li key={`${index}${file.name}`}>
                {file.name}
                <IconButton
                  size="sm" tooltip={false} label={`Remove ${file.name}`} icon={<CloseIcon />}
                  onClick={() => {
                    input.current?.focus();
                    updateFiles(files.filter((_, other) => other !== index));
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        {matchingCommands.length > 0 && (
          <ul className="cf-slash-menu" role="listbox" aria-label="Slash commands">
            {matchingCommands.map((sc) => (
              <li key={sc.command}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    setText(`${sc.command} `);
                    input.current?.focus();
                  }}
                >
                  <code>{sc.command}</code>
                  {sc.description && <span className="cf-muted">{sc.description}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <textarea
          ref={input} rows={2} aria-label={label} placeholder={placeholder} value={text}
          maxLength={maxLength}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter also confirms a word while composing, for example in Japanese.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
        />
        <div className="cf-steering-foot">
          {allowAttachments && (
            <>
              <input
                ref={picker} type="file" multiple hidden accept={accept}
                onChange={(event) => {
                  updateFiles([...files, ...(event.target.files ?? [])]);
                  event.target.value = "";
                }}
              />
              <IconButton size="sm" tooltip={false} label="Attach files" icon={<PlusIcon />} onClick={() => picker.current?.click()} />
            </>
          )}
          {modelPicker}
          {tools}
          {voice && (
            <Button size="sm" variant="ghost" aria-label="Voice input" onClick={onVoiceClick}>Voice</Button>
          )}
          <span className="cf-composer-gap" />
          {maxLength !== undefined && (
            <span className="cf-time">{text.length}/{maxLength}</span>
          )}
          {running && onStop ? (
            <Button
              size="sm"
              onClick={() => {
                input.current?.focus();
                onStop();
              }}
            >
              {stopLabel}
            </Button>
          ) : <Button size="sm" variant="primary" disabled={!ready} onClick={send}>Send</Button>}
        </div>
      </div>
    </div>
  );
}

export interface ModelOption {
  id: string;
  name: string;
  provider?: string;
  /** What it is good at. */
  detail?: string;
  /** Short facts, such as the price or the speed. */
  facts?: string[];
  capabilities?: string[];
  contextWindow?: string | number;
  disabled?: boolean;
}

export interface ModelGroup {
  provider: string;
  models: ModelOption[];
}

export interface ModelPickerProps {
  models?: ModelOption[];
  groups?: ModelGroup[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  searchable?: boolean;
  /** How long the model may think, from least to most. */
  efforts?: { id: string; label: string }[];
  effort?: string;
  /** Alias for `effort`. */
  thinking?: string;
  defaultEffort?: string;
  onEffortChange?: (id: string) => void;
  onThinkingChange?: (id: string) => void;
}

export function ModelPicker({
  models: modelsProp, groups, value, defaultValue, onChange, searchable = false,
  efforts = [], effort, thinking, defaultEffort = efforts[0]?.id ?? "", onEffortChange, onThinkingChange,
}: ModelPickerProps) {
  const flatModels: ModelOption[] = modelsProp
    ?? (groups ? groups.flatMap((g) => g.models.map((m) => ({ ...m, provider: m.provider ?? g.provider }))) : []);
  const [selected, setSelected] = useControlled(value, defaultValue ?? flatModels[0]?.id ?? "", onChange);
  const [level, setLevel] = useControlled(effort ?? thinking, defaultEffort, (next) => {
    onEffortChange?.(next);
    onThinkingChange?.(next);
  });
  const [query, setQuery] = useState("");
  const id = useId();
  const model = flatModels.find((other) => other.id === selected);
  const levelLabel = efforts.find((other) => other.id === level)?.label;
  const text = [model?.name ?? "Choose a model", levelLabel].filter(Boolean).join(", ");
  const filtered = searchable && query.trim()
    ? flatModels.filter((m) =>
      m.name.toLowerCase().includes(query.trim().toLowerCase())
      || Boolean(m.provider?.toLowerCase().includes(query.trim().toLowerCase()))
      || Boolean(m.detail?.toLowerCase().includes(query.trim().toLowerCase())))
    : flatModels;

  const fmtCtx = (cw?: string | number) => (typeof cw === "number" ? `${Math.round(cw / 1000)}K ctx` : cw);

  return (
    <Popover title="Model" side="top" trigger={<Button size="sm" variant="ghost" aria-label={`Model: ${text}`}>{text}<ChevronDownIcon /></Button>}>
      <div className="cf-models">
        {searchable && (
          <div className="cf-input">
            <input
              type="search"
              aria-label="Search models"
              placeholder="Filter models…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        )}
        <div role="radiogroup" aria-label="Model" className="cf-options">
          {filtered.map((option) => (
            <label key={option.id} className="cf-option">
              <input type="radio" name={id} checked={option.id === selected} disabled={option.disabled} onChange={() => setSelected(option.id)} />
              <span className="cf-fold-text">
                <span>
                  {option.name}
                  {option.provider && <span className="cf-muted"> · {option.provider}</span>}
                </span>
                {option.detail && <span className="cf-muted">{option.detail}</span>}
                {(option.facts || option.contextWindow) && (
                  <span className="cf-muted">
                    {[...(option.facts ?? []), ...(option.contextWindow ? [fmtCtx(option.contextWindow)] : [])].join(" · ")}
                  </span>
                )}
                {option.capabilities && option.capabilities.length > 0 && (
                  <span className="cf-fold-actions">
                    {option.capabilities.map((cap) => <Badge key={cap}>{cap}</Badge>)}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
        {efforts.length > 0 && <SegmentedControl aria-label="Thinking" value={level} onChange={setLevel} options={efforts.map((other) => ({ value: other.id, label: other.label }))} />}
      </div>
    </Popover>
  );
}

export interface AnswerSource {
  id: string;
  title: string;
  href?: string;
  /** The passage that supports the answer. */
  quote?: string;
}

export interface SourcedAnswerProps {
  /** The text in order. Each part can name the sources it rests on. */
  parts: { text: string; sourceIds?: string[] }[];
  sources?: AnswerSource[];
  status?: "writing" | "done" | "stopped" | "failed";
  /** Boolean shorthand for `status="writing"`. */
  streaming?: boolean;
  /** Overall answer confidence (0–1 or string). */
  confidence?: number | string;
  /** Wraps the answer in a card frame. */
  framed?: boolean;
  /** Starts the answer over. Shown when it was stopped or failed. */
  onRetry?: () => void;
  onFeedback?: (rating: "up" | "down") => void;
  followUps?: string[];
  onFollowUp?: (text: string) => void;
  className?: string;
}

/** An answer that can still be arriving, with numbered sources to check it against. */
export function SourcedAnswer({
  parts, sources = [], status: statusProp, streaming, confidence, framed = false,
  onRetry, onFeedback, followUps = [], onFollowUp, className,
}: SourcedAnswerProps) {
  const id = useId();
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const status = statusProp ?? (streaming ? "writing" : "done");
  const message = { writing: "Writing an answer", done: "Answer complete", stopped: "Stopped", failed: "The answer broke off" }[status];
  const confText = typeof confidence === "number"
    ? `${confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence)}% confidence`
    : confidence;
  return (
    <article className={cx("cf-answer", framed && "cf-card cf-card-body", className)} aria-label="Answer">
      {confText && (
        <div className="cf-int-head">
          <Badge tone="accent">{confText}</Badge>
        </div>
      )}
      <p className="cf-answer-text" aria-busy={status === "writing"}>
        {parts.map((part, index) => (
          <span key={index}>
            {part.text}
            {part.sourceIds?.map((sourceId) => {
              const number = sources.findIndex((source) => source.id === sourceId);
              return number >= 0 && <a key={sourceId} className="cf-cite" href={`#${id}-${sourceId}`} aria-label={`Source ${number + 1}: ${sources[number]!.title}`}>{number + 1}</a>;
            })}
          </span>
        ))}
        {status === "writing" && <span className="cf-caret" aria-hidden="true" />}
      </p>
      <div className="cf-answer-state">
        <span role="status" className={status === "stopped" || status === "failed" ? undefined : "cf-sr-only"}>
          {status === "stopped" || status === "failed" ? <Badge tone={status === "failed" ? "danger" : "neutral"}>{message}</Badge> : message}
        </span>
        {(status === "stopped" || status === "failed") && onRetry && <Button size="sm" onClick={onRetry}>Try again</Button>}
        {status === "done" && onFeedback && (
          <div className="cf-fold-actions" role="group" aria-label="Answer feedback">
            <Button
              size="sm"
              variant="ghost"
              aria-label="Helpful"
              aria-pressed={feedback === "up"}
              onClick={() => {
                setFeedback("up");
                onFeedback("up");
              }}
            >
              👍
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Not helpful"
              aria-pressed={feedback === "down"}
              onClick={() => {
                setFeedback("down");
                onFeedback("down");
              }}
            >
              👎
            </Button>
          </div>
        )}
      </div>
      {sources.length > 0 && (
        <ol className="cf-sources" aria-label="Sources">
          {sources.map((source, index) => (
            <li key={source.id} id={`${id}-${source.id}`} tabIndex={-1}>
              <span className="cf-cite" aria-hidden="true">{index + 1}</span>
              <span className="cf-fold-text">
                {source.href ? <a className="cf-link" href={source.href}>{source.title}</a> : <span>{source.title}</span>}
                {source.quote && <q className="cf-muted">{source.quote}</q>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {status === "done" && onFollowUp && followUps.length > 0 && (
        <div role="group" aria-label="Follow-up questions" className="cf-fold-actions">{followUps.map((text) => <Button key={text} size="sm" onClick={() => onFollowUp(text)}>{text}</Button>)}</div>
      )}
    </article>
  );
}
