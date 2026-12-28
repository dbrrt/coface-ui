"use client";
import { ScrollArea as BaseScrollArea } from "@base-ui/react/scroll-area";
import type { ReactNode } from "react";
import { cx } from "../lib/cx.js";

export interface CardProps {
  title?: ReactNode;
  description?: ReactNode;
  /** Sits at the end of the header. */
  action?: ReactNode;
  footer?: ReactNode;
  /** Makes the whole card a link through its title. */
  href?: string;
  selected?: boolean;
  /** Remove the body padding, for tables and lists. */
  flush?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
  children?: ReactNode;
}

export function Card({
  title, description, action, footer, href, selected, flush, headingLevel = 3, className, children,
}: CardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cx("cf-card", className)} data-link={Boolean(href) || undefined} data-selected={selected || undefined}>
      {(title || action) && (
        <header className="cf-card-head">
          <div>
            {title && <Heading className="cf-card-title">{href ? <a href={href}>{title}</a> : title}</Heading>}
            {description && <p className="cf-muted">{description}</p>}
          </div>
          {action && <div className="cf-card-action">{action}</div>}
        </header>
      )}
      {children && <div className="cf-card-body" data-flush={flush || undefined}>{children}</div>}
      {footer && <footer className="cf-card-foot">{footer}</footer>}
    </section>
  );
}

export interface SeparatorProps {
  orientation?: "horizontal" | "vertical";
  label?: string;
  /** Announce it as a separator instead of treating it as decoration. */
  semantic?: boolean;
  className?: string;
}

export function Separator({ orientation = "horizontal", label, semantic, className }: SeparatorProps) {
  return (
    <div
      className={cx("cf-separator", className)}
      data-orientation={orientation}
      {...(semantic ? { role: "separator", "aria-orientation": orientation, "aria-label": label } : {})}
    >
      {label && <span aria-hidden={semantic || undefined}>{label}</span>}
    </div>
  );
}

export interface ScrollAreaProps {
  /** Names the region, which can be focused and scrolled from the keyboard. */
  "aria-label": string;
  maxHeight?: number | string;
  className?: string;
  children: ReactNode;
}

export function ScrollArea({ "aria-label": label, maxHeight, className, children }: ScrollAreaProps) {
  return (
    <BaseScrollArea.Root className={cx("cf-scroll", className)}>
      <BaseScrollArea.Viewport className="cf-scroll-viewport" style={{ maxHeight }} role="region" aria-label={label} tabIndex={0}>
        <BaseScrollArea.Content>{children}</BaseScrollArea.Content>
      </BaseScrollArea.Viewport>
      {(["vertical", "horizontal"] as const).map((orientation) => (
        <BaseScrollArea.Scrollbar key={orientation} orientation={orientation} className="cf-scrollbar">
          <BaseScrollArea.Thumb className="cf-scrollbar-thumb" />
        </BaseScrollArea.Scrollbar>
      ))}
    </BaseScrollArea.Root>
  );
}
