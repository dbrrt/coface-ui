"use client";
import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { PreviewCard } from "@base-ui/react/preview-card";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { createContext, useContext, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, ChevronRightIcon, CloseIcon } from "../lib/icons.js";

type Side = "top" | "right" | "bottom" | "left";
type Align = "start" | "center" | "end";

interface OpenProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const DEFAULT_TOOLTIP_DELAY = 150;
const DEFAULT_HOVER_CARD_DELAY = 200;
const HasTooltipProvider = createContext(false);

export type TooltipProviderProps = ComponentProps<typeof BaseTooltip.Provider>;

/** Shares the hover delay, so neighbouring tooltips open at once after the first. */
export function TooltipProvider({ delay = DEFAULT_TOOLTIP_DELAY, ...props }: TooltipProviderProps) {
  return (
    <HasTooltipProvider.Provider value={true}>
      <BaseTooltip.Provider delay={delay} {...props} />
    </HasTooltipProvider.Provider>
  );
}

export interface TooltipProps extends OpenProps {
  content: ReactNode;
  side?: Side;
  /** Hover delay in milliseconds before opening. Inherits from `TooltipProvider` when inside one. */
  delay?: number;
  /** One element that can take focus. */
  children: ReactElement;
}

/** A visual label. The trigger still needs an accessible name of its own. */
export function Tooltip({
  content,
  side = "top",
  delay,
  children,
  open,
  defaultOpen,
  onOpenChange,
  ...triggerProps
}: TooltipProps) {
  const hasProvider = useContext(HasTooltipProvider);
  const effectiveDelay = delay ?? (hasProvider ? undefined : DEFAULT_TOOLTIP_DELAY);
  return (
    <BaseTooltip.Root open={open} defaultOpen={defaultOpen} onOpenChange={(next) => onOpenChange?.(next)}>
      <BaseTooltip.Trigger {...triggerProps} delay={effectiveDelay} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner className="cf-positioner cf-tooltip-positioner" side={side} sideOffset={6} collisionPadding={8}>
          <BaseTooltip.Popup className="cf-tooltip">{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

export interface PopoverProps extends OpenProps {
  trigger: ReactElement;
  title?: ReactNode;
  description?: ReactNode;
  /** Names the popover when it has no title. */
  "aria-label"?: string;
  side?: Side;
  align?: Align;
  className?: string;
  children?: ReactNode;
}

export function Popover({
  trigger, title, description, side = "bottom", align = "start", className, children, onOpenChange,
  "aria-label": ariaLabel, ...open
}: PopoverProps) {
  return (
    <BasePopover.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner className="cf-positioner" side={side} align={align} sideOffset={6}>
          <BasePopover.Popup className={cx("cf-popup cf-popover", className)} aria-label={ariaLabel}>
            {title && <BasePopover.Title className="cf-popover-title">{title}</BasePopover.Title>}
            {description && <BasePopover.Description className="cf-muted">{description}</BasePopover.Description>}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

export interface HoverCardProps extends OpenProps {
  href: string;
  /** The link text. */
  label: ReactNode;
  side?: Side;
  /** Hover delay in milliseconds before opening. */
  delay?: number;
  children: ReactNode;
}

/** A link with a preview. Keep essential content on the linked page: touch users never see the preview. */
export function HoverCard({ href, label, side = "bottom", delay = DEFAULT_HOVER_CARD_DELAY, children, onOpenChange, ...open }: HoverCardProps) {
  return (
    <PreviewCard.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      <PreviewCard.Trigger href={href} delay={delay} className="cf-link">{label}</PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner className="cf-positioner" side={side} sideOffset={6} collisionPadding={8}>
          <PreviewCard.Popup className="cf-popup cf-popover">{children}</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

export interface DialogProps extends OpenProps {
  trigger?: ReactElement;
  title: ReactNode;
  description?: ReactNode;
  /** Stays visible below the scrolling body. Wrap buttons that close it in `DialogClose`. */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  children?: ReactNode;
}

export function Dialog({ trigger, title, description, footer, size = "md", children, onOpenChange, ...open }: DialogProps) {
  return (
    <BaseDialog.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="cf-backdrop" />
        <BaseDialog.Popup className="cf-dialog" data-size={size}>
          <header className="cf-dialog-head">
            <BaseDialog.Title className="cf-dialog-title">{title}</BaseDialog.Title>
            <BaseDialog.Close className="cf-button cf-icon-button" data-variant="ghost" data-size="sm" aria-label="Close">
              <CloseIcon />
            </BaseDialog.Close>
          </header>
          <div className="cf-dialog-body">
            {description && <BaseDialog.Description className="cf-muted">{description}</BaseDialog.Description>}
            {children}
          </div>
          {footer && <footer className="cf-dialog-foot">{footer}</footer>}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

/** Closes the surrounding dialog when its child is pressed. */
export function DialogClose({ children, ...props }: { children: ReactElement }) {
  return <BaseDialog.Close {...props} render={children} />;
}

export interface AlertDialogProps extends OpenProps {
  trigger?: ReactElement;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Styles the confirm button as destructive. */
  destructive?: boolean;
  onConfirm: () => void;
}

/** Asks for an explicit answer. A press outside does not close it. */
export function AlertDialog({
  trigger, title, description, confirmLabel, cancelLabel = "Cancel", destructive, onConfirm, onOpenChange, ...open
}: AlertDialogProps) {
  return (
    <BaseAlertDialog.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      {trigger && <BaseAlertDialog.Trigger render={trigger} />}
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop className="cf-backdrop" />
        <BaseAlertDialog.Popup className="cf-dialog" data-size="sm">
          <div className="cf-dialog-body">
            <BaseAlertDialog.Title className="cf-dialog-title">{title}</BaseAlertDialog.Title>
            <BaseAlertDialog.Description className="cf-muted">{description}</BaseAlertDialog.Description>
          </div>
          <footer className="cf-dialog-foot">
            <BaseAlertDialog.Close className="cf-button" data-variant="secondary" data-size="md">
              {cancelLabel}
            </BaseAlertDialog.Close>
            <BaseAlertDialog.Close
              className="cf-button"
              data-variant={destructive ? "danger" : "primary"}
              data-size="md"
              onClick={onConfirm}
            >
              {confirmLabel}
            </BaseAlertDialog.Close>
          </footer>
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}

interface MenuItemBase {
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export type MenuEntry =
  | (MenuItemBase & { type?: "item"; shortcut?: ReactNode; destructive?: boolean; onSelect?: () => void })
  | (MenuItemBase & { type: "check"; checked: boolean; onChange: (checked: boolean) => void })
  | (MenuItemBase & { type: "submenu"; items: MenuEntry[] })
  | { type: "separator" };

function MenuEntries({ items }: { items: MenuEntry[] }) {
  return items.map((item, index) => {
    if (item.type === "separator") return <div key={index} role="separator" className="cf-menu-separator" />;
    const text = <span className="cf-menu-text">{item.label}</span>;
    if (item.type === "check") {
      return (
        <Menu.CheckboxItem
          key={index}
          className="cf-menu-item"
          disabled={item.disabled}
          checked={item.checked}
          onCheckedChange={(checked) => item.onChange(checked)}
        >
          {item.icon}
          {text}
          <Menu.CheckboxItemIndicator className="cf-menu-end"><CheckIcon /></Menu.CheckboxItemIndicator>
        </Menu.CheckboxItem>
      );
    }
    if (item.type === "submenu") {
      return (
        <Menu.SubmenuRoot key={index}>
          <Menu.SubmenuTrigger className="cf-menu-item" disabled={item.disabled}>
            {item.icon}
            {text}
            <ChevronRightIcon className="cf-menu-end" />
          </Menu.SubmenuTrigger>
          <Menu.Portal>
            <Menu.Positioner className="cf-positioner" sideOffset={2}>
              <Menu.Popup className="cf-popup cf-menu"><MenuEntries items={item.items} /></Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.SubmenuRoot>
      );
    }
    return (
      <Menu.Item
        key={index}
        className="cf-menu-item"
        data-destructive={item.destructive || undefined}
        disabled={item.disabled}
        onClick={item.onSelect}
      >
        {item.icon}
        {text}
        {item.shortcut && <span className="cf-menu-end">{item.shortcut}</span>}
      </Menu.Item>
    );
  });
}

export interface DropdownMenuProps extends OpenProps {
  trigger: ReactElement;
  items: MenuEntry[];
  side?: Side;
  align?: Align;
}

export function DropdownMenu({ trigger, items, side = "bottom", align = "start", onOpenChange, ...open }: DropdownMenuProps) {
  return (
    <Menu.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      <Menu.Trigger render={trigger} />
      <Menu.Portal>
        <Menu.Positioner className="cf-positioner" side={side} align={align} sideOffset={4}>
          <Menu.Popup className="cf-popup cf-menu"><MenuEntries items={items} /></Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
