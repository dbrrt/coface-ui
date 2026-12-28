"use client";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { Tooltip } from "./overlays.js";
import { Spinner } from "./status.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ControlSize = "sm" | "md";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ControlSize;
  /** Icon before the label. */
  icon?: ReactNode;
  /** Shows a spinner and ignores presses, keeping focus and width. */
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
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
      data-variant={variant}
      data-size={size}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends Omit<ComponentProps<"button">, "children"> {
  /** Accessible name, also shown as the tooltip. */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  size?: ControlSize;
  /** Makes it a toggle and sets its state. */
  pressed?: boolean;
  /** Hide the tooltip when the label is already visible nearby. */
  tooltip?: boolean;
}

export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  pressed,
  tooltip = true,
  className,
  ...rest
}: IconButtonProps) {
  const button = (
    <button
      type="button"
      {...rest}
      aria-label={label}
      aria-pressed={pressed}
      className={cx("cf-button cf-icon-button", className)}
      data-variant={variant}
      data-size={size}
    >
      {icon}
    </button>
  );
  return tooltip ? <Tooltip content={label}>{button}</Tooltip> : button;
}

export interface ToggleOption {
  value: string;
  label: string;
  icon?: ReactNode;
  /** Show only the icon; the label stays as the accessible name. */
  iconOnly?: boolean;
  disabled?: boolean;
}

export interface ToggleGroupProps {
  "aria-label": string;
  options: ToggleOption[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  /** Allow several options at once. */
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
}

export function ToggleGroup({ options, onChange, className, ...rest }: ToggleGroupProps) {
  return (
    <BaseToggleGroup {...rest} onValueChange={(value) => onChange?.(value)} className={cx("cf-toggle-group", className)}>
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option.iconOnly ? option.label : undefined}
          className="cf-toggle"
        >
          {option.icon}
          {!option.iconOnly && option.label}
        </Toggle>
      ))}
    </BaseToggleGroup>
  );
}
