"use client";
import { ContextMenu as BaseContextMenu } from "@base-ui/react/context-menu";
import { Menu } from "@base-ui/react/menu";
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useAction, useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "../lib/icons.js";
import { Button } from "./actions.js";
import { Select, Switch, TextField } from "./fields.js";
import { renderMenuLead, type MenuEntry } from "./overlays.js";
import { Avatar, Badge } from "./status.js";

function ContextEntries({ items }: { items: MenuEntry[] }) {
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
          <BaseContextMenu.SubmenuRoot>
            <BaseContextMenu.SubmenuTrigger className="cf-menu-item" disabled={item.disabled}>
              {renderMenuLead(item)}
              {text}
              <ChevronRightIcon className="cf-menu-end" />
            </BaseContextMenu.SubmenuTrigger>
            <BaseContextMenu.Portal>
              <BaseContextMenu.Positioner className="cf-positioner" sideOffset={2}>
                <BaseContextMenu.Popup className="cf-popup cf-menu"><ContextEntries items={subItems ?? []} /></BaseContextMenu.Popup>
              </BaseContextMenu.Positioner>
            </BaseContextMenu.Portal>
          </BaseContextMenu.SubmenuRoot>
        </div>
      );
    }

    if (item.type === "radio" || (item.checked !== undefined && item.type !== "check" && item.type !== "checkbox")) {
      return (
        <div key={index} className="cf-menu-entry-wrap">
          {divider}
          <BaseContextMenu.RadioGroup value={item.checked ? "checked" : ""}>
            <BaseContextMenu.RadioItem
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
              <BaseContextMenu.RadioItemIndicator className="cf-menu-end"><CheckIcon /></BaseContextMenu.RadioItemIndicator>
            </BaseContextMenu.RadioItem>
          </BaseContextMenu.RadioGroup>
        </div>
      );
    }

    if (item.type === "check" || item.type === "checkbox") {
      return (
        <div key={index} className="cf-menu-entry-wrap">
          {divider}
          <BaseContextMenu.CheckboxItem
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
            <BaseContextMenu.CheckboxItemIndicator className="cf-menu-end"><CheckIcon /></BaseContextMenu.CheckboxItemIndicator>
          </BaseContextMenu.CheckboxItem>
        </div>
      );
    }

    const isDanger = Boolean(item.destructive || item.danger);
    return (
      <div key={index} className="cf-menu-entry-wrap">
        {divider}
        <BaseContextMenu.Item
          className="cf-menu-item"
          data-destructive={isDanger || undefined}
          disabled={item.disabled}
          closeOnClick={!item.keepOpen}
          onClick={item.onSelect}
        >
          {renderMenuLead(item)}
          {text}
          {item.shortcut && <span className="cf-menu-end">{item.shortcut}</span>}
        </BaseContextMenu.Item>
      </div>
    );
  });
}

