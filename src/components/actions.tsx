"use client";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { Tooltip } from "./overlays.js";
import { Spinner } from "./status.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "destructive" | "outline";
export type ControlSize = "sm" | "md" | "lg";

function normalizeVariant(variant: ButtonVariant | "solid" | "outlined"): "primary" | "secondary" | "ghost" | "danger" {
  if (variant === "destructive") return "danger";
  if (variant === "outline" || variant === "outlined") return "secondary";
  if (variant === "solid") return "primary";
  return variant;
}

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ControlSize;
  /** Icon before the label. */
  icon?: ReactNode;
  /** Icon after the label. */
  iconRight?: ReactNode;
  /** Shows a spinner and ignores presses, keeping focus and width. */
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  loading = false,
  className,
  children,
  onClick,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={loading ? "button" : type}
      className={cx("cf-button", className)}
      data-variant={normalizeVariant(variant)}
      data-size={size}
      data-loading={loading || undefined}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
    >
      {loading ? <Spinner /> : icon}
      {children}
      {iconRight}
    </button>
  );
}

export interface IconButtonProps extends Omit<ComponentProps<"button">, "children"> {
  /** Accessible name, also shown as the tooltip. */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant | "solid" | "outlined";
  size?: ControlSize;
  /** Makes it a toggle and sets its state. */
  pressed?: boolean;
  /** Tooltip text; defaults to `label`. Pass `""` to omit the tooltip. */
  title?: string;
  /** Hide the tooltip when the label is already visible nearby. */
  tooltip?: boolean;
}

export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  pressed,
  title,
  tooltip = true,
  className,
  ...rest
}: IconButtonProps) {
  const tipText = title !== undefined ? title : label;
  const showTooltip = tooltip && tipText !== "";
  const button = (
    <button
      type="button"
      {...rest}
      aria-label={label}
      aria-pressed={pressed}
      className={cx("cf-button cf-icon-button", className)}
      data-variant={normalizeVariant(variant)}
      data-size={size}
    >
      <span aria-hidden="true" className="cf-icon-wrap">{icon}</span>
    </button>
  );
  return showTooltip ? <Tooltip content={tipText}>{button}</Tooltip> : button;
}

export interface ToggleOption {
  value: string;
  label?: ReactNode;
  icon?: ReactNode;
  /** Accessible name (and tooltip) for icon-only items. */
  ariaLabel?: string;
  /** Show only the icon; the label stays as the accessible name. */
  iconOnly?: boolean;
  disabled?: boolean;
}

export type ToggleGroupItem = ToggleOption;

export interface ToggleGroupProps {
  "aria-label"?: string;
  /** affectUI 1:1 prop name for toggle items. */
  items?: ToggleGroupItem[];
  /** Coface prop alias for toggle items. */
  options?: ToggleOption[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  /** `"multiple"` allows any number on; `"single"` allows at most one. */
  type?: "multiple" | "single";
  /** Allow several options at once (alias for `type="multiple"`). */
  multiple?: boolean;
  variant?: "tray" | "buttons";
  size?: ControlSize;
  disabled?: boolean;
  className?: string;
}

export function ToggleGroup({
  "aria-label": ariaLabel = "Options",
  items,
  options,
  onChange,
  type,
  multiple,
  variant = "tray",
  size = "md",
  className,
  ...rest
}: ToggleGroupProps) {
  const list = items ?? options ?? [];
  const isMultiple = type ? type === "multiple" : (multiple ?? Boolean(items));
  return (
    <BaseToggleGroup
      {...rest}
      aria-label={ariaLabel}
      multiple={isMultiple}
      onValueChange={(value) => onChange?.(value)}
      className={cx("cf-toggle-group", className)}
      data-variant={variant}
      data-size={size}
    >
      {list.map((option) => {
        const isIconOnly = option.iconOnly || (!option.label && Boolean(option.icon));
        const accessibleLabel = option.ariaLabel ?? (isIconOnly && typeof option.label === "string" ? option.label : undefined);
        const btn = (
          <Toggle
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            aria-label={accessibleLabel}
            className="cf-toggle"
          >
            {option.icon}
            {!option.iconOnly && option.label && <span className="cf-toggle-label">{option.label}</span>}
          </Toggle>
        );
        return isIconOnly && accessibleLabel ? <Tooltip key={option.value} content={accessibleLabel}>{btn}</Tooltip> : btn;
      })}
    </BaseToggleGroup>
  );
}
