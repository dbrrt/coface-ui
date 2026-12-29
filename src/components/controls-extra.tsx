"use client";
import { NumberField } from "@base-ui/react/number-field";
import { useId, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CloseIcon, MinusIcon, PlusIcon } from "../lib/icons.js";
import { FormField, type FieldShellProps } from "./fields.js";

export interface ReactionItem {
  emoji: string;
  label?: string;
  count: number;
  reacted?: boolean;
}

export interface ReactionBarProps {
  reactions: ReactionItem[];
  onToggle?: (emoji: string) => void;
  "aria-label"?: string;
  className?: string;
}

/** Compact reaction toggles with live counts. */
export function ReactionBar({ reactions, onToggle, "aria-label": ariaLabel = "Reactions", className }: ReactionBarProps) {
  return (
    <div role="group" aria-label={ariaLabel} className={cx("cf-reactions", className)}>
      {reactions.map((item) => (
        <button
          key={item.emoji}
          type="button"
          className="cf-reaction"
          aria-pressed={Boolean(item.reacted)}
          aria-label={item.label ? `${item.label}, ${item.count}` : `${item.emoji}, ${item.count}`}
          onClick={() => onToggle?.(item.emoji)}
        >
          <span aria-hidden="true">{item.emoji}</span>
          <span className="cf-time">{item.count}</span>
        </button>
      ))}
    </div>
  );
}

export interface NumberInputProps extends FieldShellProps {
  value?: number | null;
  defaultValue?: number;
  onChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: Intl.NumberFormatOptions;
  name?: string;
}

/** Numeric stepper with hold-to-repeat buttons and keyboard stepping. */
export function NumberInput({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue, onChange, min, max, step = 1, format, name,
}: NumberInputProps) {
  return (
    <FormField {...{ label, hideLabel, hint, error, optional, required, disabled, className }}>
      <NumberField.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next) => onChange?.(next)}
        min={min}
        max={max}
        step={step}
        format={format}
        disabled={disabled}
        required={required}
        name={name}
      >
        <NumberField.Group className="cf-input cf-number">
          <NumberField.Decrement className="cf-number-btn" aria-label="Decrease">
            <MinusIcon />
          </NumberField.Decrement>
          <NumberField.Input className="cf-number-input" />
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
  mask?: boolean;
}

/** Verification code entry with paste support and slot-by-slot keyboard navigation. */
export function OtpInput({
  label = "Verification code", hideLabel, hint, error, disabled, className,
  length = 6, value, defaultValue = "", onChange, onComplete, mask = false,
}: OtpInputProps) {
  const [code, setCode] = useControlled(value, defaultValue, onChange);
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const id = useId();
  const digits = Array.from({ length }, (_, index) => code[index] ?? "");

  const commit = (nextDigits: string[]) => {
    const next = nextDigits.join("").slice(0, length);
    setCode(next);
    if (next.length === length) onComplete?.(next);
  };

  const handleInput = (index: number, raw: string) => {
    const clean = raw.replace(/\s+/g, "");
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
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\s+/g, "");
    if (!pasted) return;
    event.preventDefault();
    handleInput(index, pasted);
  };

  return (
    <div className={cx("cf-field", className)}>
      <span id={`${id}-label`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>{label}</span>
      <div role="group" aria-labelledby={`${id}-label`} className="cf-otp">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => { refs.current[index] = el; }}
            type={mask ? "password" : "text"}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={length}
            aria-label={`${label} digit ${index + 1} of ${length}`}
            aria-invalid={Boolean(error) || undefined}
            disabled={disabled}
            className="cf-input cf-otp-slot"
            value={digit}
            onChange={(event) => handleInput(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
          />
        ))}
      </div>
      {error ? <p className="cf-field-error">{error}</p> : hint && <p className="cf-field-hint">{hint}</p>}
    </div>
  );
}

