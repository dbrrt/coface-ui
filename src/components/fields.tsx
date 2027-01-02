"use client";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Field } from "@base-ui/react/field";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { useId, useState, type ComponentProps, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon, CopyIcon, EyeIcon, EyeOffIcon, MinusIcon } from "../lib/icons.js";

export type FieldSize = "sm" | "md" | "lg";

export interface FieldShellProps {
  label?: ReactNode;
  /** Keep the label for assistive technology only. */
  hideLabel?: boolean;
  hint?: ReactNode;
  /** Replaces the hint and marks the control invalid. */
  error?: ReactNode;
  optional?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export interface FormFieldProps extends FieldShellProps {
  /** Shown at the end of the message row, for example a character count (affectUI 1:1 prop). */
  counter?: ReactNode;
  /** Alias for `counter`. */
  count?: ReactNode;
  /** Explicit `for` id on the label when wrapping a non-Base UI control. */
  htmlFor?: string;
  children: ReactNode;
}

/** Label, hint and error around a control. Pair it with `FieldControl` or any Base UI input. */
export function FormField({
  label,
  hideLabel,
  hint,
  error,
  optional,
  required,
  disabled,
  counter,
  count,
  htmlFor,
  className,
  children,
}: FormFieldProps) {
  const endCount = counter ?? count;
  return (
    <Field.Root className={cx("cf-field", className)} invalid={Boolean(error)} disabled={disabled}>
      {label !== undefined && (
        <Field.Label htmlFor={htmlFor} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </Field.Label>
      )}
      {children}
      {(error || hint || endCount) && (
        <div className="cf-field-foot" dir="auto">
          {error ? (
            <Field.Error match className="cf-field-error">{error}</Field.Error>
          ) : (
            hint && <Field.Description className="cf-field-hint">{hint}</Field.Description>
          )}
          {endCount && <span className="cf-field-count">{endCount}</span>}
        </div>
      )}
    </Field.Root>
  );
}

export const FieldControl = Field.Control;

type TextValueProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
};

export interface TextFieldProps
  extends FieldShellProps,
    TextValueProps,
    Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "prefix" | "size" | "className"> {
  size?: FieldSize;
  prefix?: ReactNode;
  suffix?: ReactNode;
  clearable?: boolean;
  copyable?: boolean;
  /** Show `"12/40"` under the field when `maxLength` is set (true by default when `maxLength` is set). */
  counter?: boolean;
  /** Called after `×` or `Escape` clears the field. */
  onClear?: () => void;
  /** Extra class on the `<input>` element itself. */
  inputClassName?: string;
}

