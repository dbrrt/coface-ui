"use client";
import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import { useEffect, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";

const SPINNER_SIZES: Record<"xs" | "sm" | "md" | "lg", number> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
};

export interface SpinnerProps {
  /** Announced to screen readers. Leave out when nearby text already says it. */
  label?: string;
  size?: "xs" | "sm" | "md" | "lg" | number;
  className?: string;
}

export function Spinner({ label, size = 14, className }: SpinnerProps) {
  const px = typeof size === "number" ? size : SPINNER_SIZES[size];
  return (
    <span
      className={cx("cf-spinner", className)}
      role={label ? "status" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 16 16" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="8" cy="8" r="6" opacity="0.25" />
        <path d="M8 2a6 6 0 016 6" strokeLinecap="round" />
      </svg>
      {label && <span className="cf-sr-only">{label}</span>}
    </span>
  );
}

export interface BadgeProps {
  tone?: Tone;
  variant?: "soft" | "outline" | "solid";
  size?: "sm" | "md" | "lg";
  /** A dot before the label; "live" pulses. */
  dot?: boolean | "live";
  /** Implies a pulsing live dot. */
  live?: boolean;
  /** Makes it a round count badge (formatted up to `max+`). */
  count?: number;
  max?: number;
  icon?: ReactNode;
  onRemove?: () => void;
  "aria-label"?: string;
  className?: string;
  children?: ReactNode;
}

export function Badge({
  tone = "neutral",
  variant = "soft",
  size = "sm",
  dot,
  live,
  count,
  max = 99,
  icon,
  onRemove,
  "aria-label": ariaLabel,
  className,
  children,
}: BadgeProps) {
  const effectiveDot = live ? "live" : dot;
  const hasValidCount = count !== undefined && !Number.isNaN(count);
  const countText = hasValidCount
    ? Math.max(0, count) > max
      ? `${max}+`
      : Math.max(0, Math.round(count)).toLocaleString()
    : undefined;
  const content = countText !== undefined ? countText : children;

  if ((content === undefined || content === null || content === "") && !effectiveDot && !icon) {
    return null;
  }

  return (
    <span
      className={cx("cf-badge", countText !== undefined && "cf-badge-count", className)}
      data-tone={tone}
      data-variant={variant}
      data-size={size}
      aria-label={ariaLabel}
    >
      {effectiveDot && <span className="cf-dot" data-live={effectiveDot === "live" || undefined} aria-hidden="true" />}
      {icon && <span className="cf-badge-icon" aria-hidden="true">{icon}</span>}
      {content}
      {onRemove && (
        <button
          type="button"
          className="cf-badge-remove"
          aria-label={`Remove ${typeof content === "string" ? content : "badge"}`}
          onClick={onRemove}
        >
          <CloseIcon />
        </button>
      )}
    </span>
  );
}

function hash(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + char.codePointAt(0)!) >>> 0;
  return value;
}

/** A symmetric 5×5 mark that is always the same for one id. */
function AgentMark({ id, working }: { id: string; working?: boolean }) {
  const bits = hash(id);
  const cells: ReactNode[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (!((bits >>> (y * 3 + x)) & 1) && !(x === 2 && y === 2)) continue;
      cells.push(
        <rect
          key={`${x}${y}`}
          x={x}
          y={y}
          width="1"
          height="1"
          style={working ? ({ "--cf-cell-delay": `${(x + y) * 120}ms` } as CSSProperties) : undefined}
        />,
      );
      if (x < 2) {
        cells.push(
          <rect
            key={`${4 - x}${y}`}
            x={4 - x}
            y={y}
            width="1"
            height="1"
            style={working ? ({ "--cf-cell-delay": `${(4 - x + y) * 120}ms` } as CSSProperties) : undefined}
          />,
        );
      }
    }
  }
  return (
    <svg
      viewBox="-1.5 -1.5 8 8"
      fill="currentColor"
      shapeRendering="crispEdges"
      data-working={working || undefined}
      aria-hidden="true"
    >
      {cells}
    </svg>
  );
}

const AVATAR_SIZES: Record<"xs" | "sm" | "md" | "lg" | "xl", number> = {
  xs: 20,
  sm: 24,
  md: 28,
  lg: 32,
  xl: 40,
};

function firstGrapheme(word: string): string {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    const first = seg.segment(word)[Symbol.iterator]().next().value;
    if (first?.segment) return first.segment;
  }
  return [...word][0] ?? "";
}

function extractInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const firstG = firstGrapheme(trimmed);
  if (/\p{Extended_Pictographic}/u.test(firstG)) return firstG;
  const suffixes = new Set(["jr", "jr.", "sr", "sr.", "ii", "iii", "iv", "v"]);
  const words = trimmed
    .split(/\s+/)
    .map((w) => w.replace(/^[\s"'([{<]+|[\s"')]}>.,]+$/g, ""))
    .filter((w) => w.length > 0 && !suffixes.has(w.toLowerCase()));
  return words
    .slice(0, 2)
    .map((w) => firstGrapheme(w).toUpperCase())
    .join("");
}

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | number;

export interface AvatarProps {
  name?: string;
  src?: string;
  /** Agents get a generated mark, workspaces a square. */
  kind?: "person" | "agent" | "workspace";
  shape?: "circle" | "square";
  size?: AvatarSize;
  status?: "online" | "away" | "busy";
  ring?: boolean;
  seed?: string;
  color?: string;
  working?: boolean;
  /** Hide from assistive technology when the name is written next to it. */
  decorative?: boolean;
  "aria-hidden"?: boolean;
  className?: string;
}

export function Avatar({
  name = "",
  src,
  kind = "person",
  shape,
  size = 28,
  status,
  ring,
  seed,
  color,
  working,
  decorative,
  "aria-hidden": ariaHidden,
  className,
}: AvatarProps) {
  const px = typeof size === "number" ? size : AVATAR_SIZES[size];
  const resolvedSeed = seed ?? name;
  const resolvedShape = shape ?? (kind === "person" ? "circle" : "square");
  const initials = extractInitials(name);
  const isHidden = Boolean(decorative || ariaHidden || !name);
  const accessibleName = status ? `${name}, ${status}` : name;

  return (
    <BaseAvatar.Root
      className={cx("cf-avatar", className)}
      data-kind={kind}
      data-shape={resolvedShape}
      data-ring={ring || undefined}
      data-status={status}
      style={
        {
          "--cf-avatar-size": `${px}px`,
          "--cf-avatar-hue": hash(resolvedSeed) % 360,
          ...(color ? { color } : {}),
        } as CSSProperties
      }
      {...(isHidden ? { "aria-hidden": true } : { role: "img", "aria-label": accessibleName })}
    >
      {src && <BaseAvatar.Image src={src} alt="" />}
      <BaseAvatar.Fallback>
        {kind === "agent" ? <AgentMark id={resolvedSeed || "agent"} working={working} /> : initials}
      </BaseAvatar.Fallback>
      {status && <span className="cf-avatar-status" data-status={status} aria-hidden="true" />}
    </BaseAvatar.Root>
  );
}

export interface AvatarGroupProps {
  people?: AvatarProps[];
  items?: AvatarProps[];
  max?: number;
  size?: AvatarSize;
  total?: number;
  onOverflowClick?: () => void;
  "aria-label"?: string;
  className?: string;
}

export function AvatarGroup({
  people,
  items,
  max = 4,
  size = 28,
  total,
  onOverflowClick,
  "aria-label": label,
  className,
}: AvatarGroupProps) {
  const list = people ?? items ?? [];
  const px = typeof size === "number" ? size : AVATAR_SIZES[size];
  const shown = list.slice(0, max);
  const rest = list.slice(max);
  const extraCount = total !== undefined ? Math.max(0, total - shown.length) : rest.length;
  const extraText = extraCount > 99 ? "99+" : `+${extraCount}`;
  const extraNames = rest.map((p) => p.name).filter(Boolean).join(", ");
  const extraAria = extraNames ? `${extraCount} more: ${extraNames}` : `${extraCount} more`;

  return (
    <ul className={cx("cf-avatar-group", className)} aria-label={label}>
      {shown.map((person, index) => (
        <li key={person.name || index}><Avatar {...person} size={px} ring /></li>
      ))}
      {extraCount > 0 && (
        <li>
          {onOverflowClick ? (
            <button
              type="button"
              className="cf-avatar cf-avatar-more"
              style={{ "--cf-avatar-size": `${px}px` } as CSSProperties}
              aria-label={extraAria}
              onClick={onOverflowClick}
            >
              {extraText}
            </button>
          ) : (
            <span
              className="cf-avatar cf-avatar-more"
              style={{ "--cf-avatar-size": `${px}px` } as CSSProperties}
              role="img"
              aria-label={extraAria}
            >
              {extraText}
            </span>
          )}
        </li>
      )}
    </ul>
  );
}

const spokenKeys: Record<string, string> = {
  mod: "Control", cmd: "Command", ctrl: "Control", alt: "Alt", opt: "Option", shift: "Shift", enter: "Enter",
  esc: "Escape", up: "Up", down: "Down", left: "Left", right: "Right", backspace: "Backspace", ".": "Period",
};
const keySymbols: Record<string, string> = {
  mod: "Ctrl", cmd: "⌘", ctrl: "Ctrl", alt: "Alt", opt: "⌥", shift: "⇧", enter: "↵",
  esc: "Esc", up: "↑", down: "↓", left: "←", right: "→", backspace: "⌫",
};
const macSymbols: Record<string, string> = {
  ...keySymbols,
  mod: "⌘",
  alt: "⌥",
};
const otherSymbols: Record<string, string> = {
  ...keySymbols,
  cmd: "Ctrl",
  shift: "Shift",
  enter: "Enter",
};

export interface KbdProps {
  /** Joined with +, for example `"mod+k"` or `["mod", "k"]`. `mod` is ⌘ on Apple devices and Ctrl elsewhere. */
  keys?: string | string[];
  size?: "sm" | "md";
  platform?: "mac" | "other";
  className?: string;
  children?: ReactNode;
}

export function Kbd({ keys, size = "sm", platform, className, children }: KbdProps) {
  const [detectedApple, setDetectedApple] = useState(false);
  useEffect(() => {
    if (!platform && typeof navigator !== "undefined") {
      setDetectedApple(/Mac|iPhone|iPad/.test(navigator.userAgent));
    }
  }, [platform]);

  if (!keys && (children === undefined || children === null || children === "")) return null;

  const isMac = platform ? platform === "mac" : detectedApple;
  if (!keys) {
    return (
      <kbd className={cx("cf-kbd", className)} data-size={size}>
        {children}
      </kbd>
    );
  }

  const rawParts = Array.isArray(keys) ? keys : keys.split("+");
  const parts = rawParts.map((k) => k.trim().toLowerCase()).filter(Boolean);
  const resolveKey = (key: string) => (key === "mod" && isMac ? "cmd" : key);
  const symbols = isMac ? macSymbols : platform === "other" ? otherSymbols : keySymbols;

  return (
    <kbd className={cx("cf-kbd", className)} data-size={size}>
      <span aria-hidden="true">
        {parts.map((key, idx) => (
          <span key={`${key}-${idx}`}>{symbols[resolveKey(key)] ?? key.toUpperCase()}</span>
        ))}
      </span>
      <span className="cf-sr-only">
        {parts.map((key) => spokenKeys[resolveKey(key)] ?? key.toUpperCase()).join(" ")}
      </span>
    </kbd>
  );
}

export interface SkeletonProps extends Omit<ComponentProps<"span">, "children"> {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  line?: boolean | number | string;
  lines?: number;
  animated?: boolean;
  variant?: "text" | "circular" | "rectangular";
  shape?: "line" | "box" | "circle";
}

export function Skeleton({
  width = "100%",
  height,
  radius,
  line,
  lines,
  animated = true,
  variant,
  shape,
  className,
  style,
  ...rest
}: SkeletonProps) {
  const resolvedShape: "line" | "box" | "circle" =
    shape ?? (variant === "circular" ? "circle" : variant === "rectangular" ? "box" : "line");

  if (lines && lines > 1) {
    return (
      <span className={cx("cf-skeleton-lines", className)} style={style} aria-hidden="true" {...rest}>
        {Array.from({ length: lines }, (_, idx) => (
          <span
            key={idx}
            className="cf-skeleton"
            data-shape="line"
            data-animated={animated !== false || undefined}
            style={{
              width: idx === lines - 1 ? "72%" : width,
              height: height ?? "0.8em",
              borderRadius: radius,
            }}
          />
        ))}
      </span>
    );
  }

  const resolvedHeight = height ?? (resolvedShape === "circle" ? width : line ? 12 : resolvedShape === "line" ? "0.8em" : 80);
  const bar = (
    <span
      className={cx("cf-skeleton", !line && className)}
      data-shape={resolvedShape}
      data-animated={animated !== false || undefined}
      style={{
        width,
        height: resolvedHeight,
        borderRadius: radius ?? (resolvedShape === "circle" ? "50%" : undefined),
        ...(!line ? style : {}),
      }}
      aria-hidden="true"
      {...(!line ? rest : {})}
    />
  );

  if (line) {
    const lineBoxHeight = line === true ? "1lh" : line;
    return (
      <span
        className={cx("cf-skeleton-linebox", className)}
        style={{ height: lineBoxHeight, display: "inline-flex", alignItems: "center", width: "100%", ...style }}
        aria-hidden="true"
        {...rest}
      >
        {bar}
      </span>
    );
  }

  return bar;
}

export interface LoadingProps extends ComponentProps<"div"> {
  label?: string;
}

/** Accessible loading wrapper for skeleton layouts (1:1 affectUI `Loading`). */
export function Loading({ label = "Loading", className, children, ...rest }: LoadingProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cx("cf-skeleton-group", className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface SkeletonGroupProps {
  loading: boolean;
  label?: string;
  /** The placeholder shapes. */
  fallback: ReactNode;
  children?: ReactNode;
}

/** Swaps placeholders for content. The shapes fade in late, so quick loads never flash. */
export function SkeletonGroup({ loading, label = "Loading", fallback, children }: SkeletonGroupProps) {
  return (
    <div aria-busy={loading}>
      {loading ? (
        <div className="cf-skeleton-group">
          <span role="status" className="cf-sr-only">{label}</span>
          {fallback}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  /** Alias of `description` (affectUI 1:1). */
  text?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  size?: "sm" | "md" | "lg";
  bare?: boolean;
  tall?: boolean;
  className?: string;
}

export function EmptyState({
  title,
  description,
  text,
  icon,
  action,
  secondaryAction,
  size = "md",
  bare = false,
  tall = false,
  className,
}: EmptyStateProps) {
  const body = text ?? description;
  return (
    <div
      className={cx("cf-empty", className)}
      data-size={size}
      data-bare={bare || undefined}
      data-tall={tall || undefined}
    >
      {icon && <span className="cf-empty-icon" aria-hidden="true">{icon}</span>}
      <p className="cf-empty-title">{title}</p>
      {body && <p className="cf-muted">{body}</p>}
      {(action || secondaryAction) && (
        <div className="cf-empty-actions">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
