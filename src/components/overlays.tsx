"use client";
import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { PreviewCard } from "@base-ui/react/preview-card";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import {
  createContext,
  isValidElement,
  useContext,
  useId,
  useState,
  type CSSProperties,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, ChevronRightIcon, CloseIcon } from "../lib/icons.js";

type Side = "top" | "right" | "bottom" | "left";
type Align = "start" | "center" | "end";

interface OpenProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const DEFAULT_TOOLTIP_DELAY = 0;
const DEFAULT_HOVER_CARD_DELAY = 200;
const HasTooltipProvider = createContext(false);

export type TooltipProviderProps = ComponentProps<typeof BaseTooltip.Provider>;

/** Shares the hover delay, so neighbouring tooltips open at once after the first. */
export function TooltipProvider({ delay = DEFAULT_TOOLTIP_DELAY, closeDelay = 80, ...props }: TooltipProviderProps) {
  return (
    <HasTooltipProvider.Provider value={true}>
      <BaseTooltip.Provider delay={delay} closeDelay={closeDelay} {...props} />
    </HasTooltipProvider.Provider>
  );
}

export interface TooltipProps extends OpenProps {
  content: ReactNode;
  shortcut?: string;
  side?: Side;
  align?: Align;
  offset?: number;
  /** Hover delay in milliseconds before opening. Inherits from `TooltipProvider` when inside one. */
  delay?: number;
  /** Delay in milliseconds before closing after pointer leaves. */
  closeDelay?: number;
  /** Whether clicking the trigger dismisses the tooltip. Defaults to `false` so button tooltips remain visible. */
  closeOnClick?: boolean;
  /** Keeps the tooltip open while hovering over the popup content itself. */
  interactive?: boolean;
  disabled?: boolean;
  className?: string;
  /** One element that can take focus. */
  children: ReactElement;
}