export interface RatingProps {
  label: string;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  max?: number;
  readOnly?: boolean;
  kind?: "star" | "thumb";
  className?: string;
}

/** Star rating or thumbs-up/down rating. Read-only mode supports fractional values. */
export function Rating({
  label, value, defaultValue = 0, onChange, max = 5, readOnly = false, kind = "star", className,
}: RatingProps) {
  const [score, setScore] = useControlled(value, defaultValue, onChange);
  const id = useId();

  if (kind === "thumb") {
    return (
      <div className={cx("cf-rating", className)} role="group" aria-label={label}>
        <button type="button" className="cf-reaction" aria-pressed={score === 1} aria-label="Thumbs up" disabled={readOnly} onClick={() => setScore(score === 1 ? 0 : 1)}>
          <span aria-hidden="true">👍</span>
        </button>
        <button type="button" className="cf-reaction" aria-pressed={score === -1} aria-label="Thumbs down" disabled={readOnly} onClick={() => setScore(score === -1 ? 0 : -1)}>
          <span aria-hidden="true">👎</span>
        </button>
      </div>
    );
  }

  if (readOnly) {
    return (
      <div className={cx("cf-rating", className)} role="img" aria-label={`${label}: ${score} out of ${max}`}>
        {Array.from({ length: max }, (_, index) => {
          const fill = Math.max(0, Math.min(1, score - index));
          return (
            <span key={index} className="cf-star" data-filled={fill >= 0.5 || undefined} aria-hidden="true">
              {fill >= 0.5 ? "★" : "☆"}
            </span>
          );
        })}
        <span className="cf-time">{score.toFixed(1)}</span>
      </div>
    );
  }

  return (
    <div className={cx("cf-rating", className)} role="radiogroup" aria-label={label}>
      {Array.from({ length: max }, (_, index) => {
        const star = index + 1;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            name={id}
            aria-checked={score === star}
            aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
            className="cf-star-btn"
            data-filled={star <= score || undefined}
            onClick={() => setScore(star)}
          >
            <span aria-hidden="true">{star <= score ? "★" : "☆"}</span>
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
  maxTags?: number;
  validate?: (tag: string) => string | null;
  suggestions?: string[];
}

/** Multi-value field rendered as removable, validated chips. */
export function TagInput({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = [], onChange, placeholder = "Add tag…", maxTags, validate, suggestions = [],
}: TagInputProps) {
  const [tags, setTags] = useControlled(value, defaultValue, onChange);
  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const shownError = error ?? localError;

  const addTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (maxTags !== undefined && tags.length >= maxTags) {
      setLocalError(`Up to ${maxTags} tags allowed.`);
      return;
    }
    if (tags.includes(clean)) {
      setLocalError(`${clean} is already added.`);
      return;
    }
    const reason = validate?.(clean);
    if (reason) {
      setLocalError(reason);
      return;
    }
    setLocalError(null);
    setTags([...tags, clean]);
    setDraft("");
  };

  const removeTag = (index: number) => {
    setLocalError(null);
    setTags(tags.filter((_, other) => other !== index));
    inputRef.current?.focus();
  };

  return (
    <div className={cx("cf-field", className)}>
      <label htmlFor={`${id}-input`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
        {label}
        {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
        {optional && <span className="cf-field-optional"> Optional</span>}
      </label>
      <div className="cf-input cf-tag-box" data-invalid={Boolean(shownError) || undefined} data-disabled={disabled || undefined} onClick={() => inputRef.current?.focus()}>
        {tags.map((tag, index) => (
          <span key={tag} className="cf-tag-chip">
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
          aria-invalid={Boolean(shownError) || undefined}
          aria-describedby={shownError ? `${id}-err` : hint ? `${id}-hint` : undefined}
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setLocalError(null); }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              addTag(draft);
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
      {shownError ? <p id={`${id}-err`} className="cf-field-error" role="alert">{shownError}</p> : hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
    </div>
  );
}
