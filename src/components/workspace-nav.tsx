"use client";
import { ContextMenu as BaseContextMenu } from "@base-ui/react/context-menu";
import { Menu } from "@base-ui/react/menu";
import { useId, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useAction, useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, ChevronRightIcon } from "../lib/icons.js";
import { Button } from "./actions.js";
import { Switch, TextField } from "./fields.js";
import type { MenuEntry } from "./overlays.js";
import { Avatar, Badge } from "./status.js";

function ContextEntries({ items }: { items: MenuEntry[] }) {
  return items.map((item, index) => {
    if (item.type === "separator") return <div key={index} role="separator" className="cf-menu-separator" />;
    const text = <span className="cf-menu-text">{item.label}</span>;
    if (item.type === "check") {
      return (
        <BaseContextMenu.CheckboxItem
          key={index}
          className="cf-menu-item"
          disabled={item.disabled}
          checked={item.checked}
          onCheckedChange={(checked) => item.onChange(checked)}
        >
          {item.icon}
          {text}
          <BaseContextMenu.CheckboxItemIndicator className="cf-menu-end"><CheckIcon /></BaseContextMenu.CheckboxItemIndicator>
        </BaseContextMenu.CheckboxItem>
      );
    }
    if (item.type === "submenu") {
      return (
        <BaseContextMenu.SubmenuRoot key={index}>
          <BaseContextMenu.SubmenuTrigger className="cf-menu-item" disabled={item.disabled}>
            {item.icon}
            {text}
            <ChevronRightIcon className="cf-menu-end" />
          </BaseContextMenu.SubmenuTrigger>
          <BaseContextMenu.Portal>
            <BaseContextMenu.Positioner className="cf-positioner" sideOffset={2}>
              <BaseContextMenu.Popup className="cf-popup cf-menu"><ContextEntries items={item.items} /></BaseContextMenu.Popup>
            </BaseContextMenu.Positioner>
          </BaseContextMenu.Portal>
        </BaseContextMenu.SubmenuRoot>
      );
    }
    return (
      <BaseContextMenu.Item
        key={index}
        className="cf-menu-item"
        data-destructive={item.destructive || undefined}
        disabled={item.disabled}
        onClick={item.onSelect}
      >
        {item.icon}
        {text}
        {item.shortcut && <span className="cf-menu-end">{item.shortcut}</span>}
      </BaseContextMenu.Item>
    );
  });
}

