"use client";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useAction } from "../lib/hooks.js";
import { ArrowUpIcon, CheckIcon, CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";

export interface UploadItem {
  id: string;
  name: string;
  /** Bytes. */
  size?: number;
  /** 0 to 1. Leave out when the upload is complete. */
  progress?: number;
  error?: string;
}

export interface DropzoneProps {
  label: string;
  hint?: ReactNode;
  files?: UploadItem[];
  /** Only files that fit `accept` and `maxSize`. */
  onAdd: (files: File[]) => void;
  onRemove?: (file: UploadItem) => void;
  onRetry?: (file: UploadItem) => void;
  /** Same as on a file input: ".pdf,image/*". */
  accept?: string;
  /** Bytes. */
  maxSize?: number;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const power = Math.min(3, Math.floor(Math.log10(bytes) / 3));
  const value = bytes / 1000 ** power;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${["B", "KB", "MB", "GB"][power]}`;
}

export function acceptsFile(file: Pick<File, "name" | "type">, accept?: string): boolean {
  if (!accept) return true;
  return accept.split(",").map((rule) => rule.trim().toLowerCase()).some((rule) =>
    rule.startsWith(".") ? file.name.toLowerCase().endsWith(rule) : rule.endsWith("/*") ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule,
  );
}

/** Files by drop or by choosing them. Uploading is up to you: pass progress and errors back in `files`. */
export function Dropzone({ label, hint, files = [], onAdd, onRemove, onRetry, accept, maxSize, multiple = true, disabled, className }: DropzoneProps) {
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const add = (list: FileList | null) => {
    if (!list || disabled) return;
    const all = [...list].slice(0, multiple ? undefined : 1);
    const reason = (file: File) =>
      !acceptsFile(file, accept) ? "has the wrong type" : maxSize !== undefined && file.size > maxSize ? `is larger than ${formatBytes(maxSize)}` : null;
    setRefused(all.flatMap((file) => (reason(file) ? [`${file.name} ${reason(file)}`] : [])));
    const good = all.filter((file) => !reason(file));
    if (good.length > 0) onAdd(good);
  };
  return (
    <div className={cx("cf-field", className)}>
      <label
        className="cf-dropzone" data-over={over || undefined} data-disabled={disabled || undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(!disabled);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          add(event.dataTransfer.files);
        }}
      >
        <input
          ref={input} type="file" className="cf-sr-only" accept={accept} multiple={multiple} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => {
            add(event.target.files);
            // So that choosing the same file again is a change.
            event.target.value = "";
          }}
        />
        <ArrowUpIcon />
        <span>{label}</span>
      </label>
      {hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
      <div role="alert">{refused.map((text) => <p key={text} className="cf-error-text">{text}</p>)}</div>
      {files.length > 0 && (
        <ul className="cf-uploads" aria-label="Files">
          {files.map((file) => (
            <li key={file.id}>
              <span className="cf-fold-text">
                <span>{file.name}</span>
                {file.error ? <span className="cf-error-text">{file.error}</span> : (
                  <span className="cf-muted">{file.progress !== undefined ? `${Math.round(file.progress * 100)}%` : file.size !== undefined ? formatBytes(file.size) : "Added"}</span>
                )}
                {file.progress !== undefined && !file.error && (
                  <span className="cf-bar" role="progressbar" aria-label={`Uploading ${file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(file.progress * 100)}>
                    <span style={{ width: `${file.progress * 100}%` }} />
                  </span>
                )}
              </span>
              {file.error && onRetry && <Button size="sm" aria-label={`Retry ${file.name}`} onClick={() => onRetry(file)}>Retry</Button>}
              {onRemove && (
                <IconButton
                  size="sm" tooltip={false} label={`Remove ${file.name}`} icon={<CloseIcon />}
                  onClick={() => {
                    input.current?.focus();
                    onRemove(file);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface FormStep {
  id: string;
  title: string;
  content: ReactNode;
  /** Runs after the browser's own checks. Return a message to stay on this step. */
  validate?: () => string | null | undefined | Promise<string | null | undefined>;
}

export interface StepperFormProps {
  steps: FormStep[];
  /** If the promise rejects, an error is shown. */
  onFinish: () => void | Promise<unknown>;
  finishLabel?: string;
  "aria-label": string;
  className?: string;
}

/** A long form in parts. Earlier parts keep their values, and each is checked before the next. */
export function StepperForm({ steps, onFinish, finishLabel = "Finish", "aria-label": label, className }: StepperFormProps) {
  const [index, setIndex] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, failed, run } = useAction();
  const form = useRef<HTMLFormElement>(null);
  const moved = useRef(false);
  const id = useId();
  const panel = () => form.current?.querySelector<HTMLElement>("[data-panel]:not([hidden])");
  useEffect(() => {
    if (moved.current) panel()?.focus();
    moved.current = false;
  }, [index]);
  const go = (next: number) => {
    moved.current = true;
    setProblem(null);
    setIndex(next);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const fields = [...(panel()?.querySelectorAll<HTMLInputElement>("input, textarea, select") ?? [])];
    if (!fields.every((field) => field.reportValidity())) return;
    void run(async () => {
      const message = (await steps[index]?.validate?.()) ?? null;
      setProblem(message);
      if (message) return;
      if (index < steps.length - 1) go(index + 1);
      else await onFinish();
    });
  };
  return (
    // Fields on hidden steps must not block the browser's submit, so each step is checked by hand.
    <form ref={form} noValidate aria-label={label} className={cx("cf-card cf-stepper", className)} onSubmit={submit}>
      <ol aria-label="Steps">
        {steps.map((step, position) => (
          <li key={step.id} aria-current={position === index ? "step" : undefined} data-done={position < index || undefined}>
            <span className="cf-plan-marker" data-tone={position < index ? "success" : position === index ? "accent" : "neutral"} aria-hidden="true">{position < index ? <CheckIcon /> : position + 1}</span>
            {position < index ? <button type="button" disabled={busy} onClick={() => go(position)}>{step.title}</button> : <span id={`${id}-${position}`}>{step.title}</span>}
          </li>
        ))}
      </ol>
      {steps.map((step, position) => (
        <div key={step.id} data-panel tabIndex={-1} role="group" aria-label={step.title} hidden={position !== index} className="cf-card-body cf-stepper-panel">{step.content}</div>
      ))}
      {(problem || failed) && <p className="cf-error-text" role="alert">{problem ?? "That did not work. Try again."}</p>}
      <footer className="cf-card-foot">
        {index > 0 && <Button disabled={busy} onClick={() => go(index - 1)}>Back</Button>}
        <Button type="submit" variant="primary" loading={busy}>{index < steps.length - 1 ? "Continue" : finishLabel}</Button>
      </footer>
    </form>
  );
}
