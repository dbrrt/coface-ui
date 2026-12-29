"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronDownIcon, CloseIcon, PlusIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Popover } from "./overlays.js";
import { Badge } from "./status.js";

export interface ChatComposerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onSend: (text: string, files: File[]) => void;
  /** While an answer is written, the send button stops it. */
  running?: boolean;
  onStop?: () => void;
  /** Lets files be attached. */
  attachments?: boolean;
  accept?: string;
  /** Next to the attach button, for example a `ModelPicker`. */
  tools?: ReactNode;
  label?: string;
  placeholder?: string;
  className?: string;
}

/** Where a message is written. Enter sends it and Shift Enter starts a new line. */
export function ChatComposer({
  value, defaultValue = "", onChange, onSend, running = false, onStop, attachments = false, accept, tools,
  label = "Message", placeholder = "Ask or give a task", className,
}: ChatComposerProps) {
  const [text, setText] = useControlled(value, defaultValue, onChange);
  const [files, setFiles] = useState<File[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const ready = !running && (text.trim() !== "" || files.length > 0);
  const send = () => {
    if (!ready) return;
    onSend(text.trim(), files);
    setText("");
    setFiles([]);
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
                    setFiles(files.filter((_, other) => other !== index));
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        <textarea
          ref={input} rows={2} aria-label={label} placeholder={placeholder} value={text} onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter also confirms a word while composing, for example in Japanese.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
        />
        <div className="cf-steering-foot">
          {attachments && (
            <>
              <input
                ref={picker} type="file" multiple hidden accept={accept}
                onChange={(event) => {
                  setFiles([...files, ...(event.target.files ?? [])]);
                  event.target.value = "";
                }}
              />
              <IconButton size="sm" tooltip={false} label="Attach files" icon={<PlusIcon />} onClick={() => picker.current?.click()} />
            </>
          )}
          {tools}
          <span className="cf-composer-gap" />
          {running && onStop ? (
            <Button
              size="sm"
              onClick={() => {
                input.current?.focus();
                onStop();
              }}
            >
              Stop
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
  /** What it is good at. */
  detail?: string;
  /** Short facts, such as the price or the speed. */
  facts?: string[];
  disabled?: boolean;
}

export interface ModelPickerProps {
  models: ModelOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** How long the model may think, from least to most. */
  efforts?: { id: string; label: string }[];
  effort?: string;
  defaultEffort?: string;
  onEffortChange?: (id: string) => void;
}

export function ModelPicker({
  models, value, defaultValue = models[0]?.id ?? "", onChange, efforts = [], effort, defaultEffort = efforts[0]?.id ?? "", onEffortChange,
}: ModelPickerProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);
  const [level, setLevel] = useControlled(effort, defaultEffort, onEffortChange);
  const id = useId();
  const model = models.find((other) => other.id === selected);
  const levelLabel = efforts.find((other) => other.id === level)?.label;
  const text = [model?.name ?? "Choose a model", levelLabel].filter(Boolean).join(", ");
  return (
    <Popover title="Model" side="top" trigger={<Button size="sm" variant="ghost" aria-label={`Model: ${text}`}>{text}<ChevronDownIcon /></Button>}>
      <div className="cf-models">
        <div role="radiogroup" aria-label="Model" className="cf-options">
          {models.map((option) => (
            <label key={option.id} className="cf-option">
              <input type="radio" name={id} checked={option.id === selected} disabled={option.disabled} onChange={() => setSelected(option.id)} />
              <span className="cf-fold-text">
                <span>{option.name}</span>
                {option.detail && <span className="cf-muted">{option.detail}</span>}
                {option.facts && <span className="cf-muted">{option.facts.join(" · ")}</span>}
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
  /** Starts the answer over. Shown when it was stopped or failed. */
  onRetry?: () => void;
  followUps?: string[];
  onFollowUp?: (text: string) => void;
  className?: string;
}

/** An answer that can still be arriving, with numbered sources to check it against. */
export function SourcedAnswer({ parts, sources = [], status = "done", onRetry, followUps = [], onFollowUp, className }: SourcedAnswerProps) {
  const id = useId();
  const message = { writing: "Writing an answer", done: "Answer complete", stopped: "Stopped", failed: "The answer broke off" }[status];
  return (
    <article className={cx("cf-answer", className)} aria-label="Answer">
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