export interface ContextMenuProps {
  children: ReactElement;
  items: MenuEntry[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Pointer-anchored menu opened by right-click, long-press or Shift+F10. */
export function ContextMenu({ children, items, onOpenChange, ...open }: ContextMenuProps) {
  return (
    <BaseContextMenu.Root {...open} onOpenChange={(next) => onOpenChange?.(next)}>
      <BaseContextMenu.Trigger render={children} />
      <BaseContextMenu.Portal>
        <BaseContextMenu.Positioner className="cf-positioner">
          <BaseContextMenu.Popup className="cf-popup cf-menu">
            <ContextEntries items={items} />
          </BaseContextMenu.Popup>
        </BaseContextMenu.Positioner>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  );
}

export interface ProfileMenuProps {
  name: string;
  email?: string;
  avatarSrc?: string;
  setupProgress?: { completed: number; total: number; label?: string };
  items: MenuEntry[];
  side?: "top" | "bottom";
  align?: "start" | "end";
  className?: string;
}

/** Account menu trigger with optional workspace setup progress. */
export function ProfileMenu({
  name, email, avatarSrc, setupProgress, items, side = "bottom", align = "end", className,
}: ProfileMenuProps) {
  const pct = setupProgress && setupProgress.total > 0
    ? Math.min(100, Math.round((setupProgress.completed / setupProgress.total) * 100))
    : 0;

  return (
    <Menu.Root>
      <Menu.Trigger className={cx("cf-button cf-profile-btn", className)} data-variant="secondary">
        <Avatar name={name} src={avatarSrc} size={20} decorative />
        <span>{name}</span>
        <ChevronDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="cf-positioner" side={side} align={align} sideOffset={6}>
          <Menu.Popup className="cf-popup cf-menu cf-profile-pop">
            <div className="cf-profile-head">
              <Avatar name={name} src={avatarSrc} size={32} decorative />
              <div className="cf-fold-text">
                <strong>{name}</strong>
                {email && <span className="cf-muted">{email}</span>}
              </div>
            </div>
            {setupProgress && (
              <div className="cf-profile-setup">
                <div className="cf-usage-line">
                  <span className="cf-muted">{setupProgress.label ?? "Setup"}</span>
                  <span className="cf-time">{setupProgress.completed}/{setupProgress.total}</span>
                </div>
                <span className="cf-bar"><span style={{ width: `${pct}%`, background: "var(--cf-accent)" }} /></span>
              </div>
            )}
            <div role="separator" className="cf-menu-separator" />
            {items.map((item, index) => {
              if (item.type === "separator") return <div key={index} role="separator" className="cf-menu-separator" />;
              if (item.type === "check") {
                return (
                  <Menu.CheckboxItem key={index} className="cf-menu-item" disabled={item.disabled} checked={item.checked} onCheckedChange={(checked) => item.onChange(checked)}>
                    {item.icon}
                    <span className="cf-menu-text">{item.label}</span>
                    <Menu.CheckboxItemIndicator className="cf-menu-end"><CheckIcon /></Menu.CheckboxItemIndicator>
                  </Menu.CheckboxItem>
                );
              }
              if (item.type === "submenu") return null;
              return (
                <Menu.Item key={index} className="cf-menu-item" data-destructive={item.destructive || undefined} disabled={item.disabled} onClick={item.onSelect}>
                  {item.icon}
                  <span className="cf-menu-text">{item.label}</span>
                  {item.shortcut && <span className="cf-menu-end">{item.shortcut}</span>}
                </Menu.Item>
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
  icon?: ReactNode;
  children?: TreeNode[];
}

export interface TreeViewProps {
  items: TreeNode[];
  selectedId?: string;
  defaultSelectedId?: string;
  onSelect?: (node: TreeNode) => void;
  defaultExpandedIds?: string[];
  "aria-label": string;
  className?: string;
}

interface FlatTreeRow {
  node: TreeNode;
  level: number;
  parentId: string | null;
  hasChildren: boolean;
}

/** Hierarchical list following the ARIA tree pattern with arrow-key navigation. */
export function TreeView({
  items, selectedId, defaultSelectedId, onSelect, defaultExpandedIds = [], "aria-label": ariaLabel, className,
}: TreeViewProps) {
  const [selected, setSelected] = useControlled(selectedId, defaultSelectedId ?? items[0]?.id ?? "", (id) => {
    const found = flat.find((r) => r.node.id === id);
    if (found) onSelect?.(found.node);
  });
  const [expanded, setExpanded] = useState<string[]>(defaultExpandedIds);
  const [focusedId, setFocusedId] = useState<string>(defaultSelectedId ?? items[0]?.id ?? "");
  const refs = useRef<Map<string, HTMLLIElement>>(new Map());

  const flat: FlatTreeRow[] = [];
  const walk = (nodes: TreeNode[], level: number, parentId: string | null) => {
    for (const node of nodes) {
      const hasChildren = Boolean(node.children && node.children.length > 0);
      flat.push({ node, level, parentId, hasChildren });
      if (hasChildren && expanded.includes(node.id)) walk(node.children!, level + 1, node.id);
    }
  };
  walk(items, 1, null);

  const focusRow = (id: string) => {
    setFocusedId(id);
    refs.current.get(id)?.focus();
  };

  const toggleExpand = (id: string, open: boolean) => {
    setExpanded((prev) => (open ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>, row: FlatTreeRow, index: number) => {
    const isExpanded = expanded.includes(row.node.id);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = flat[index + 1];
      if (next) focusRow(next.node.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = flat[index - 1];
      if (prev) focusRow(prev.node.id);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (row.hasChildren && !isExpanded) toggleExpand(row.node.id, true);
      else if (row.hasChildren && isExpanded && row.node.children?.[0]) focusRow(row.node.children[0].id);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (row.hasChildren && isExpanded) toggleExpand(row.node.id, false);
      else if (row.parentId) focusRow(row.parentId);
    } else if (event.key === "Home" && flat[0]) {
      event.preventDefault();
      focusRow(flat[0].node.id);
    } else if (event.key === "End" && flat.at(-1)) {
      event.preventDefault();
      focusRow(flat.at(-1)!.node.id);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelected(row.node.id);
    }
  };

  return (
    <ul role="tree" aria-label={ariaLabel} className={cx("cf-tree-view", className)}>
      {flat.map((row, index) => {
        const isOpen = expanded.includes(row.node.id);
        const isSelected = selected === row.node.id;
        return (
          <li
            key={row.node.id}
            ref={(el) => { if (el) refs.current.set(row.node.id, el); else refs.current.delete(row.node.id); }}
            role="treeitem"
            aria-level={row.level}
            aria-selected={isSelected}
            aria-expanded={row.hasChildren ? isOpen : undefined}
            tabIndex={focusedId === row.node.id || (!focusedId && index === 0) ? 0 : -1}
            className="cf-tree-item"
            style={{ paddingLeft: (row.level - 1) * 18 + 8 }}
            onClick={(event) => {
              event.stopPropagation();
              setFocusedId(row.node.id);
              setSelected(row.node.id);
              if (row.hasChildren) toggleExpand(row.node.id, !isOpen);
            }}
            onKeyDown={(event) => onKeyDown(event, row, index)}
          >
            {row.hasChildren ? (
              <span className="cf-tree-caret" data-open={isOpen || undefined} aria-hidden="true"><ChevronRightIcon /></span>
            ) : <span className="cf-tree-pad" aria-hidden="true" />}
            {row.node.icon}
            <span className="cf-tree-label">{row.node.label}</span>
            {row.node.detail && <span className="cf-muted">{row.node.detail}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  description: string;
  connected?: boolean;
  account?: string;
}

export interface IntegrationPickerProps {
  title?: string;
  integrations: IntegrationItem[];
  onToggle?: (item: IntegrationItem) => void;
  onConfigure?: (item: IntegrationItem) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Searchable service directory with connection state and configuration actions. */
export function IntegrationPicker({
  title = "Integrations", integrations, onToggle, onConfigure, headingLevel = 3, className,
}: IntegrationPickerProps) {
  const [query, setQuery] = useState("");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const shown = integrations.filter((item) =>
    `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{integrations.filter((i) => i.connected).length} connected</span>
      </header>
      <div className="cf-card-body">
        <TextField label="Search integrations" hideLabel placeholder="Search services…" clearable value={query} onChange={setQuery} />
        <ul className="cf-integrations">
          {shown.map((item) => (
            <li key={item.id}>
              <div className="cf-fold-text">
                <span className="cf-int-head">
                  <strong>{item.name}</strong>
                  <Badge tone={item.connected ? "success" : "neutral"}>{item.connected ? "Connected" : item.category}</Badge>
                </span>
                <span className="cf-muted">{item.description}</span>
                {item.account && <span className="cf-time">{item.account}</span>}
              </div>
              <div className="cf-fold-actions">
                {item.connected && onConfigure && <Button size="sm" variant="secondary" onClick={() => onConfigure(item)}>Configure</Button>}
                {onToggle && (
                  <Button size="sm" variant={item.connected ? "ghost" : "primary"} onClick={() => onToggle(item)}>
                    {item.connected ? "Disconnect" : "Connect"}
                  </Button>
                )}
              </div>
            </li>
          ))}
          {shown.length === 0 && <li className="cf-muted">No matching services.</li>}
        </ul>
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

export interface IntegrationSettingsProps {
  service: string;
  description?: string;
  fields: IntegrationSettingField[];
  onSave: (values: Record<string, string | boolean>) => void | Promise<unknown>;
  onDisconnect?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Connected-service configuration form with a dirty-state save and discard bar. */
export function IntegrationSettings({
  service, description, fields, onSave, onDisconnect, headingLevel = 3, className,
}: IntegrationSettingsProps) {
  const initial = Object.fromEntries(fields.map((f) => [f.id, f.value]));
  const [values, setValues] = useState<Record<string, string | boolean>>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string | boolean>>(initial);
  const { busy, failed, run } = useAction();
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const dirty = fields.some((f) => values[f.id] !== savedSnapshot[f.id]);

  const save = async () => {
    await run(async () => {
      await onSave(values);
      setSavedSnapshot(values);
    });
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{service}</Heading>
          {description && <p className="cf-muted">{description}</p>}
        </div>
        {onDisconnect && <Button size="sm" variant="danger" onClick={onDisconnect}>Disconnect</Button>}
      </header>
      <div className="cf-card-body cf-decision">
        {fields.map((field) =>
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
        )}
        {failed && <p className="cf-error-text" role="alert">Could not save settings. Try again.</p>}
      </div>
      {dirty && (
        <footer className="cf-card-foot cf-dirty-bar" role="status">
          <span className="cf-muted">Unsaved changes</span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setValues(savedSnapshot)}>Discard</Button>
          <Button size="sm" variant="primary" loading={busy} onClick={() => void save()}>Save</Button>
        </footer>
      )}
    </section>
  );
}

export interface FinderNode {
  id: string;
  name: string;
  kind?: "phase" | "step" | "tool" | "file" | "artifact";
  status?: "queued" | "running" | "waiting" | "done" | "failed";
  meta?: string;
  preview?: ReactNode;
  children?: FinderNode[];
}

export interface AgentFinderProps {
  title?: string;
  nodes: FinderNode[];
  selectedPath?: string[];
  defaultSelectedPath?: string[];
  onSelectPath?: (path: string[], node: FinderNode) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Column-browser / file-manager view for exploring an agent run's phases, steps, and artifacts. */
export function AgentFinder({
  title = "Run explorer", nodes, selectedPath, defaultSelectedPath, onSelectPath, headingLevel = 3, className,
}: AgentFinderProps) {
  const initialPath = defaultSelectedPath ?? (nodes[0] ? [nodes[0].id] : []);
  const [path, setPath] = useControlled(selectedPath, initialPath, (next) => {
    const last = resolvePath(nodes, next).at(-1);
    if (last) onSelectPath?.(next, last);
  });
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  function resolvePath(root: FinderNode[], ids: string[]): FinderNode[] {
    const out: FinderNode[] = [];
    let current = root;
    for (const id of ids) {
      const hit = current.find((n) => n.id === id);
      if (!hit) break;
      out.push(hit);
      current = hit.children ?? [];
    }
    return out;
  }

  const resolved = resolvePath(nodes, path);
  const columns: FinderNode[][] = [nodes];
  for (const item of resolved) {
    if (item.children && item.children.length > 0) columns.push(item.children);
  }
  const activeNode = resolved.at(-1);

  const pick = (colIndex: number, node: FinderNode) => {
    const prefix = path.slice(0, colIndex);
    setPath([...prefix, node.id]);
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{resolved.map((n) => n.name).join(" / ") || "Empty"}</span>
      </header>
      <div className="cf-finder-grid" role="group" aria-labelledby={titleId}>
        {columns.map((items, colIndex) => (
          <ul key={colIndex} className="cf-finder-col" aria-label={`Level ${colIndex + 1}`}>
            {items.map((node) => {
              const selected = path[colIndex] === node.id;
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    className="cf-finder-item"
                    aria-current={selected ? "true" : undefined}
                    data-selected={selected || undefined}
                    onClick={() => pick(colIndex, node)}
                  >
                    <span className="cf-fold-text">
                      <span>{node.name}</span>
                      {node.meta && <span className="cf-muted">{node.meta}</span>}
                    </span>
                    {node.children && node.children.length > 0 && <ChevronRightIcon />}
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
        <div className="cf-finder-preview" role="region" aria-label="Inspector">
          {activeNode ? (
            <div className="cf-decision">
              <div className="cf-change-row">
                <strong>{activeNode.name}</strong>
                {activeNode.kind && <Badge tone="neutral">{activeNode.kind}</Badge>}
                {activeNode.status && <Badge tone={activeNode.status === "done" ? "success" : activeNode.status === "failed" ? "danger" : activeNode.status === "running" ? "accent" : "neutral"}>{activeNode.status}</Badge>}
              </div>
              {activeNode.meta && <p className="cf-muted">{activeNode.meta}</p>}
              {activeNode.preview ?? <p className="cf-muted">Select an artifact or step to inspect its details.</p>}
            </div>
          ) : (
            <p className="cf-muted">Nothing selected.</p>
          )}
        </div>
      </div>
    </section>
  );
}