export function TextField({
  label, hideLabel, hint, error, optional, required, disabled, className,
  size = "md", value, defaultValue = "", onChange, prefix, suffix, clearable, copyable = false,
  counter, onClear, inputClassName, type = "text", maxLength, onKeyDown, "aria-label": ariaLabel, placeholder, ...rest
}: TextFieldProps) {
  const [text, setText] = useControlled(value, defaultValue, onChange);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const password = type === "password";
  const showCounter = (counter ?? true) && maxLength !== undefined;
  const overLimit = maxLength !== undefined && text.length > maxLength;

  const clear = () => {
    setText("");
    onClear?.();
  };

  const handleCopy = () => {
    void navigator.clipboard?.writeText?.(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (clearable && text && !disabled && event.key === "Escape") {
      event.preventDefault();
      clear();
    }
  };

  return (
    <FormField
      {...{ label, hideLabel, hint, error, optional, required, disabled, className }}
      counter={showCounter && <span data-over={overLimit || undefined}>{text.length}/{maxLength}</span>}
    >
      <div className="cf-input" data-size={size}>
        {prefix && <span className="cf-input-affix">{prefix}</span>}
        <Field.Control
          {...rest}
          className={inputClassName}
          type={password && revealed ? "text" : type}
          placeholder={placeholder}
          aria-label={ariaLabel ?? (label === undefined ? placeholder : undefined)}
          required={required}
          maxLength={maxLength}
          dir="auto"
          value={text}
          onKeyDown={handleKeyDown}
          onValueChange={setText}
        />
        {clearable && text && !disabled && (
          <button type="button" tabIndex={-1} className="cf-input-action" aria-label="Clear" onClick={clear}>
            <CloseIcon />
          </button>
        )}
        {password && (
          <button
            type="button"
            className="cf-input-action"
            aria-label="Show password"
            aria-pressed={revealed}
            disabled={disabled}
            onClick={() => setRevealed(!revealed)}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
        {copyable && (
          <button
            type="button"
            className="cf-input-action"
            data-copied={copied || undefined}
            aria-label={copied ? "Copied" : "Copy"}
            disabled={disabled}
            onClick={handleCopy}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
        )}
        {copied && <span className="cf-sr-only" role="status" aria-live="polite">Copied</span>}
        {suffix && <span className="cf-input-affix">{suffix}</span>}
      </div>
    </FormField>
  );
}

/** Alias for `TextField`. */
export const Input = TextField;

export interface TextAreaProps
  extends FieldShellProps,
    TextValueProps,
    Omit<ComponentProps<"textarea">, "value" | "defaultValue" | "onChange" | "className"> {
  /** Called on ⌘ Enter or Ctrl Enter. */
  onSubmitShortcut?: (value: string) => void;
  /** Show character counter when `maxLength` is set. */
  counter?: boolean;
  /** Height when empty, in lines. */
  minRows?: number;
  /** Max lines before scrolling inside. */
  maxRows?: number;
  /** Shows a corner button to give the field more room. */
  expandable?: boolean;
  /** Lines while expanded. */
  expandedRows?: number;
  /** Controlled expanded state. */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** Extra class on the `<textarea>` element itself. */
  inputClassName?: string;
}

export function TextArea({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = "", onChange, onSubmitShortcut, onKeyDown, maxLength,
  counter, rows, minRows, maxRows = 10, expandable = false, expandedRows = 16,
  expanded: controlledExpanded, onExpandedChange, inputClassName, "aria-label": ariaLabel, placeholder, id: propId, ...rest
}: TextAreaProps) {
  const [text, setText] = useControlled(value, defaultValue, onChange);
  const [isExpanded, setIsExpanded] = useControlled(controlledExpanded, false, onExpandedChange);
  const fallbackId = useId();
  const textareaId = propId ?? `${fallbackId}-ta`;
  const effectiveMinRows = minRows ?? rows ?? 3;
  const shownRows = isExpanded ? expandedRows : effectiveMinRows;
  const showCounter = (counter ?? true) && maxLength !== undefined;
  const overLimit = maxLength !== undefined && text.length > maxLength;

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event);
    if (onSubmitShortcut && event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onSubmitShortcut(text);
    }
  };
  return (
    <FormField
      {...{ label, hideLabel, hint, error, optional, required, disabled, className }}
      counter={showCounter && <span data-over={overLimit || undefined}>{text.length.toLocaleString()}/{maxLength.toLocaleString()}</span>}
    >
      <div className="cf-textarea-wrap" data-expanded={isExpanded || undefined}>
        <Field.Control
          id={textareaId}
          className={cx("cf-textarea", inputClassName)}
          required={required}
          value={text}
          onValueChange={setText}
          render={
            <textarea
              {...rest}
              placeholder={placeholder}
              aria-label={ariaLabel ?? (label === undefined ? placeholder : undefined)}
              aria-keyshortcuts={onSubmitShortcut ? "Meta+Enter Control+Enter" : undefined}
              rows={shownRows}
              style={{ maxHeight: !isExpanded && maxRows ? `${maxRows * 1.5 + 1}em` : undefined, ...rest.style }}
              maxLength={maxLength}
              onKeyDown={handleKeyDown}
            />
          }
        />
        {expandable && (
          <button
            type="button"
            className="cf-textarea-expand"
            aria-label={isExpanded ? "Less room" : "More room"}
            aria-pressed={isExpanded}
            aria-controls={textareaId}
            disabled={disabled}
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? "⤡" : "⤢"}
          </button>
        )}
      </div>
    </FormField>
  );
}

/** Alias for `TextArea`. */
export const Textarea = TextArea;

interface ChoiceProps {
  label?: ReactNode;
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-label"?: string;
  className?: string;
}

