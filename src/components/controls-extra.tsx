"use client";
import { NumberField } from "@base-ui/react/number-field";
import { Fragment, useEffect, useId, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, CloseIcon, MinusIcon, PlusIcon } from "../lib/icons.js";
import { FormField, type FieldShellProps, type FieldSize } from "./fields.js";

export type ReactionKey = "like" | "comment" | "repost" | "share" | (string & {});

export interface ReactionItem {
  emoji: string;
  label?: string;
  count: number;
  reacted?: boolean;
}

export interface ReactionState {
  count: number;
  active: boolean;
}

const DEFAULT_REACTION_META: Record<string, { emoji: string; label: string }> = {
  like: { emoji: "♥", label: "Like" },
  comment: { emoji: "💬", label: "Comment" },
  repost: { emoji: "↻", label: "Repost" },
  share: { emoji: "↗", label: "Share" },
};

export interface ReactionBarProps {
  /** Array of reaction items, or a keyed map of counts/states for affectUI 1:1 parity. */
  reactions?: ReactionItem[] | Partial<Record<string, number | { count: number; active?: boolean }>>;
  /** Which actions to show in order when `reactions` is a map or omitted. */
  actions?: ReactionKey[];
  /** Called after a toggle with the reaction key and new `{ count, active }` state. */
  onReact?: (key: string, state: ReactionState) => void;
  /** Coface callback called with the reaction key/emoji. */
  onToggle?: (emoji: string) => void;
  "aria-label"?: string;
  className?: string;
}

/** Compact reaction toggles with live counts. */
export function ReactionBar({
  reactions,
  actions = ["like", "comment", "repost", "share"],
  onReact,
  onToggle,
  "aria-label": ariaLabel = "Reactions",
  className,
}: ReactionBarProps) {
  const [localState, setLocalState] = useState<Record<string, ReactionState>>({});

  const normalized: Array<{ key: string; emoji: string; label: string; count: number; reacted: boolean; managed: boolean }> =
    Array.isArray(reactions)
      ? reactions.map((item) => ({
          key: item.emoji,
          emoji: item.emoji,
          label: item.label ?? item.emoji,
          count: item.count,
          reacted: Boolean(item.reacted),
          managed: false,
        }))
      : actions.map((key) => {
          const entry = reactions?.[key];
          const baseCount = typeof entry === "number" ? entry : (entry?.count ?? 0);
          const baseActive = typeof entry === "object" && entry !== null ? Boolean(entry.active) : false;
          const local = localState[key];
          const meta = DEFAULT_REACTION_META[key] ?? { emoji: key, label: key };
          return {
            key,
            emoji: meta.emoji,
            label: meta.label,
            count: local ? local.count : baseCount,
            reacted: local ? local.active : baseActive,
            managed: true,
          };
        });

  const handlePress = (item: (typeof normalized)[number]) => {
    const nextActive = !item.reacted;
    const nextCount = Math.max(0, item.count + (nextActive ? 1 : -1));
    if (item.managed) {
      setLocalState((prev) => ({ ...prev, [item.key]: { count: nextCount, active: nextActive } }));
    }
    onToggle?.(item.key);
    onReact?.(item.key, { count: nextCount, active: nextActive });
  };

  return (
    <div role="group" aria-label={ariaLabel} className={cx("cf-reactions", className)}>
      {normalized.map((item) => (
        <button
          key={item.key}
          type="button"
          className="cf-reaction"
          data-active={item.reacted || undefined}
          aria-pressed={item.reacted}
          aria-label={`${item.label}, ${item.count}`}
          onClick={() => handlePress(item)}
        >
          <span aria-hidden="true" className="cf-reaction-icon">{item.emoji}</span>
          <span aria-hidden="true" className="cf-time">{item.count}</span>
        </button>
      ))}
    </div>
  );
}

export interface NumberInputProps extends FieldShellProps {
  value?: number | null;
  defaultValue?: number;
  /** affectUI 1:1 callback. */
  onValueChange?: (value: number | null) => void;
  /** Alias for `onValueChange`. */
  onChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Page Up / Page Down step size (`step * 10` by default). */
  largeStep?: number;
  /** Quiet text right after the value, e.g. `"tokens"` or `"%"`. */
  unit?: ReactNode;
  /** Quiet text or icon before the value, e.g. `"$"`. */
  prefix?: ReactNode;
  /** BCP 47 locale for number formatting. */
  locale?: string;
  /** affectUI 1:1 formatting options. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Alias for `formatOptions`. */
  format?: Intl.NumberFormatOptions;
  size?: FieldSize;
  inputClassName?: string;
  name?: string;
}

