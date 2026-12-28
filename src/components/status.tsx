"use client";
import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import type { Tone } from "../lib/run.js";

export interface SpinnerProps {
  /** Announced to screen readers. Leave out when nearby text already says it. */
  label?: string;
  size?: number;
  className?: string;
}

export function Spinner({ label, size = 14, className }: SpinnerProps) {
  return (
    <span className={cx("cf-spinner", className)} role={label ? "status" : undefined} aria-hidden={label ? undefined : true}>
      <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="8" cy="8" r="6" opacity="0.25" />
        <path d="M8 2a6 6 0 016 6" strokeLinecap="round" />
      </svg>
      {label && <span className="cf-sr-only">{label}</span>}
    </span>
  );
}

export interface BadgeProps {
  tone?: Tone;
  /** A dot before the label; "live" pulses. */
  dot?: boolean | "live";
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = "neutral", dot, icon, className, children }: BadgeProps) {
  return (
    <span className={cx("cf-badge", className)} data-tone={tone}>
      {dot && <span className="cf-dot" data-live={dot === "live" || undefined} aria-hidden="true" />}
      {icon}
      {children}
    </span>
  );
}

function hash(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + char.codePointAt(0)!) >>> 0;
  return value;
}

/** A symmetric 5×5 mark that is always the same for one id. */
function AgentMark({ id }: { id: string }) {
  const bits = hash(id);
  const cells: ReactNode[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (!((bits >>> (y * 3 + x)) & 1) && !(x === 2 && y === 2)) continue;
      cells.push(<rect key={`${x}${y}`} x={x} y={y} width="1" height="1" />);
      if (x < 2) cells.push(<rect key={`${4 - x}${y}`} x={4 - x} y={y} width="1" height="1" />);
    }
  }
  return <svg viewBox="-1.5 -1.5 8 8" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">{cells}</svg>;
}

export interface AvatarProps {
  name: string;
  src?: string;
  /** Agents get a generated mark, workspaces a square. */
  kind?: "person" | "agent" | "workspace";
  size?: number;
  /** Hide from assistive technology when the name is written next to it. */
  decorative?: boolean;
  className?: string;
}

export function Avatar({ name, src, kind = "person", size = 28, decorative, className }: AvatarProps) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase();
  return (
    <BaseAvatar.Root
      className={cx("cf-avatar", className)}
      data-kind={kind}
      style={{ "--cf-avatar-size": `${size}px`, "--cf-avatar-hue": hash(name) % 360 } as CSSProperties}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
    >
      {src && <BaseAvatar.Image src={src} alt="" />}
      <BaseAvatar.Fallback>{kind === "agent" ? <AgentMark id={name} /> : initials}</BaseAvatar.Fallback>
    </BaseAvatar.Root>
  );
}

export interface AvatarGroupProps {
  people: AvatarProps[];
  max?: number;
  size?: number;
  "aria-label": string;
}

export function AvatarGroup({ people, max = 4, size = 28, "aria-label": label }: AvatarGroupProps) {
  const rest = people.slice(max);
  return (
    <ul className="cf-avatar-group" aria-label={label}>
      {people.slice(0, max).map((person) => (
        <li key={person.name}><Avatar {...person} size={size} /></li>
      ))}
      {rest.length > 0 && (
        <li>
          <span
            className="cf-avatar cf-avatar-more"
            style={{ "--cf-avatar-size": `${size}px` } as CSSProperties}
            role="img"
            aria-label={`${rest.length} more: ${rest.map((person) => person.name).join(", ")}`}
          >
            +{rest.length}
          </span>
        </li>
      )}
    </ul>
  );
}

const spokenKeys: Record<string, string> = {
  mod: "Control", cmd: "Command", ctrl: "Control", alt: "Alt", shift: "Shift", enter: "Enter",
  esc: "Escape", up: "Up", down: "Down", left: "Left", right: "Right", backspace: "Backspace",
};
const keySymbols: Record<string, string> = {
  mod: "Ctrl", cmd: "⌘", ctrl: "Ctrl", alt: "Alt", shift: "⇧", enter: "↵",
  esc: "Esc", up: "↑", down: "↓", left: "←", right: "→", backspace: "⌫",
};

export interface KbdProps {
  /** Joined with +, for example "mod+k". `mod` is ⌘ on Apple devices and Ctrl elsewhere. */
  keys: string;
  className?: string;
}

export function Kbd({ keys, className }: KbdProps) {
  const [apple, setApple] = useState(false);
  useEffect(() => setApple(/Mac|iPhone|iPad/.test(navigator.userAgent)), []);
  const parts = keys.toLowerCase().split("+");
  const name = (key: string) => (key === "mod" && apple ? "cmd" : key);
  return (
    <kbd className={cx("cf-kbd", className)}>
      <span aria-hidden="true">
        {parts.map((key) => <span key={key}>{keySymbols[name(key)] ?? key.toUpperCase()}</span>)}
      </span>
      <span className="cf-sr-only">{parts.map((key) => spokenKeys[name(key)] ?? key.toUpperCase()).join(" ")}</span>
    </kbd>
  );
}

export interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  shape?: "line" | "box" | "circle";
  className?: string;
}

export function Skeleton({ width = "100%", height, shape = "line", className }: SkeletonProps) {
  const size = height ?? (shape === "circle" ? width : shape === "line" ? "0.8em" : 80);
  return <span className={cx("cf-skeleton", className)} data-shape={shape} style={{ width, height: size }} aria-hidden="true" />;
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
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cx("cf-empty", className)}>
      {icon && <span className="cf-empty-icon" aria-hidden="true">{icon}</span>}
      <p className="cf-empty-title">{title}</p>
      {description && <p className="cf-muted">{description}</p>}
      {action}
    </div>
  );
}
