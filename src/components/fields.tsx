"use client";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Field } from "@base-ui/react/field";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon, EyeIcon, EyeOffIcon, MinusIcon } from "../lib/icons.js";

export interface FieldShellProps {
  label: ReactNode;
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
  /** Shown at the end of the message row, for example a character count. */
  count?: ReactNode;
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
  count,
  className,
  children,
}: FormFieldProps) {
  return (
    <Field.Root className={cx("cf-field", className)} invalid={Boolean(error)} disabled={disabled}>
      <Field.Label className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
        {label}
        {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
        {optional && <span className="cf-field-optional"> Optional</span>}
      </Field.Label>
      {children}
      {(error || hint || count) && (
        <div className="cf-field-foot">
          {error ? (
            <Field.Error match className="cf-field-error">{error}</Field.Error>
          ) : (
            hint && <Field.Description className="cf-field-hint">{hint}</Field.Description>
          )}
          {count && <span className="cf-field-count">{count}</span>}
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
    Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "prefix" | "className"> {
  prefix?: ReactNode;
  suffix?: ReactNode;
  clearable?: boolean;
}

export function TextField({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = "", onChange, prefix, suffix, clearable, type = "text", maxLength, ...rest
}: TextFieldProps) {
  const [text, setText] = useControlled(value, defaultValue, onChange);
  const [revealed, setRevealed] = useState(false);
  const password = type === "password";
  return (
    <FormField
      {...{ label, hideLabel, hint, error, optional, required, disabled, className }}
      count={maxLength !== undefined && `${text.length}/${maxLength}`}
    >
      <div className="cf-input">
        {prefix && <span className="cf-input-affix">{prefix}</span>}
        <Field.Control
          {...rest}
          type={password && revealed ? "text" : type}
          required={required}
          maxLength={maxLength}
          value={text}
          onValueChange={setText}
        />
        {clearable && text && !disabled && (
          <button type="button" className="cf-input-action" aria-label="Clear" onClick={() => setText("")}>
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
        {suffix && <span className="cf-input-affix">{suffix}</span>}
      </div>
    </FormField>
  );
}

export interface TextAreaProps
  extends FieldShellProps,
    TextValueProps,
    Omit<ComponentProps<"textarea">, "value" | "defaultValue" | "onChange" | "className"> {
  /** Called on ⌘ Enter or Ctrl Enter. */
  onSubmitShortcut?: (value: string) => void;
}

export function TextArea({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = "", onChange, onSubmitShortcut, onKeyDown, maxLength, rows = 3, ...rest
}: TextAreaProps) {
  const [text, setText] = useControlled(value, defaultValue, onChange);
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
      count={maxLength !== undefined && `${text.length}/${maxLength}`}
    >
      <Field.Control
        className="cf-textarea"
        required={required}
        value={text}
        onValueChange={setText}
        render={<textarea {...rest} rows={rows} maxLength={maxLength} onKeyDown={handleKeyDown} />}
      />
    </FormField>
  );
}

interface ChoiceProps {
  label: ReactNode;
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

function ChoiceText({ label, description }: Pick<ChoiceProps, "label" | "description">) {
  return (
    <span className="cf-choice-text">
      <Field.Label className="cf-choice-label">{label}</Field.Label>
      {description && <Field.Description className="cf-field-hint">{description}</Field.Description>}
    </span>
  );
}

export interface CheckboxProps extends ChoiceProps {
  /** Some, but not all, of a group is selected. */
  indeterminate?: boolean;
}

export function Checkbox({ label, description, onChange, disabled, className, ...rest }: CheckboxProps) {
  return (
    <Field.Root className={cx("cf-choice", className)} disabled={disabled}>
      <BaseCheckbox.Root {...rest} className="cf-checkbox" onCheckedChange={(checked) => onChange?.(checked)}>
        <BaseCheckbox.Indicator className="cf-checkbox-mark">
          {rest.indeterminate ? <MinusIcon /> : <CheckIcon />}
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      <ChoiceText label={label} description={description} />
    </Field.Root>
  );
}

export interface SwitchProps extends ChoiceProps {
  /** Put the switch at the end of the row, for settings lists. */
  align?: "start" | "end";
}

export function Switch({ label, description, onChange, disabled, align = "start", className, ...rest }: SwitchProps) {
  return (
    <Field.Root className={cx("cf-choice", className)} data-align={align} disabled={disabled}>
      <BaseSwitch.Root {...rest} className="cf-switch" onCheckedChange={(checked) => onChange?.(checked)}>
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
  disabled?: boolean;
}

export interface SelectProps extends FieldShellProps {
  options: SelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  name?: string;
}

export function Select({
  label, hideLabel, hint, error, optional, required, disabled, className,
  options, value, defaultValue, onChange, placeholder = "Select…", name,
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
      >
        <BaseSelect.Label className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </BaseSelect.Label>
        <BaseSelect.Trigger className="cf-input cf-select">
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