/** Numeric stepper with hold-to-repeat buttons and keyboard stepping. */
export function NumberInput({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue, onValueChange, onChange, min, max, step = 1, largeStep,
  unit, prefix, locale, formatOptions, format, size = "md", inputClassName, name,
}: NumberInputProps) {
  const handleChange = (next: number | null) => {
    onChange?.(next);
    onValueChange?.(next);
  };
  return (
    <FormField {...{ label, hideLabel, hint, error, optional, required, disabled, className }}>
      <NumberField.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={handleChange}
        min={min}
        max={max}
        step={step}
        largeStep={largeStep ?? step * 10}
        locale={locale}
        format={formatOptions ?? format}
        disabled={disabled}
        required={required}
        name={name}
      >
        <NumberField.Group className="cf-input cf-number" data-size={size}>
          <NumberField.Decrement className="cf-number-btn" aria-label="Decrease">
            <MinusIcon />
          </NumberField.Decrement>
          {prefix && <span className="cf-input-affix">{prefix}</span>}
          <NumberField.Input className={cx("cf-number-input", inputClassName)} />
          {unit && <span className="cf-input-affix cf-number-unit">{unit}</span>}
          <NumberField.Increment className="cf-number-btn" aria-label="Increase">
            <PlusIcon />
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
    </FormField>
  );
}

export interface OtpInputProps extends Omit<FieldShellProps, "optional" | "required"> {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  /** Dash between boxes: `true` puts it in the middle, a number puts it after that many boxes. */
  separator?: boolean | number;
  /** Digits only (`true` by default); `false` allows letters in uppercase too. */
  numeric?: boolean;
  /** Visual and interactive verification lifecycle status. */
  status?: "idle" | "verifying" | "error" | "success";
  /** Message shown when `status="error"`. */
  errorMessage?: ReactNode;
  /** Clears the boxes when entering `status="error"`. */
  clearOnError?: boolean;
  /** Text inside the pill when `status="success"`. */
  successLabel?: string;
  /** Shows a resend countdown / button below the boxes. */
  onResend?: () => void;
  /** Countdown seconds before resend becomes active. */
  resendIn?: number;
  align?: "start" | "center";
  autoFocus?: boolean;
  mask?: boolean;
}