function ChoiceText({ label, description, error }: Pick<ChoiceProps, "label" | "description"> & { error?: ReactNode }) {
  if (!label && !description && !error) return null;
  return (
    <span className="cf-choice-text">
      {label !== undefined && <Field.Label className="cf-choice-label">{label}</Field.Label>}
      {description && <Field.Description className="cf-field-hint">{description}</Field.Description>}
      {error && <Field.Error match className="cf-field-error">{error}</Field.Error>}
    </span>
  );
}

export interface CheckboxProps extends ChoiceProps {
  /** Some, but not all, of a group is selected. */
  indeterminate?: boolean;
  /** Marks invalid and shows the error message under the label. */
  error?: ReactNode;
  /** `"card"` renders a full bordered clickable row. */
  variant?: "plain" | "card";
}

export function Checkbox({ label, description, error, variant = "plain", onChange, disabled, className, ...rest }: CheckboxProps) {
  return (
    <Field.Root className={cx("cf-choice", className)} data-variant={variant} invalid={Boolean(error)} disabled={disabled}>
      <BaseCheckbox.Root {...rest} className="cf-checkbox" onCheckedChange={(checked) => onChange?.(checked)}>
        <BaseCheckbox.Indicator className="cf-checkbox-mark">
          {rest.indeterminate ? <MinusIcon /> : <CheckIcon />}
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      <ChoiceText label={label} description={description} error={error} />
    </Field.Root>
  );
}

export interface SwitchProps extends ChoiceProps {
  /** Put the switch at the start or end of the row (affectUI 1:1 prop). */
  placement?: "start" | "end";
  /** Alias for `placement`. */
  align?: "start" | "end";
  size?: "sm" | "md";
}

export function Switch({ label, description, onChange, disabled, placement, align, size = "md", className, ...rest }: SwitchProps) {
  const pos = placement ?? align ?? "start";
  return (
    <Field.Root className={cx("cf-choice", className)} data-align={pos} disabled={disabled}>
      <BaseSwitch.Root {...rest} className="cf-switch" data-size={size} onCheckedChange={(checked) => onChange?.(checked)}>
        <BaseSwitch.Thumb className="cf-switch-thumb" />
      </BaseSwitch.Root>
      <ChoiceText label={label} description={description} />
    </Field.Root>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  description?: ReactNode;
  icon?: ReactNode;
  group?: string;
  avatar?: ReactNode;
  disabled?: boolean;
}

export interface SelectProps extends FieldShellProps {
  options: SelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  size?: FieldSize;
  name?: string;
  "aria-label"?: string;
  ref?: Ref<HTMLButtonElement>;
}

export function Select({
  label, hideLabel, hint, error, optional, required, disabled, className,
  options, value, defaultValue, onChange, placeholder = "Select…", size = "md", name, "aria-label": ariaLabel, ref,
}: SelectProps) {
  return (
    <Field.Root className={cx("cf-field", className)} invalid={Boolean(error)} disabled={disabled}>
      <BaseSelect.Root
        items={options}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next) => onChange?.(next)}
        name={name}
        required={required}
        disabled={disabled}
      >
        {label !== undefined && (
          <BaseSelect.Label className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
            {label}
            {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
            {optional && <span className="cf-field-optional"> Optional</span>}
          </BaseSelect.Label>
        )}
        <BaseSelect.Trigger ref={ref} aria-label={ariaLabel} className="cf-input cf-select" data-size={size}>
          <BaseSelect.Value placeholder={placeholder} className="cf-select-value" />
          <BaseSelect.Icon className="cf-select-icon"><ChevronDownIcon /></BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner className="cf-positioner" sideOffset={4} alignItemWithTrigger={false}>
            <BaseSelect.Popup className="cf-popup cf-menu cf-select-popup">
              <BaseSelect.List>
                {options.map((option) => (
                  <BaseSelect.Item key={option.value} value={option.value} disabled={option.disabled} className="cf-menu-item">
                    {option.icon}
                    <span className="cf-menu-text">
                      <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                      {option.description && <span className="cf-field-hint">{option.description}</span>}
                    </span>
                    <BaseSelect.ItemIndicator className="cf-menu-end"><CheckIcon /></BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      {error ? (
        <Field.Error match className="cf-field-error">{error}</Field.Error>
      ) : (
        hint && <Field.Description className="cf-field-hint">{hint}</Field.Description>
      )}
    </Field.Root>
  );
}