export interface ContextMenuProps {
  children: ReactElement;
  items: MenuEntry[];
  title?: string;
  "aria-label"?: string;
  disabled?: boolean;
  width?: number | string;
  menuClassName?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Pointer-anchored menu opened by right-click, long-press or Shift+F10. */
export function ContextMenu({
  children,
  items,
  title,
  "aria-label": ariaLabel = "Actions",
  disabled,
  width,
  menuClassName,
  onOpenChange,
  ...open
}: ContextMenuProps) {
  const titleId = useId();
  if (disabled) return children;
  return (
    <BaseContextMenu.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      <BaseContextMenu.Trigger render={children} />
      <BaseContextMenu.Portal>
        <BaseContextMenu.Positioner className="cf-positioner">
          <BaseContextMenu.Popup
            className={cx("cf-popup cf-menu", menuClassName)}
            style={width !== undefined ? ({ width, minWidth: 180 } as CSSProperties) : undefined}
            aria-label={title ? undefined : ariaLabel}
            aria-labelledby={title ? titleId : undefined}
          >
            {title && <div id={titleId} className="cf-menu-title">{title}</div>}
            <ContextEntries items={items} />
          </BaseContextMenu.Popup>
        </BaseContextMenu.Positioner>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  );
}

export interface ProfileSetup {
  done: number;
  total: number;
  nextStep?: string;
  label?: string;
  onContinue?: () => void;
}

export interface ProfileMenuProps {
  name: string;
  email?: string;
  avatar?: ReactNode;
  avatarSrc?: string;
  setup?: ProfileSetup;
  setupProgress?: { completed: number; total: number; label?: string };
  items: MenuEntry[];
  side?: "top" | "bottom";
  align?: "start" | "end";
  className?: string;
}

/** Account menu trigger with optional workspace setup progress. */
export function ProfileMenu({
  name,
  email,
  avatar,
  avatarSrc,
  setup,
  setupProgress,
  items,
  side = "bottom",
  align = "end",
  className,
}: ProfileMenuProps) {
  const resolvedSetup = setup
    ? { done: setup.done, total: setup.total, label: setup.label ?? "Setup", nextStep: setup.nextStep, onContinue: setup.onContinue }
    : setupProgress
      ? { done: setupProgress.completed, total: setupProgress.total, label: setupProgress.label ?? "Setup", nextStep: undefined, onContinue: undefined }
      : undefined;

  const pct = resolvedSetup && resolvedSetup.total > 0
    ? Math.min(100, Math.round((resolvedSetup.done / resolvedSetup.total) * 100))
    : 0;

  return (
    <Menu.Root>
      <Menu.Trigger className={cx("cf-button cf-profile-btn", className)} data-variant="secondary">
        {avatar ?? <Avatar name={name} src={avatarSrc} size={20} decorative />}
        <span>{name}</span>
        <ChevronDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="cf-positioner" side={side} align={align} sideOffset={6}>
          <Menu.Popup className="cf-popup cf-menu cf-profile-pop">
            <div className="cf-profile-head">
              {avatar ?? <Avatar name={name} src={avatarSrc} size={32} decorative />}
              <div className="cf-fold-text">
                <strong>{name}</strong>
                {email && <span className="cf-muted">{email}</span>}
              </div>
            </div>
            {resolvedSetup && (
              <div className="cf-profile-setup">
                <div className="cf-usage-line">
                  <span className="cf-muted">{resolvedSetup.label}</span>
                  <span className="cf-time">{resolvedSetup.done}/{resolvedSetup.total}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={resolvedSetup.label}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="cf-bar"
                >
                  <span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} />
                </div>
                {(resolvedSetup.nextStep || resolvedSetup.onContinue) && (
                  <div className="cf-usage-line">
                    {resolvedSetup.nextStep && <span className="cf-muted">{resolvedSetup.nextStep}</span>}
                    {resolvedSetup.onContinue && (
                      <Button size="sm" variant="ghost" onClick={resolvedSetup.onContinue}>
                        Continue
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
            <div role="separator" className="cf-menu-separator" />
            {items.map((item, index) => {
              if (item.type === "separator") return <div key={index} role="separator" className="cf-menu-separator" />;
              if (item.type === "submenu") return null;
              const divider = item.divider ? <div role="separator" className="cf-menu-separator" /> : null;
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
                      <span className="cf-menu-text">{item.label}</span>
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
                    <span className="cf-menu-text">{item.label}</span>
                    {item.shortcut && <span className="cf-menu-end">{item.shortcut}</span>}
                  </Menu.Item>
                </div>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export interface TreeNode {
  id: string;
  label: string;
  detail?: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  children?: TreeNode[];
}

export interface TreeViewProps {
  items: TreeNode[];
  selected?: string | null;
  defaultSelected?: string | null;
  selectedId?: string;
  defaultSelectedId?: string;
  onSelect?: (node: TreeNode) => void;
  expanded?: string[];
  defaultExpanded?: string[];
  defaultExpandedIds?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  guides?: boolean;
  emptyText?: string;
  "aria-label": string;
  className?: string;
}

interface FlatTreeRow {
  node: TreeNode;
  level: number;
  parentId: string | null;
  isBranch: boolean;
  hasChildren: boolean;
  posInSet: number;
  setSize: number;
}

/** Hierarchical list following the ARIA tree pattern with arrow-key navigation. */
export function TreeView({
  items,
  selected: selectedProp,
  defaultSelected,
  selectedId,
  defaultSelectedId,
  onSelect,
  expanded: expandedProp,
  defaultExpanded,
  defaultExpandedIds,
  onExpandedChange,
  guides = true,
  emptyText = "Empty",
  "aria-label": ariaLabel,
  className,
}: TreeViewProps) {
  const resolvedSelected = selectedProp !== undefined ? selectedProp : selectedId;
  const resolvedDefaultSelected =
    defaultSelected !== undefined ? defaultSelected : (defaultSelectedId ?? items[0]?.id ?? null);

  const [expanded, setExpanded] = useControlled<string[]>(
    expandedProp,
    defaultExpanded ?? defaultExpandedIds ?? [],
    onExpandedChange,
  );

  const flat: FlatTreeRow[] = [];
  const walk = (nodes: TreeNode[], level: number, parentId: string | null) => {
    nodes.forEach((node, idx) => {
      const isBranch = Array.isArray(node.children);
      const hasChildren = Boolean(node.children && node.children.length > 0);
      flat.push({
        node,
        level,
        parentId,
        isBranch,
        hasChildren,
        posInSet: idx + 1,
        setSize: nodes.length,
      });
      if (hasChildren && expanded.includes(node.id)) walk(node.children!, level + 1, node.id);
    });
  };
  walk(items, 1, null);

  const [selected, setSelected] = useControlled<string | null>(
    resolvedSelected,
    resolvedDefaultSelected,
    (id) => {
      if (!id) return;
      const found = flat.find((r) => r.node.id === id);
      if (found) onSelect?.(found.node);
    },
  );
  const [focusedId, setFocusedId] = useState<string>(resolvedDefaultSelected ?? items[0]?.id ?? "");
  const refs = useRef<Map<string, HTMLLIElement>>(new Map());

  const focusRow = (id: string) => {
    setFocusedId(id);
    refs.current.get(id)?.focus();
  };

  const toggleExpand = (id: string, open: boolean) => {
    const next = open ? (expanded.includes(id) ? expanded : [...expanded, id]) : expanded.filter((x) => x !== id);
    setExpanded(next);
  };

  const findNextEnabled = (startIndex: number, step: 1 | -1) => {
    let i = startIndex + step;
    while (i >= 0 && i < flat.length) {
      if (!flat[i]?.node.disabled) return flat[i];
      i += step;
    }
    return undefined;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>, row: FlatTreeRow, index: number) => {
    const isExpanded = expanded.includes(row.node.id);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = findNextEnabled(index, 1);
      if (next) focusRow(next.node.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = findNextEnabled(index, -1);
      if (prev) focusRow(prev.node.id);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (row.isBranch && !isExpanded) toggleExpand(row.node.id, true);
      else if (row.hasChildren && isExpanded) {
        const firstChild = row.node.children?.find((c) => !c.disabled);
        if (firstChild) focusRow(firstChild.id);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (row.isBranch && isExpanded) toggleExpand(row.node.id, false);
      else if (row.parentId) focusRow(row.parentId);
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = flat.find((r) => !r.node.disabled);
      if (first) focusRow(first.node.id);
    } else if (event.key === "End") {
      event.preventDefault();
      const last = [...flat].reverse().find((r) => !r.node.disabled);
      if (last) focusRow(last.node.id);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (row.node.disabled) return;
      setSelected(row.node.id);
      if (row.isBranch) toggleExpand(row.node.id, !isExpanded);
    } else if (event.key === " ") {
      event.preventDefault();
      if (row.node.disabled) return;
      setSelected(row.node.id);
    } else if (event.key === "*") {
      event.preventDefault();
      const siblingBranches = flat
        .filter((r) => r.parentId === row.parentId && r.isBranch && !r.node.disabled)
        .map((r) => r.node.id);
      const merged = Array.from(new Set([...expanded, ...siblingBranches]));
      setExpanded(merged);
    } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const char = event.key.toLowerCase();
      const ordered = [...flat.slice(index + 1), ...flat.slice(0, index)];
      const match = ordered.find((r) => !r.node.disabled && r.node.label.toLowerCase().startsWith(char));
      if (match) {
        event.preventDefault();
        focusRow(match.node.id);
      }
    }
  };

  return (
    <ul
      role="tree"
      aria-label={ariaLabel}
      data-guides={guides || undefined}
      className={cx("cf-tree-view", className)}
    >
      {flat.map((row, index) => {
        const isOpen = expanded.includes(row.node.id);
        const isSelected = selected === row.node.id;
        const metaText = row.node.meta ?? row.node.detail;
        return (
          <li
            key={row.node.id}
            ref={(el) => { if (el) refs.current.set(row.node.id, el); else refs.current.delete(row.node.id); }}
            role="treeitem"
            aria-level={row.level}
            aria-posinset={row.posInSet}
            aria-setsize={row.setSize}
            aria-selected={isSelected}
            aria-disabled={row.node.disabled || undefined}
            aria-expanded={row.isBranch ? isOpen : undefined}
            tabIndex={focusedId === row.node.id || (!focusedId && index === 0) ? 0 : -1}
            className="cf-tree-item"
            data-disabled={row.node.disabled || undefined}
            style={{ paddingLeft: (row.level - 1) * 18 + 8 }}
            onClick={(event) => {
              event.stopPropagation();
              if (row.node.disabled) return;
              setFocusedId(row.node.id);
              setSelected(row.node.id);
              if (row.isBranch) toggleExpand(row.node.id, !isOpen);
            }}
            onKeyDown={(event) => onKeyDown(event, row, index)}
          >
            {row.isBranch ? (
              <span className="cf-tree-caret" data-open={isOpen || undefined} aria-hidden="true"><ChevronRightIcon /></span>
            ) : <span className="cf-tree-pad" aria-hidden="true" />}
            {row.node.icon}
            <span className="cf-tree-label">{row.node.label}</span>
            {metaText && <span className="cf-muted cf-tree-meta">{metaText}</span>}
            {row.isBranch && !row.hasChildren && isOpen && (
              <span className="cf-muted cf-tree-empty">({emptyText})</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface IntegrationItem {
  id: string;
  name: string;
  category?: string;
  description?: string;
  icon?: ReactNode;
  logo?: ReactNode;
  connected?: boolean;
  account?: string;
  capabilities?: string[];
}

export interface IntegrationPickerLabels {
  title?: string;
  search?: string;
  explore?: string;
  connect?: string;
  disconnect?: string;
}

export interface IntegrationPickerProps {
  title?: string;
  appName?: string;
  appIcon?: ReactNode;
  defaultSelected?: string;
  integrations: IntegrationItem[];
  action?: "explore" | "connect";
  labels?: IntegrationPickerLabels;
  onToggle?: (item: IntegrationItem) => void;
  onConfigure?: (item: IntegrationItem) => void;
  onExplore?: (id: string) => void;
  onBack?: () => void;
  onClose?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Searchable service directory with connection state, two-tile preview and configuration actions. */
export function IntegrationPicker({
  title,
  appName = "Coface",
  appIcon,
  defaultSelected,
  integrations,
  action = "explore",
  labels,
  onToggle,
  onConfigure,
  onExplore,
  onBack,
  onClose,
  headingLevel = 3,
  className,
}: IntegrationPickerProps) {
  const [query, setQuery] = useState("");
  const [pickedId, setPickedId] = useState<string>(defaultSelected ?? integrations[0]?.id ?? "");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const shown = integrations.filter((item) =>
    `${item.name} ${item.category ?? ""} ${item.description ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const picked = shown.find((i) => i.id === pickedId) ?? integrations.find((i) => i.id === pickedId) ?? shown[0];
  const resolvedTitle = labels?.title ?? title ?? "Integrations";
  const searchPlaceholder = labels?.search ?? "Search services…";
  const connectLabel = labels?.connect ?? "Connect";
  const disconnectLabel = labels?.disconnect ?? "Disconnect";
  const exploreLabel = labels?.explore ?? "Explore integration";
  const showDetailPane = Boolean(onExplore || defaultSelected || appIcon || labels || action === "connect");

  const onSearchKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" && shown.length > 0) {
      event.preventDefault();
      const idx = shown.findIndex((i) => i.id === picked?.id);
      const next = shown[(idx + 1) % shown.length];
      if (next) setPickedId(next.id);
    } else if (event.key === "ArrowUp" && shown.length > 0) {
      event.preventDefault();
      const idx = shown.findIndex((i) => i.id === picked?.id);
      const prev = shown[(idx - 1 + shown.length) % shown.length];
      if (prev) setPickedId(prev.id);
    } else if (event.key === "Enter" && picked && onToggle) {
      event.preventDefault();
      onToggle(picked);
    } else if (event.key === "ArrowLeft" && query === "" && onBack) {
      event.preventDefault();
      onBack();
    } else if (event.key === "Escape") {
      if (query !== "") {
        event.preventDefault();
        setQuery("");
      } else if (onClose) {
        event.preventDefault();
        onClose();
      }
    }
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId} onKeyDown={onSearchKeyDown}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          {onBack && (
            <Button size="sm" variant="ghost" aria-label="Back" onClick={onBack}>
              <ChevronLeftIcon />
            </Button>
          )}
          <Heading id={titleId} className="cf-card-title">{resolvedTitle}</Heading>
        </div>
        <span className="cf-time">{integrations.filter((i) => i.connected).length} connected</span>
      </header>
      <div className="cf-card-body">
        <TextField
          label={searchPlaceholder}
          hideLabel
          placeholder={searchPlaceholder}
          clearable
          value={query}
          onChange={setQuery}
        />
        <div className={cx("cf-int-picker-grid", showDetailPane && "cf-int-picker-split")}>
          <ul className="cf-integrations">
            {shown.map((item) => {
              const isPicked = picked?.id === item.id;
              return (
                <li
                  key={item.id}
                  data-selected={isPicked || undefined}
                  onClick={() => setPickedId(item.id)}
                >
                  <div className="cf-fold-text">
                    <span className="cf-int-head">
                      {(item.logo ?? item.icon) && <span className="cf-int-logo" aria-hidden="true">{item.logo ?? item.icon}</span>}
                      <strong>{item.name}</strong>
                      <Badge tone={item.connected ? "success" : "neutral"}>
                        {item.connected ? "Connected" : (item.category ?? "Available")}
                      </Badge>
                    </span>
                    {item.description && <span className="cf-muted">{item.description}</span>}
                    {item.account && <span className="cf-time">{item.account}</span>}
                  </div>
                  <div className="cf-fold-actions">
                    {item.connected && onConfigure && (
                      <Button size="sm" variant="secondary" onClick={() => onConfigure(item)}>Configure</Button>
                    )}
                    {onToggle && (
                      <Button size="sm" variant={item.connected ? "ghost" : "primary"} onClick={() => onToggle(item)}>
                        {item.connected ? disconnectLabel : connectLabel}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
            {shown.length === 0 && <li className="cf-muted">No matching services.</li>}
          </ul>

          {showDetailPane && picked && (
            <div className="cf-int-detail" aria-live="polite">
              <div className="cf-int-tiles" aria-hidden="true">
                <span className="cf-int-tile">{appIcon ?? appName.slice(0, 2).toUpperCase()}</span>
                <span className="cf-int-link" data-connected={picked.connected || undefined}>⇄</span>
                <span className="cf-int-tile">{picked.logo ?? picked.icon ?? picked.name.slice(0, 2).toUpperCase()}</span>
              </div>
              <div className="cf-usage-line">
                <strong>{appName} + {picked.name}</strong>
                {action === "explore" && onToggle && (
                  <Switch
                    aria-label={`${picked.connected ? disconnectLabel : connectLabel} ${picked.name}`}
                    checked={Boolean(picked.connected)}
                    onChange={() => onToggle(picked)}
                  />
                )}
              </div>
              {picked.description && <p className="cf-muted">{picked.description}</p>}
              {picked.capabilities && picked.capabilities.length > 0 && (
                <div className="cf-int-caps">
                  {picked.capabilities.map((cap) => (
                    <Badge key={cap} tone="neutral">{cap}</Badge>
                  ))}
                </div>
              )}
              <div className="cf-fold-actions">
                {action === "explore" && onExplore && (
                  <Button size="sm" variant="secondary" onClick={() => onExplore(picked.id)}>
                    {exploreLabel}
                  </Button>
                )}
                {action === "connect" && onToggle && (
                  <Button
                    size="sm"
                    variant={picked.connected ? "secondary" : "primary"}
                    onClick={() => onToggle(picked)}
                  >
                    {picked.connected ? disconnectLabel : connectLabel}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export interface IntegrationSettingField {
  id: string;
  label: string;
  kind: "text" | "switch";
  value: string | boolean;
  hint?: string;
}

export interface IntegrationValues {
  enabled: boolean;
  siteUrl: string;
  timeZone: string;
  apiKey: string;
  [key: string]: string | boolean;
}

const DEFAULT_TIME_ZONES = [
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
];

export interface IntegrationSettingsProps {
  service?: string;
  name?: string;
  logo?: ReactNode;
  count?: number;
  meta?: string;
  description?: string;
  fields?: IntegrationSettingField[];
  defaultValues?: Partial<IntegrationValues>;
  siteHint?: string;
  timeZones?: string[];
  onGenerateKey?: () => string | Promise<string>;
  onToggle?: (enabled: boolean) => void;
  onSave?: (values: Record<string, string | boolean>) => void | Promise<unknown>;
  onDisconnect?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Connected-service configuration form with on/off switch, API key, validated site URL, time zone and dirty-state save bar. */
export function IntegrationSettings({
  service,
  name,
  logo,
  count,
  meta,
  description,
  fields,
  defaultValues,
  siteHint = "Base URL where webhooks and callbacks are sent.",
  timeZones = DEFAULT_TIME_ZONES,
  onGenerateKey,
  onToggle,
  onSave,
  onDisconnect,
  headingLevel = 3,
  className,
}: IntegrationSettingsProps) {
  const displayName = name ?? service ?? "Integration";
  const isCustomFields = Boolean(fields && fields.length > 0);
  const initial: Record<string, string | boolean> = isCustomFields
    ? Object.fromEntries(fields!.map((f) => [f.id, f.value]))
    : {
        enabled: defaultValues?.enabled ?? true,
        siteUrl: defaultValues?.siteUrl ?? "https://app.example.com",
        timeZone: defaultValues?.timeZone ?? timeZones[0] ?? "UTC",
        apiKey: defaultValues?.apiKey ?? "cf_key_example_placeholder_0001",
      };

  const [values, setValues] = useState<Record<string, string | boolean>>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string | boolean>>(initial);
  const [keyAnnouncement, setKeyAnnouncement] = useState("");
  const { busy, failed, run } = useAction();
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const enabled = isCustomFields ? true : Boolean(values.enabled);
  const siteUrl = String(values.siteUrl ?? "");
  const siteUrlInvalid = !isCustomFields && siteUrl.length > 0 && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(siteUrl);

  const dirty = isCustomFields
    ? fields!.some((f) => values[f.id] !== savedSnapshot[f.id])
    : Object.keys(initial).some((k) => values[k] !== savedSnapshot[k]);

  const save = async () => {
    if (siteUrlInvalid) return;
    await run(async () => {
      await onSave?.(values);
      setSavedSnapshot(values);
    });
  };

  const generateKey = async () => {
    const nextKey = onGenerateKey
      ? await onGenerateKey()
      : `cf_key_${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
    setValues((prev) => ({ ...prev, apiKey: nextKey }));
    setKeyAnnouncement("New API key generated. Copy it now before leaving.");
  };

  const subtitle = !enabled && !isCustomFields ? "Integration paused" : (meta ?? description);

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          {logo && <span className="cf-int-logo" aria-hidden="true">{logo}</span>}
          <div>
            <div className="cf-int-head">
              <Heading id={titleId} className="cf-card-title">{displayName}</Heading>
              {count !== undefined && <Badge tone="neutral">{count}</Badge>}
            </div>
            {subtitle && <p className="cf-muted">{subtitle}</p>}
          </div>
        </div>
        <div className="cf-fold-actions">
          {!isCustomFields && (
            <Switch
              aria-label={`Enable ${displayName}`}
              checked={enabled}
              onChange={(checked) => {
                setValues((prev) => ({ ...prev, enabled: checked }));
                onToggle?.(checked);
              }}
            />
          )}
          {onDisconnect && <Button size="sm" variant="danger" onClick={onDisconnect}>Disconnect</Button>}
        </div>
      </header>

      {(isCustomFields || enabled) && (
        <div className="cf-card-body cf-decision">
          {isCustomFields ? (
            fields!.map((field) =>
              field.kind === "switch" ? (
                <Switch
                  key={field.id}
                  label={field.label}
                  description={field.hint}
                  align="end"
                  checked={Boolean(values[field.id])}
                  onChange={(checked) => setValues({ ...values, [field.id]: checked })}
                />
              ) : (
                <TextField
                  key={field.id}
                  label={field.label}
                  hint={field.hint}
                  value={String(values[field.id] ?? "")}
                  onChange={(next) => setValues({ ...values, [field.id]: next })}
                />
              ),
            )
          ) : (
            <>
              <div className="cf-int-key-row">
                <TextField
                  label="API key"
                  readOnly
                  copyable
                  value={String(values.apiKey ?? "")}
                />
                <Button size="sm" variant="secondary" onClick={() => void generateKey()}>
                  Generate key
                </Button>
                <span className="cf-sr-only" aria-live="polite">{keyAnnouncement}</span>
              </div>
              <TextField
                label="Site address"
                type="url"
                hint={siteHint}
                error={siteUrlInvalid ? "Enter a valid http:// or https:// address." : undefined}
                value={siteUrl}
                onChange={(next) => setValues((prev) => ({ ...prev, siteUrl: next }))}
              />
              <Select
                label="Time zone"
                value={String(values.timeZone ?? timeZones[0] ?? "UTC")}
                options={timeZones.map((tz) => ({ value: tz, label: tz }))}
                onChange={(next) => setValues((prev) => ({ ...prev, timeZone: next ?? "UTC" }))}
              />
            </>
          )}
          {failed && <p className="cf-error-text" role="alert">Could not save settings. Try again.</p>}
        </div>
      )}

      {dirty && (
        <footer className="cf-card-foot cf-dirty-bar" role="status">
          <span className="cf-muted">Unsaved changes</span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setValues(savedSnapshot)}>Discard</Button>
          <Button size="sm" variant="primary" loading={busy} disabled={siteUrlInvalid} onClick={() => void save()}>Save</Button>
        </footer>
      )}
    </section>
  );
}