/** Verification code entry with paste support and slot-by-slot keyboard navigation. */
export function OtpInput({
  label = "Verification code", hideLabel, hint, error, disabled, className,
  length = 6, value, defaultValue = "", onChange, onComplete,
  separator = false, numeric = true, status = "idle",
  errorMessage = "That code didn't work. Try again.", clearOnError = true,
  successLabel = "Verified", onResend, resendIn = 30, align = "start", autoFocus = false, mask = false,
}: OtpInputProps) {
  const [code, setCode] = useControlled(value, defaultValue, onChange);
  const [countdown, setCountdown] = useState(resendIn);
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const id = useId();
  const locked = Boolean(disabled) || status === "verifying";
  const sepIndex = separator === true ? Math.floor(length / 2) : typeof separator === "number" ? separator : -1;
  const shownError = error ?? (status === "error" ? errorMessage : undefined);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    if (status === "error" && clearOnError && code.length > 0) {
      const timer = setTimeout(() => setCode(""), 280);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [status, clearOnError, code.length, setCode]);

  useEffect(() => {
    if (!onResend || countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [onResend, countdown]);

  const digits = Array.from({ length }, (_, index) => code[index] ?? "");

  const sanitize = (raw: string) => {
    const stripped = raw.replace(/[\s-]+/g, "");
    return numeric ? stripped.replace(/\D+/g, "") : stripped.replace(/[^a-zA-Z0-9]+/g, "").toUpperCase();
  };

  const commit = (nextDigits: string[]) => {
    const next = nextDigits.join("").slice(0, length);
    setCode(next);
    if (next.length === length) onComplete?.(next);
  };

  const handleInput = (index: number, raw: string) => {
    if (locked) return;
    const clean = sanitize(raw);
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      commit(next);
      return;
    }
    const chars = clean.split("");
    const next = [...digits];
    chars.forEach((ch, offset) => {
      if (index + offset < length) next[index + offset] = ch;
    });
    commit(next);
    const target = Math.min(length - 1, index + chars.length);
    refs.current[target]?.focus();
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      commit(next);
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      refs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const nextEmpty = digits.findIndex((d) => !d);
      refs.current[nextEmpty === -1 ? length - 1 : nextEmpty]?.focus();
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = sanitize(event.clipboardData.getData("text"));
    if (!pasted) return;
    event.preventDefault();
    handleInput(index, pasted);
  };

  return (
    <div className={cx("cf-field cf-otp-root", className)} data-align={align} data-status={status}>
      <span id={`${id}-label`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>{label}</span>
      {status === "success" ? (
        <div role="status" aria-live="polite" className="cf-otp-verified">
          <CheckIcon />
          <span>{successLabel}</span>
        </div>
      ) : (
        <div role="group" aria-labelledby={`${id}-label`} aria-busy={status === "verifying" || undefined} className="cf-otp">
          {digits.map((digit, index) => (
            <Fragment key={index}>
              {sepIndex > 0 && index === sepIndex && <span className="cf-otp-sep" aria-hidden="true">–</span>}
              <input
                ref={(el) => { refs.current[index] = el; }}
                type={mask ? "password" : "text"}
                inputMode={numeric ? "numeric" : "text"}
                autoComplete={index === 0 ? "one-time-code" : "off"}
                maxLength={length}
                aria-label={`${label} digit ${index + 1} of ${length}`}
                aria-invalid={Boolean(shownError) || undefined}
                aria-describedby={shownError ? `${id}-err` : hint ? `${id}-hint` : undefined}
                disabled={locked}
                className="cf-input cf-otp-slot"
                value={digit}
                onChange={(event) => handleInput(index, event.target.value)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                onPaste={(event) => handlePaste(index, event)}
              />
            </Fragment>
          ))}
        </div>
      )}
      {shownError ? (
        <p id={`${id}-err`} className="cf-field-error" role="status" aria-live="polite">{shownError}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>
      )}
      {onResend && status !== "success" && (
        <div className="cf-otp-resend" role="status" aria-live="polite">
          <span className="cf-muted">Didn&apos;t get a code? </span>
          {countdown > 0 ? (
            <span className="cf-time">Resend in {countdown}s</span>
          ) : (
            <button
              type="button"
              className="cf-link-btn"
              disabled={locked}
              onClick={() => {
                setCountdown(resendIn);
                onResend();
              }}
            >
              Resend
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export interface RatingProps {
  label?: string;
  value?: number | null;
  defaultValue?: number | null;
  /** affectUI 1:1 callback (`null` when cleared). */
  onValueChange?: (value: number | null) => void;
  /** Coface callback (`0` when cleared). */
  onChange?: (value: number) => void;
  max?: number;
  readOnly?: boolean;
  disabled?: boolean;
  /** Pressing the chosen rating again or pressing Delete clears it. */
  allowClear?: boolean;
  /** affectUI 1:1 variant (`"stars" | "thumbs"`). */
  variant?: "stars" | "thumbs";
  /** Alias for `variant` (`"star" | "thumb"`). */
  kind?: "star" | "thumb";
  size?: "sm" | "md" | "lg";
  /** Custom spoken label for stars and read-only values. */
  getValueLabel?: (value: number, max: number) => string;
  /** Accessible names for thumbs buttons. */
  labels?: { up?: string; down?: string };
  name?: string;
  className?: string;
}

/** Star rating or thumbs-up/down rating. Read-only mode supports fractional values. */
export function Rating({
  label = "Rating", value, defaultValue = 0, onValueChange, onChange, max = 5,
  readOnly = false, disabled = false, allowClear = true, variant, kind,
  size = "md", getValueLabel, labels, name, className,
}: RatingProps) {
  const normalizedControlled = value === undefined ? undefined : (value ?? 0);
  const [score, setRawScore] = useControlled(normalizedControlled, defaultValue ?? 0, (next) => {
    onChange?.(next);
    onValueChange?.(next === 0 ? null : next);
  });
  const [hover, setHover] = useState<number | null>(null);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();
  const mode = variant === "thumbs" || kind === "thumb" ? "thumbs" : "stars";

  if (mode === "thumbs") {
    const upLabel = labels?.up ?? "Thumbs up";
    const downLabel = labels?.down ?? "Thumbs down";
    const toggleThumb = (target: 1 | -1) => {
      if (readOnly || disabled) return;
      const next = score === target && allowClear ? 0 : target;
      setRawScore(next);
    };
    return (
      <div className={cx("cf-rating", className)} data-size={size} role="radiogroup" aria-label={label}>
        {name && <input type="hidden" name={name} value={score ? String(score) : ""} />}
        <button
          type="button"
          role="radio"
          className="cf-reaction"
          aria-checked={score === 1}
          aria-label={upLabel}
          disabled={readOnly || disabled}
          onClick={() => toggleThumb(1)}
        >
          <span aria-hidden="true">👍</span>
        </button>
        <button
          type="button"
          role="radio"
          className="cf-reaction"
          aria-checked={score === -1}
          aria-label={downLabel}
          disabled={readOnly || disabled}
          onClick={() => toggleThumb(-1)}
        >
          <span aria-hidden="true">👎</span>
        </button>
      </div>
    );
  }

  if (readOnly) {
    const spoken = score > 0
      ? (getValueLabel ? getValueLabel(score, max) : `${label}: ${score} out of ${max}`)
      : "No rating";
    return (
      <div className={cx("cf-rating", className)} data-size={size} role="img" aria-label={spoken}>
        {Array.from({ length: max }, (_, index) => {
          const fill = Math.max(0, Math.min(1, score - index));
          return (
            <span key={index} className="cf-star" data-filled={fill >= 0.5 || undefined} data-half={(fill >= 0.25 && fill < 0.75) || undefined} aria-hidden="true">
              {fill >= 0.5 ? "★" : "☆"}
            </span>
          );
        })}
        <span className="cf-time">{score.toFixed(1)}</span>
      </div>
    );
  }

  const activeVisual = hover ?? score;
  const focusAndSet = (star: number) => {
    const clamped = Math.max(1, Math.min(max, star));
    setRawScore(clamped);
    refs.current[clamped - 1]?.focus();
  };

  return (
    <div
      className={cx("cf-rating", className)}
      data-size={size}
      role="radiogroup"
      aria-label={label}
      onPointerLeave={() => setHover(null)}
    >
      {name && <input type="hidden" name={name} value={score > 0 ? String(score) : ""} />}
      {Array.from({ length: max }, (_, index) => {
        const star = index + 1;
        const tabStop = score > 0 ? score === star : star === 1;
        const starLabel = getValueLabel ? getValueLabel(star, max) : `${star} ${star === 1 ? "star" : "stars"}`;
        return (
          <button
            key={star}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="radio"
            name={id}
            tabIndex={disabled ? -1 : tabStop ? 0 : -1}
            disabled={disabled}
            aria-checked={score === star}
            aria-label={starLabel}
            className="cf-star-btn"
            data-filled={star <= activeVisual || undefined}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(star); }}
            onClick={() => setRawScore(score === star && allowClear ? 0 : star)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowUp") {
                event.preventDefault();
                focusAndSet(score > 0 ? score + 1 : 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
                event.preventDefault();
                focusAndSet(score > 1 ? score - 1 : 1);
              } else if (event.key === "Home") {
                event.preventDefault();
                focusAndSet(1);
              } else if (event.key === "End") {
                event.preventDefault();
                focusAndSet(max);
              } else if ((event.key === "Delete" || event.key === "Backspace") && allowClear) {
                event.preventDefault();
                setRawScore(0);
              }
            }}
          >
            <span aria-hidden="true">{star <= activeVisual ? "★" : "☆"}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface TagInputProps extends FieldShellProps {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  placeholder?: string;
  /** Cleans a tag before validation/insertion (defaults to `trim`). */
  normalize?: (tag: string) => string;
  /** Also split on spaces when typing or pasting. */
  splitOnSpace?: boolean;
  /** Maximum number of chips (affectUI 1:1 prop; shows `"3/10"` counter). */
  max?: number;
  /** Alias for `max`. */
  maxTags?: number;
  /** Show an initial avatar circle on every chip. */
  avatar?: boolean;
  validate?: (tag: string) => string | null;
  suggestions?: string[];
  name?: string;
}

/** Multi-value field rendered as removable, validated chips. */
export function TagInput({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = [], onChange, placeholder = "Add tag…",
  normalize = (t) => t.trim(), splitOnSpace = false, max, maxTags,
  avatar = false, validate, suggestions = [], name,
}: TagInputProps) {
  const limit = max ?? maxTags;
  const [tags, setTags] = useControlled(value, defaultValue, onChange);
  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [flashedTag, setFlashedTag] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const shownError = error ?? localError;

  const addMany = (rawList: string[]) => {
    let nextTags = [...tags];
    for (const raw of rawList) {
      const clean = normalize(raw);
      if (!clean) continue;
      if (limit !== undefined && nextTags.length >= limit) {
        setLocalError(`Up to ${limit} tags allowed.`);
        break;
      }
      if (nextTags.includes(clean)) {
        setFlashedTag(clean);
        setTimeout(() => setFlashedTag(null), 500);
        setLocalError(`${clean} is already added.`);
        continue;
      }
      const reason = validate?.(clean);
      if (reason) {
        setLocalError(reason);
        return;
      }
      setLocalError(null);
      nextTags = [...nextTags, clean];
    }
    if (nextTags.length !== tags.length) {
      setTags(nextTags);
      setDraft("");
    }
  };

  const addTag = (raw: string) => {
    const splitter = splitOnSpace ? /[,\n\s]+/ : /[,\n]+/;
    addMany(raw.split(splitter));
  };

  const removeTag = (index: number) => {
    setLocalError(null);
    setTags(tags.filter((_, other) => other !== index));
    inputRef.current?.focus();
  };

  return (
    <div className={cx("cf-field", className)}>
      {label !== undefined && (
        <label htmlFor={`${id}-input`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </label>
      )}
      {name && tags.map((tag) => <input key={tag} type="hidden" name={name} value={tag} />)}
      <div className="cf-input cf-tag-box" data-invalid={Boolean(shownError) || undefined} data-disabled={disabled || undefined} onClick={() => inputRef.current?.focus()}>
        {tags.map((tag, index) => (
          <span key={tag} className="cf-tag-chip" data-flash={flashedTag === tag || undefined}>
            {avatar && <span className="cf-tag-avatar" aria-hidden="true">{tag.slice(0, 1).toUpperCase()}</span>}
            <span>{tag}</span>
            {!disabled && (
              <button type="button" aria-label={`Remove ${tag}`} onClick={(event) => { event.stopPropagation(); removeTag(index); }}>
                <CloseIcon />
              </button>
            )}
          </span>
        ))}
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          disabled={disabled}
          placeholder={tags.length === 0 ? placeholder : ""}
          list={suggestions.length > 0 ? `${id}-list` : undefined}
          aria-label={label === undefined ? placeholder : undefined}
          aria-invalid={Boolean(shownError) || undefined}
          aria-describedby={shownError ? `${id}-err` : hint ? `${id}-hint` : undefined}
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setLocalError(null); }}
          onPaste={(event) => {
            const text = event.clipboardData.getData("text");
            if (/[,\n]/.test(text) || (splitOnSpace && /\s/.test(text))) {
              event.preventDefault();
              addTag(text);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "," || (splitOnSpace && event.key === " ")) {
              event.preventDefault();
              addTag(draft);
            } else if (event.key === "Escape" && draft) {
              event.preventDefault();
              setDraft("");
              setLocalError(null);
            } else if (event.key === "Backspace" && !draft && tags.length > 0) {
              removeTag(tags.length - 1);
            }
          }}
        />
        {suggestions.length > 0 && (
          <datalist id={`${id}-list`}>
            {suggestions.filter((s) => !tags.includes(s)).map((s) => <option key={s} value={s} />)}
          </datalist>
        )}
      </div>
      {(shownError || hint || limit !== undefined) && (
        <div className="cf-field-foot">
          {shownError ? (
            <p id={`${id}-err`} className="cf-field-error" role="alert">{shownError}</p>
          ) : (
            hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>
          )}
          {limit !== undefined && <span className="cf-field-count">{tags.length}/{limit}</span>}
        </div>
      )}
    </div>
  );
}
