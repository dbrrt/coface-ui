"use client";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useAction, useControlled } from "../lib/hooks.js";
import { ArrowUpIcon, CheckIcon, CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";

export interface UploadItem {
  id: string;
  name: string;
  /** Bytes. */
  size?: number;
  status?: "uploading" | "done" | "error";
  /** 0 to 1. Leave out when the upload is complete. */
  progress?: number;
  error?: string;
  file?: File;
}

export interface DropzoneProps {
  label?: string;
  hint?: ReactNode;
  files?: UploadItem[];
  /** Only files that fit `accept` and `maxSize`. */
  onAdd?: (files: File[]) => void;
  onUpload?: (file: File, onProgress: (p: number) => void) => Promise<void>;
  onChange?: (items: UploadItem[]) => void;
  onRemove?: (file: UploadItem) => void;
  onRetry?: (file: UploadItem) => void;
  /** Same as on a file input: ".pdf,image/*". */
  accept?: string;
  /** Bytes. */
  maxSize?: number;
  multiple?: boolean;
  autoplay?: boolean;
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

const SAMPLE_AUTOPLAY_ITEMS: UploadItem[] = [
  { id: "sample-1", name: "architecture-spec.pdf", size: 412_000, status: "done" },
  { id: "sample-2", name: "billing-export.csv", size: 128_000, status: "done" },
  { id: "sample-3", name: "brand-mark.svg", size: 24_500, status: "done" },
  { id: "sample-4", name: "eval-dataset.jsonl", size: 960_000, status: "done" },
];

/** Files by drop or by choosing them. Supports external `files`/`onAdd` or managed `onUpload`/`onChange`. */
export function Dropzone({
  label = "Drop files here or click to upload",
  hint,
  files: externalFiles,
  onAdd,
  onUpload,
  onChange,
  onRemove,
  onRetry,
  accept,
  maxSize,
  multiple = true,
  autoplay = false,
  disabled,
  className,
}: DropzoneProps) {
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState<string[]>([]);
  const [managedFiles, setManagedFiles] = useState<UploadItem[]>(() => (autoplay ? SAMPLE_AUTOPLAY_ITEMS : []));
  const [announcement, setAnnouncement] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const isManaged = externalFiles === undefined;
  const files = isManaged ? managedFiles : externalFiles;

  const updateManaged = (updater: (prev: UploadItem[]) => UploadItem[]) => {
    setManagedFiles((prev) => {
      const next = updater(prev);
      onChange?.(next);
      return next;
    });
  };

  const runUpload = (item: UploadItem, rawFile: File) => {
    const uploader =
      onUpload ??
      (async (_file: File, onProgress: (p: number) => void) => {
        onProgress(0.5);
        await Promise.resolve();
        onProgress(1);
      });

    void uploader(rawFile, (p) => {
      const clamped = Math.max(0, Math.min(1, p));
      updateManaged((prev) =>
        prev.map((entry) => (entry.id === item.id ? { ...entry, progress: clamped, status: "uploading", error: undefined } : entry)),
      );
    }).then(
      () => {
        updateManaged((prev) =>
          prev.map((entry) => (entry.id === item.id ? { ...entry, progress: undefined, status: "done", error: undefined } : entry)),
        );
        setAnnouncement(`${item.name} uploaded`);
      },
      (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err || "Upload failed");
        updateManaged((prev) =>
          prev.map((entry) => (entry.id === item.id ? { ...entry, status: "error", error: msg } : entry)),
        );
        setAnnouncement(`${item.name} failed: ${msg}`);
      },
    );
  };

  const add = (list: FileList | null) => {
    if (!list || disabled) return;
    const all = [...list].slice(0, multiple ? undefined : 1);
    const reason = (file: File) =>
      !acceptsFile(file, accept) ? "has the wrong type" : maxSize !== undefined && file.size > maxSize ? `is larger than ${formatBytes(maxSize)}` : null;
    const bad = all.flatMap((file) => (reason(file) ? [`${file.name} ${reason(file)}`] : []));
    setRefused(bad);
    if (bad.length > 0) setAnnouncement(bad.join(". "));
    const good = all.filter((file) => !reason(file));
    if (good.length === 0) return;
    onAdd?.(good);
    if (isManaged && (onUpload || !onAdd)) {
      const newItems: UploadItem[] = good.map((file, idx) => ({
        id: `${Date.now()}-${idx}-${file.name}`,
        name: file.name,
        size: file.size,
        status: "uploading",
        progress: 0,
        file,
      }));
      updateManaged((prev) => (multiple ? [...prev, ...newItems] : newItems));
      newItems.forEach((item) => item.file && runUpload(item, item.file));
    }
  };

  const handleRemove = (file: UploadItem) => {
    input.current?.focus();
    if (onRemove) onRemove(file);
    else if (isManaged) updateManaged((prev) => prev.filter((f) => f.id !== file.id));
  };

  const handleRetry = (file: UploadItem) => {
    if (onRetry) onRetry(file);
    else if (isManaged && file.file) runUpload(file, file.file);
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
      <span className="cf-sr-only" aria-live="polite">{announcement}</span>
      {files.length > 0 && (
        <ul className="cf-uploads" aria-label="Files">
          {files.map((file) => {
            const canRetry = Boolean(file.error && (onRetry || (isManaged && file.file)));
            const canRemove = Boolean(onRemove || isManaged);
            return (
              <li key={file.id} data-status={file.status ?? (file.error ? "error" : file.progress !== undefined ? "uploading" : "done")}>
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
                {canRetry && <Button size="sm" aria-label={`Retry ${file.name}`} onClick={() => handleRetry(file)}>Retry</Button>}
                {canRemove && (
                  <IconButton
                    size="sm" tooltip={false} label={`Remove ${file.name}`} icon={<CloseIcon />}
                    onClick={() => handleRemove(file)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

interface StepperContextValue {
  values: Record<string, unknown>;
  setFieldValue: (name: string, val: unknown) => void;
  errors: Record<string, string>;
  goTo: (step: number) => void;
}

const StepperContext = createContext<StepperContextValue | null>(null);
const StepperFieldContext = createContext<{ name: string; id: string; error?: string; hintId?: string } | null>(null);

export interface StepperRenderContext<V = Record<string, unknown>> {
  values: V;
  setValues: (patch: Partial<V>) => void;
  setValue: <K extends keyof V>(key: K, value: V[K]) => void;
  errors: Record<string, string>;
  goTo: (step: number) => void;
}

export interface FormStep<V = Record<string, unknown>> {
  id: string;
  title: string;
  content: ReactNode | ((ctx: StepperRenderContext<V>) => ReactNode);
  /** Runs after the browser's own checks. Return a message or field error map to stay on this step. */
  validate?: (values: V) => string | Record<string, string> | null | undefined | Promise<string | Record<string, string> | null | undefined>;
}

export interface StepperFormProps<V extends Record<string, unknown> = Record<string, unknown>> {
  steps: FormStep<V>[];
  initialValues?: V;
  /** If the promise rejects, an error is shown. */
  onFinish?: (values: V) => void | Promise<unknown>;
  onComplete?: (values: V) => void | Promise<unknown>;
  initialStep?: number;
  step?: number;
  onStepChange?: (step: number) => void;
  finishLabel?: string;
  submitLabel?: string;
  submittingLabel?: string;
  success?: (values: V, reset: () => void) => ReactNode;
  "aria-label"?: string;
  className?: string;
}

/** A long form in parts. Earlier parts keep their values, and each is checked before the next. */
export function StepperForm<V extends Record<string, unknown> = Record<string, unknown>>({
  steps,
  initialValues,
  onFinish,
  onComplete,
  initialStep = 0,
  step: controlledStep,
  onStepChange,
  finishLabel,
  submitLabel,
  submittingLabel,
  success,
  "aria-label": label = "Multi-step form",
  className,
}: StepperFormProps<V>) {
  const [index, setIndex] = useControlled(controlledStep, initialStep, onStepChange);
  const [values, setValuesState] = useState<V>(() => (initialValues ?? ({} as V)));
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [completed, setCompleted] = useState(false);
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
    const clamped = Math.max(0, Math.min(steps.length - 1, next));
    moved.current = true;
    setProblem(null);
    setFieldErrors({});
    setIndex(clamped);
  };

  const reset = () => {
    setValuesState(initialValues ?? ({} as V));
    setProblem(null);
    setFieldErrors({});
    setCompleted(false);
    setIndex(initialStep);
  };

  const setValues = (patch: Partial<V>) => {
    setValuesState((prev) => ({ ...prev, ...patch }));
  };

  const setFieldValue = (name: string, val: unknown) => {
    setValuesState((prev) => ({ ...prev, [name]: val }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
  };

  const finalLabel = submitLabel ?? finishLabel ?? "Finish";
  const completeFn = onComplete ?? onFinish;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const fields = [...(panel()?.querySelectorAll<HTMLInputElement>("input, textarea, select") ?? [])];
    if (!fields.every((field) => field.reportValidity())) return;
    void run(async () => {
      const validation = await steps[index]?.validate?.(values);
      if (typeof validation === "string" && validation) {
        setProblem(validation);
        setFieldErrors({});
        return;
      }
      if (validation && typeof validation === "object") {
        const entries = Object.entries(validation).filter(([, msg]) => Boolean(msg));
        if (entries.length > 0) {
          setFieldErrors(Object.fromEntries(entries));
          setProblem(entries[0]?.[1] ?? null);
          return;
        }
      }
      setProblem(null);
      setFieldErrors({});
      if (index < steps.length - 1) {
        go(index + 1);
      } else {
        await completeFn?.(values);
        if (success) setCompleted(true);
      }
    });
  };

  if (completed && success) {
    return <div className={cx("cf-card cf-stepper", className)}>{success(values, reset)}</div>;
  }

  const renderCtx: StepperRenderContext<V> = {
    values,
    setValues,
    setValue: (key, val) => setFieldValue(String(key), val),
    errors: fieldErrors,
    goTo: go,
  };

  return (
    <StepperContext.Provider
      value={{
        values: values as Record<string, unknown>,
        setFieldValue,
        errors: fieldErrors,
        goTo: go,
      }}
    >
      {/* Fields on hidden steps must not block the browser's submit, so each step is checked by hand. */}
      <form ref={form} noValidate aria-label={label} className={cx("cf-card cf-stepper", className)} onSubmit={submit}>
        <ol aria-label="Steps">
          {steps.map((stepItem, position) => (
            <li key={stepItem.id} aria-current={position === index ? "step" : undefined} data-done={position < index || undefined}>
              <span className="cf-plan-marker" data-tone={position < index ? "success" : position === index ? "accent" : "neutral"} aria-hidden="true">{position < index ? <CheckIcon /> : position + 1}</span>
              {position < index ? <button type="button" disabled={busy} onClick={() => go(position)}>{stepItem.title}</button> : <span id={`${id}-${position}`}>{stepItem.title}</span>}
            </li>
          ))}
        </ol>
        <span className="cf-sr-only" aria-live="polite">
          {steps[index] ? `Step ${index + 1} of ${steps.length}: ${steps[index].title}` : ""}
        </span>
        {steps.map((stepItem, position) => (
          <div key={stepItem.id} data-panel tabIndex={-1} role="group" aria-label={stepItem.title} hidden={position !== index} className="cf-card-body cf-stepper-panel">
            {typeof stepItem.content === "function" ? stepItem.content(renderCtx) : stepItem.content}
          </div>
        ))}
        {(problem || failed) && <p className="cf-error-text" role="alert">{problem ?? "That did not work. Try again."}</p>}
        <footer className="cf-card-foot">
          {index > 0 && <Button disabled={busy} onClick={() => go(index - 1)}>Back</Button>}
          <Button type="submit" variant="primary" loading={busy}>
            {index < steps.length - 1 ? "Continue" : busy && submittingLabel ? submittingLabel : finalLabel}
          </Button>
        </footer>
      </form>
    </StepperContext.Provider>
  );
}

export interface StepperFieldProps {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  optional?: boolean;
  error?: string;
  children: ReactNode;
}

export function StepperField({ name, label, hint, optional, error: errorProp, children }: StepperFieldProps) {
  const ctx = useContext(StepperContext);
  const id = useId();
  const error = errorProp ?? ctx?.errors[name];
  const hintId = error || hint ? `${id}-msg` : undefined;
  return (
    <StepperFieldContext.Provider value={{ name, id, error, hintId }}>
      <div className="cf-field" data-invalid={Boolean(error) || undefined}>
        <label htmlFor={id} className="cf-field-label">
          <span>{label}</span>
          {optional && <span className="cf-field-optional">Optional</span>}
        </label>
        {children}
        {(error || hint) && (
          <p id={hintId} className={error ? "cf-error-text" : "cf-field-hint"} role={error ? "alert" : undefined}>
            {error ?? hint}
          </p>
        )}
      </div>
    </StepperFieldContext.Provider>
  );
}

export interface StepperInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  prefix?: ReactNode;
}

export function StepperInput({ prefix, value, onChange, className, ...rest }: StepperInputProps) {
  const stepper = useContext(StepperContext);
  const field = useContext(StepperFieldContext);
  const controlledVal = value !== undefined ? value : field && stepper ? String(stepper.values[field.name] ?? "") : undefined;

  return (
    <div className={cx("cf-input", className)} data-invalid={Boolean(field?.error) || undefined}>
      {prefix && <span className="cf-input-affix">{prefix}</span>}
      <input
        id={field?.id}
        aria-invalid={Boolean(field?.error) || undefined}
        aria-describedby={field?.hintId}
        value={controlledVal}
        onChange={(e) => {
          if (field && stepper) stepper.setFieldValue(field.name, e.target.value);
          onChange?.(e);
        }}
        {...rest}
      />
    </div>
  );
}

export interface StepperTagsProps {
  value: string[];
  onChange: (next: string[]) => void;
  validate?: (entry: string) => boolean | string | null;
  max?: number;
  placeholder?: string;
}

export function StepperTags({ value, onChange, validate, max, placeholder = "name@company.com" }: StepperTagsProps) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const field = useContext(StepperFieldContext);

  const commit = (raw: string) => {
    const parts = raw.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;
    const next = [...value];
    for (const entry of parts) {
      if (max !== undefined && next.length >= max) break;
      const check = validate ? validate(entry) : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry) || "Enter a valid email";
      if (check === false || typeof check === "string") {
        setError(typeof check === "string" ? check : `Invalid entry: ${entry}`);
        return;
      }
      if (!next.includes(entry)) next.push(entry);
    }
    setError(null);
    setDraft("");
    onChange(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === "Enter" || event.key === ",") && draft.trim()) {
      event.preventDefault();
      commit(draft);
    } else if (event.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="cf-stepper-tags">
      <div className="cf-input cf-tag-box">
        {value.map((tag) => (
          <span key={tag} className="cf-tag">
            <span>{tag}</span>
            <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
              <CloseIcon />
            </button>
          </span>
        ))}
        <input
          id={field?.id}
          type="text"
          value={draft}
          placeholder={value.length === 0 ? placeholder : ""}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={onKeyDown}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (/[\n,;]/.test(pasted)) {
              e.preventDefault();
              commit(pasted);
            }
          }}
        />
      </div>
      {error && <p className="cf-error-text" role="alert">{error}</p>}
    </div>
  );
}

export interface StepperChoiceOption {
  value: string;
  title: ReactNode;
  aside?: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
}

export interface StepperChoicesProps {
  value: string;
  onChange: (next: string) => void;
  options: StepperChoiceOption[];
  label: string;
}

export function StepperChoices({ value, onChange, options, label }: StepperChoicesProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div role="radiogroup" aria-label={label} className="cf-stepper-choices">
      {options.map((opt, idx) => {
        const checked = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => { refs.current[idx] = el; }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (!value && idx === 0) ? 0 : -1}
            className="cf-card cf-stepper-choice"
            data-checked={checked || undefined}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                const nextIdx = (idx + 1) % options.length;
                onChange(options[nextIdx]!.value);
                refs.current[nextIdx]?.focus();
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                const prevIdx = (idx - 1 + options.length) % options.length;
                onChange(options[prevIdx]!.value);
                refs.current[prevIdx]?.focus();
              }
            }}
          >
            <div className="cf-stepper-choice-head">
              <strong>{opt.title}</strong>
              {opt.badge && <span className="cf-badge">{opt.badge}</span>}
              {opt.aside && <span className="cf-time">{opt.aside}</span>}
            </div>
            {opt.description && <p className="cf-muted">{opt.description}</p>}
          </button>
        );
      })}
    </div>
  );
}

export interface StepperReviewRow {
  label: ReactNode;
  value: ReactNode;
  step?: number;
}

export interface StepperReviewProps {
  rows: StepperReviewRow[];
  onEdit?: (step: number) => void;
}

export function StepperReview({ rows, onEdit }: StepperReviewProps) {
  const ctx = useContext(StepperContext);
  const edit = onEdit ?? ctx?.goTo;
  return (
    <dl className="cf-stepper-review">
      {rows.map((row, idx) => (
        <div key={idx} className="cf-stepper-review-row">
          <dt className="cf-muted">{row.label}</dt>
          <dd className="cf-fold-actions">
            <span>{row.value}</span>
            {row.step !== undefined && edit && (
              <Button size="sm" variant="ghost" onClick={() => edit(row.step!)}>Edit</Button>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface StepperSuccessProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export function StepperSuccess({ title, description, action }: StepperSuccessProps) {
  return (
    <div className="cf-card-body cf-stepper-success" role="status">
      <span className="cf-plan-marker" data-tone="success" aria-hidden="true"><CheckIcon /></span>
      <h3>{title}</h3>
      {description && <p className="cf-muted">{description}</p>}
      {action}
    </div>
  );
}