/** A visual label. The trigger still needs an accessible name of its own. */
export function Tooltip({
  content,
  shortcut,
  side = "top",
  align = "center",
  offset = 6,
  delay,
  closeDelay,
  closeOnClick = false,
  interactive = false,
  disabled = false,
  className,
  children,
  open,
  defaultOpen,
  onOpenChange,
  ...triggerProps
}: TooltipProps) {
  const hasProvider = useContext(HasTooltipProvider);
  const effectiveDelay = delay ?? (hasProvider ? undefined : DEFAULT_TOOLTIP_DELAY);
  if (disabled || content === null || content === undefined || content === "") return children;
  const rootOpenProps = open !== undefined ? { open } : {};
  return (
    <BaseTooltip.Root
      {...rootOpenProps}
      defaultOpen={defaultOpen}
      disableHoverablePopup={!interactive}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      <BaseTooltip.Trigger
        {...triggerProps}
        delay={effectiveDelay}
        closeDelay={closeDelay}
        closeOnClick={closeOnClick}
        render={children}
      />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          className="cf-positioner cf-tooltip-positioner"
          side={side}
          align={align}
          sideOffset={offset}
          collisionPadding={8}
        >
          <BaseTooltip.Popup
            className={cx("cf-tooltip", className)}
            data-interactive={interactive || undefined}
            dir="auto"
          >
            <span>{content}</span>
            {shortcut && <kbd className="cf-tooltip-kbd">{shortcut}</kbd>}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

export interface PopoverProps extends OpenProps {
  trigger?: ReactElement;
  anchor?: RefObject<HTMLElement | null>;
  onClose?: () => void;
  title?: ReactNode;
  description?: ReactNode;
  /** Names the popover when it has no title. */
  "aria-label"?: string;
  side?: Side;
  align?: Align;
  offset?: number;
  width?: number | string;
  focusOnOpen?: boolean;
  unstyled?: boolean;
  role?: string;
  className?: string;
  children?: ReactNode;
}

export function Popover({
  trigger,
  anchor,
  onClose,
  title,
  description,
  side = "bottom",
  align = "start",
  offset = 6,
  width,
  focusOnOpen = true,
  unstyled = false,
  role,
  className,
  children,
  onOpenChange,
  "aria-label": ariaLabel,
  ...open
}: PopoverProps) {
  return (
    <BasePopover.Root
      {...open}
      onOpenChange={(next) => {
        onOpenChange?.(next);
        if (!next) onClose?.();
      }}
    >
      {trigger && <BasePopover.Trigger render={trigger} />}
      <BasePopover.Portal>
        <BasePopover.Positioner
          className="cf-positioner"
          anchor={anchor}
          side={side}
          align={align}
          sideOffset={offset}
        >
          <BasePopover.Popup
            className={cx(!unstyled && "cf-popup cf-popover", className)}
            style={width !== undefined ? { width } : undefined}
            aria-label={ariaLabel}
            {...(role !== undefined ? { role } : {})}
            initialFocus={focusOnOpen ? undefined : false}
          >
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
  href?: string;
  /** The link text when using `href`. */
  label?: ReactNode;
  /** Card content when `children` is the trigger element (affectUI 1:1). */
  content?: ReactNode;
  side?: Side;
  align?: Align;
  offset?: number;
  /** Hover delay in milliseconds before opening. */
  delay?: number;
  openDelay?: number;
  closeDelay?: number;
  width?: number | string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

/** A link or trigger with a hover preview. Keep essential content on the linked page: touch users never see the preview. */
export function HoverCard({
  href,
  label,
  content,
  side = "bottom",
  align = "start",
  offset = 6,
  delay,
  openDelay,
  closeDelay = 300,
  width,
  disabled = false,
  className,
  children,
  onOpenChange,
  ...open
}: HoverCardProps) {
  const effectiveOpenDelay = openDelay ?? delay ?? DEFAULT_HOVER_CARD_DELAY;
  const usesContentProp = content !== undefined || (!href && label === undefined);
  const popupBody = usesContentProp ? content : children;

  if (disabled || (usesContentProp && !popupBody)) {
    return <>{usesContentProp ? children : <a href={href} className="cf-link">{label}</a>}</>;
  }

  return (
    <PreviewCard.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      {usesContentProp && isValidElement(children) ? (
        <PreviewCard.Trigger delay={effectiveOpenDelay} closeDelay={closeDelay} render={children as ReactElement} />
      ) : (
        <PreviewCard.Trigger href={href} delay={effectiveOpenDelay} closeDelay={closeDelay} className="cf-link">
          {label ?? children}
        </PreviewCard.Trigger>
      )}
      <PreviewCard.Portal>
        <PreviewCard.Positioner
          className="cf-positioner"
          side={side}
          align={align}
          sideOffset={offset}
          collisionPadding={8}
        >
          <PreviewCard.Popup
            className={cx("cf-popup cf-popover cf-hover-card", className)}
            style={width !== undefined ? { width } : undefined}
          >
            {popupBody}
          </PreviewCard.Popup>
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
  width?: number | string;
  closeOnBackdrop?: boolean;
  closeButton?: boolean;
  closeLabel?: string;
  initialFocus?: RefObject<HTMLElement | null>;
  contained?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Dialog({
  trigger,
  title,
  description,
  footer,
  size = "md",
  width,
  closeOnBackdrop = true,
  closeButton = true,
  closeLabel = "Close",
  initialFocus,
  contained = false,
  className,
  children,
  onOpenChange,
  ...open
}: DialogProps) {
  const popup = (
    <>
      <BaseDialog.Backdrop className="cf-backdrop" data-contained={contained || undefined} />
      <BaseDialog.Popup
        className={cx("cf-dialog", className)}
        data-size={size}
        data-contained={contained || undefined}
        style={width !== undefined ? { width, maxWidth: "100%" } : undefined}
        initialFocus={initialFocus}
      >
        <header className="cf-dialog-head">
          <BaseDialog.Title className="cf-dialog-title">{title}</BaseDialog.Title>
          {closeButton && (
            <BaseDialog.Close
              className="cf-button cf-icon-button"
              data-variant="ghost"
              data-size="sm"
              aria-label={closeLabel}
              title={closeLabel}
            >
              <CloseIcon />
            </BaseDialog.Close>
          )}
        </header>
        <div className="cf-dialog-body">
          {description && <BaseDialog.Description className="cf-muted">{description}</BaseDialog.Description>}
          {children}
        </div>
        {footer && <footer className="cf-dialog-foot">{footer}</footer>}
      </BaseDialog.Popup>
    </>
  );

  return (
    <BaseDialog.Root
      {...open}
      disablePointerDismissal={!closeOnBackdrop}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      {trigger && <BaseDialog.Trigger render={trigger} />}
      {contained ? popup : <BaseDialog.Portal>{popup}</BaseDialog.Portal>}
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
  onConfirm: () => void | Promise<unknown>;
}

/** Asks for an explicit answer. A press outside does not close it. */
export function AlertDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive,
  onConfirm,
  onOpenChange,
  open: controlledOpen,
  defaultOpen = false,
}: AlertDialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const [busy, setBusy] = useState(false);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (busy && !next) return;
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const handleConfirm = async () => {
    const res = onConfirm();
    if (res && typeof (res as Promise<unknown>).then === "function") {
      setBusy(true);
      try {
        await res;
        setBusy(false);
        if (controlledOpen === undefined) setUncontrolledOpen(false);
        onOpenChange?.(false);
      } catch {
        setBusy(false);
      }
    } else {
      if (controlledOpen === undefined) setUncontrolledOpen(false);
      onOpenChange?.(false);
    }
  };

  return (
    <BaseAlertDialog.Root open={isOpen} onOpenChange={(next) => setOpen(next)}>
      {trigger && <BaseAlertDialog.Trigger render={trigger} />}
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop className="cf-backdrop" />
        <BaseAlertDialog.Popup className="cf-dialog" data-size="sm">
          <div className="cf-dialog-body">
            <BaseAlertDialog.Title className="cf-dialog-title">{title}</BaseAlertDialog.Title>
            <BaseAlertDialog.Description className="cf-muted">{description}</BaseAlertDialog.Description>
          </div>
          <footer className="cf-dialog-foot">
            <BaseAlertDialog.Close className="cf-button" data-variant="secondary" data-size="md" disabled={busy}>
              {cancelLabel}
            </BaseAlertDialog.Close>
            <button
              type="button"
              className="cf-button"
              data-variant={destructive ? "danger" : "primary"}
              data-size="md"
              aria-busy={busy || undefined}
              onClick={() => void handleConfirm()}
            >
              {confirmLabel}
            </button>
          </footer>
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}

interface MenuItemBase {
  label: string;
  description?: ReactNode;
  icon?: ReactNode;
  logo?: ReactNode;
  divider?: boolean;
  disabled?: boolean;
  keepOpen?: boolean;
  shortcut?: ReactNode;
  destructive?: boolean;
  danger?: boolean;
}

export type MenuEntry =
  | (MenuItemBase & {
      type?: "item";
      checked?: boolean;
      submenu?: MenuEntry[];
      onChange?: (checked: boolean) => void;
      onSelect?: () => void;
    })
  | (MenuItemBase & {
      type: "check" | "checkbox" | "radio";
      checked?: boolean;
      onChange?: (checked: boolean) => void;
      onSelect?: () => void;
    })
  | (MenuItemBase & {
      type: "submenu";
      items?: MenuEntry[];
      submenu?: MenuEntry[];
    })
  | { type: "separator" };

export function renderMenuLead(item: { logo?: ReactNode; icon?: ReactNode }) {
  if (item.logo) return <span className="cf-menu-logo" aria-hidden="true">{item.logo}</span>;
  return item.icon ?? null;
}

function MenuEntries({ items }: { items: MenuEntry[] }) {
  return items.map((item, index) => {
    if (item.type === "separator") return <div key={index} role="separator" className="cf-menu-separator" />;
    const divider = item.divider ? <div role="separator" className="cf-menu-separator" /> : null;
    const text = (
      <span className="cf-menu-text">
        <span>{item.label}</span>
        {item.description && <span className="cf-muted cf-menu-desc">{item.description}</span>}
      </span>
    );
    const subItems = item.type === "submenu" ? (item.items ?? item.submenu ?? []) : item.type === undefined || item.type === "item" ? item.submenu : undefined;

    if (item.type === "submenu" || (subItems && subItems.length > 0)) {
      return (
        <div key={index} className="cf-menu-entry-wrap">
          {divider}
          <Menu.SubmenuRoot>
            <Menu.SubmenuTrigger className="cf-menu-item" disabled={item.disabled}>
              {renderMenuLead(item)}
              {text}
              <ChevronRightIcon className="cf-menu-end" />
            </Menu.SubmenuTrigger>
            <Menu.Portal>
              <Menu.Positioner className="cf-positioner" sideOffset={2}>
                <Menu.Popup className="cf-popup cf-menu"><MenuEntries items={subItems ?? []} /></Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.SubmenuRoot>
        </div>
      );
    }

    if (item.type === "radio" || (item.checked !== undefined && item.type !== "check" && item.type !== "checkbox")) {
      return (
        <div key={index} className="cf-menu-entry-wrap">
          {divider}
          <Menu.RadioGroup value={item.checked ? "checked" : ""}>
            <Menu.RadioItem
              value="checked"
              className="cf-menu-item"
              disabled={item.disabled}
              closeOnClick={!item.keepOpen}
              onClick={() => {
                item.onChange?.(!item.checked);
                item.onSelect?.();
              }}
            >
              {renderMenuLead(item)}
              {text}
              <Menu.RadioItemIndicator className="cf-menu-end"><CheckIcon /></Menu.RadioItemIndicator>
            </Menu.RadioItem>
          </Menu.RadioGroup>
        </div>
      );
    }

    if (item.type === "check" || item.type === "checkbox") {
      return (
        <div key={index} className="cf-menu-entry-wrap">
          {divider}
          <Menu.CheckboxItem
            className="cf-menu-item"
            disabled={item.disabled}
            checked={Boolean(item.checked)}
            closeOnClick={!item.keepOpen}
            onCheckedChange={(checked) => {
              item.onChange?.(checked);
              item.onSelect?.();
            }}
          >
            {renderMenuLead(item)}
            {text}
            <Menu.CheckboxItemIndicator className="cf-menu-end"><CheckIcon /></Menu.CheckboxItemIndicator>
          </Menu.CheckboxItem>
        </div>
      );
    }

    const isDanger = Boolean(item.destructive || item.danger);
    return (
      <div key={index} className="cf-menu-entry-wrap">
        {divider}
        <Menu.Item
          className="cf-menu-item"
          data-destructive={isDanger || undefined}
          disabled={item.disabled}
          closeOnClick={!item.keepOpen}
          onClick={item.onSelect}
        >
          {renderMenuLead(item)}
          {text}
          {item.shortcut && <span className="cf-menu-end">{item.shortcut}</span>}
        </Menu.Item>
      </div>
    );
  });
}

export interface DropdownMenuProps extends OpenProps {
  trigger: ReactElement;
  items: MenuEntry[];
  title?: string;
  header?: ReactNode;
  width?: number | string;
  menuClassName?: string;
  empty?: ReactNode;
  className?: string;
  "aria-label"?: string;
  side?: Side;
  align?: Align;
}

export function DropdownMenu({
  trigger,
  items,
  title,
  header,
  width,
  menuClassName,
  empty = "Nothing here yet",
  className,
  "aria-label": ariaLabel,
  side = "bottom",
  align = "start",
  onOpenChange,
  ...open
}: DropdownMenuProps) {
  const titleId = useId();
  const popup = (
    <Menu.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      <Menu.Trigger render={trigger} />
      <Menu.Portal>
        <Menu.Positioner className="cf-positioner" side={side} align={align} sideOffset={4}>
          <Menu.Popup
            className={cx("cf-popup cf-menu", menuClassName)}
            style={width !== undefined ? ({ width, minWidth: 180 } as CSSProperties) : undefined}
            aria-label={title ? undefined : ariaLabel}
            aria-labelledby={title ? titleId : undefined}
          >
            {header}
            {title && <div id={titleId} className="cf-menu-title">{title}</div>}
            {items.length === 0 ? <div className="cf-menu-empty cf-muted">{empty}</div> : <MenuEntries items={items} />}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
  return className ? <span className={cx("cf-dropdown-wrap", className)}>{popup}</span> : popup;
}
