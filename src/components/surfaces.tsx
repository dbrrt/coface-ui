"use client";
import { ScrollArea as BaseScrollArea } from "@base-ui/react/scroll-area";
import {
  Children,
  isValidElement,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type UIEventHandler,
} from "react";
import { cx } from "../lib/cx.js";

export interface CardHeaderProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  titleAs?: "h2" | "h3" | "h4" | "p";
  className?: string;
  children?: ReactNode;
}

export function CardHeader({
  title,
  description,
  icon,
  action,
  titleAs = "h3",
  className,
  children,
}: CardHeaderProps) {
  const TitleTag = titleAs;
  return (
    <header className={cx("cf-card-head", className)}>
      <div className="cf-card-head-main">
        {icon && <span className="cf-card-icon" aria-hidden="true">{icon}</span>}
        <div className="cf-card-head-text">
          {title && <TitleTag className="cf-card-title">{title}</TitleTag>}
          {description && <p className="cf-muted">{description}</p>}
          {children}
        </div>
      </div>
      {action && <div className="cf-card-action">{action}</div>}
    </header>
  );
}
CardHeader.__cfCardSlot = true;

export interface CardContentProps extends ComponentProps<"div"> {
  flush?: boolean;
}

export function CardContent({ flush, className, children, ...rest }: CardContentProps) {
  return (
    <div className={cx("cf-card-body", className)} data-flush={flush || undefined} {...rest}>
      {children}
    </div>
  );
}
CardContent.__cfCardSlot = true;

/** Alias of `CardContent`. */
export const CardBody = CardContent;

export type CardFooterProps = ComponentProps<"div">;

export function CardFooter({ className, children, ...rest }: CardFooterProps) {
  return (
    <footer className={cx("cf-card-foot", className)} {...rest}>
      {children}
    </footer>
  );
}
CardFooter.__cfCardSlot = true;

export interface CardProps {
  as?: "div" | "section" | "article" | "li";
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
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
  style?: CSSProperties;
  children?: ReactNode;
}

export function Card({
  as,
  interactive,
  padding,
  title,
  description,
  icon,
  action,
  footer,
  href,
  selected,
  flush,
  headingLevel = 3,
  className,
  style,
  children,
}: CardProps) {
  const Tag = as ?? (title ? "section" : "div");
  const Heading = `h${headingLevel}` as const;
  const hasSlotChildren = Children.toArray(children).some(
    (child) => isValidElement(child) && Boolean((child.type as { __cfCardSlot?: boolean })?.__cfCardSlot),
  );
  const isInteractive = Boolean(interactive || href);
  const isFlush = Boolean(flush || padding === "none");

  return (
    <Tag
      className={cx("cf-card", className)}
      style={style}
      data-link={isInteractive || undefined}
      data-interactive={isInteractive || undefined}
      data-selected={selected || undefined}
      data-padding={padding}
    >
      {(title || description || icon || action) && (
        <header className="cf-card-head">
          <div className="cf-card-head-main">
            {icon && <span className="cf-card-icon" aria-hidden="true">{icon}</span>}
            <div className="cf-card-head-text">
              {title && <Heading className="cf-card-title">{href ? <a href={href}>{title}</a> : title}</Heading>}
              {description && <p className="cf-muted">{description}</p>}
            </div>
          </div>
          {action && <div className="cf-card-action">{action}</div>}
        </header>
      )}
      {children && (hasSlotChildren ? children : (
        <div className="cf-card-body" data-flush={isFlush || undefined}>{children}</div>
      ))}
      {footer && <footer className="cf-card-foot">{footer}</footer>}
    </Tag>
  );
}

export interface SeparatorProps {
  orientation?: "horizontal" | "vertical";
  label?: string;
  /** `true` hides the visual line from screen readers (default `true`). `false` renders `role="separator"`. */
  decorative?: boolean;
  /** Announce it as a separator instead of treating it as decoration. */
  semantic?: boolean;
  className?: string;
}

export function Separator({ orientation = "horizontal", label, decorative = true, semantic, className }: SeparatorProps) {
  const isSemantic = semantic ?? !decorative;
  return (
    <div
      className={cx("cf-separator", className)}
      data-orientation={orientation}
      {...(isSemantic
        ? { role: "separator", "aria-orientation": orientation, "aria-label": label }
        : !label
          ? { "aria-hidden": true }
          : {})}
    >
      {label && <span aria-hidden={isSemantic || undefined}>{label}</span>}
    </div>
  );
}

export interface ScrollAreaProps {
  /** Names the region, which can be focused and scrolled from the keyboard. */
  "aria-label"?: string;
  maxHeight?: number | string;
  orientation?: "vertical" | "horizontal" | "both";
  type?: "hover" | "scroll" | "always";
  fade?: boolean;
  viewportRef?: Ref<HTMLDivElement>;
  onScroll?: UIEventHandler<HTMLDivElement>;
  className?: string;
  children: ReactNode;
}

export function ScrollArea({
  "aria-label": label,
  maxHeight,
  orientation = "vertical",
  type = "hover",
  fade = false,
  viewportRef,
  onScroll,
  className,
  children,
}: ScrollAreaProps) {
  const axes: ("vertical" | "horizontal")[] =
    orientation === "both" ? ["vertical", "horizontal"] : [orientation];

  return (
    <BaseScrollArea.Root
      className={cx("cf-scroll", className)}
      data-orientation={orientation}
      data-scroll-type={type}
      data-fade={fade || undefined}
    >
      <BaseScrollArea.Viewport
        ref={viewportRef}
        onScroll={onScroll}
        className="cf-scroll-viewport"
        style={{ maxHeight }}
        role={label ? "region" : undefined}
        aria-label={label}
        tabIndex={0}
      >
        <BaseScrollArea.Content>{children}</BaseScrollArea.Content>
      </BaseScrollArea.Viewport>
      {axes.map((axis) => (
        <BaseScrollArea.Scrollbar key={axis} orientation={axis} className="cf-scrollbar">
          <BaseScrollArea.Thumb className="cf-scrollbar-thumb" />
        </BaseScrollArea.Scrollbar>
      ))}
    </BaseScrollArea.Root>
  );
}
