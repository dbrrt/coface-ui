"use client";
import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Field } from "@base-ui/react/field";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, CloseIcon, PlusIcon } from "../lib/icons.js";
import type { FieldShellProps, SelectOption } from "./fields.js";

export type ComboboxOption = SelectOption;

export interface ComboboxProps extends FieldShellProps {
  options: ComboboxOption[];
  /** Single option value, or an array of values when `multiple` is enabled. */
  value?: string | string[] | null;
  defaultValue?: string | string[] | null;
  onChange?: ((value: any) => void);
  /** Pick multiple values as chips (`false` by default for single-value callers, `true` when `value`/`defaultValue` is an array). */
  multiple?: boolean;
  /** Offer a create row when no option matches the typed text exactly. */
  creatable?: boolean;
  /** Builds a newly created option (`{ value: text, label: text }` by default). */
  onCreate?: (text: string) => ComboboxOption | void;
  /** Label of the create row (`Create “…”` by default). */
  createLabel?: (text: string) => string;
  /** Show at most this many chips and collapse the rest into `"+N"`. */
  maxVisibleTags?: number;
  /** Open the popup list on mount. */
  defaultOpen?: boolean;
  placeholder?: string;
  emptyText?: string;
  name?: string;
}

/** A select to type in, supporting single or multi-chip selection, grouped options, and create-on-the-fly. */
export function Combobox({
  label, hideLabel, hint, error, optional, required, disabled, className,
  options, value, defaultValue, onChange,
  multiple, creatable = false, onCreate, createLabel = (text) => `Create “${text}”`,
  maxVisibleTags, defaultOpen = false,
  placeholder = "Search…", emptyText = "No matches", name,
}: ComboboxProps) {
  const isMulti = multiple ?? (Array.isArray(value) || Array.isArray(defaultValue));

  if (!isMulti && !creatable) {
    const find = (id: string | string[] | null | undefined) => {
      if (id === undefined) return undefined;
      const scalar = Array.isArray(id) ? (id[0] ?? null) : id;
      return scalar === null ? null : (options.find((option) => option.value === scalar) ?? null);
    };
    return (
      <Field.Root className={cx("cf-field", className)} invalid={Boolean(error)} disabled={disabled}>
        <BaseCombobox.Root
          items={options}
          value={find(value)}
          defaultValue={find(defaultValue)}
          defaultOpen={defaultOpen}
          name={name}
          required={required}
          disabled={disabled}
          isItemEqualToValue={(item: SelectOption, other: SelectOption) => item.value === other.value}
          onValueChange={(next: SelectOption | null) => onChange?.(next?.value ?? null)}
        >
          {label !== undefined && (
            <Field.Label className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
              {label}
              {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
              {optional && <span className="cf-field-optional"> Optional</span>}
            </Field.Label>
          )}
          <BaseCombobox.InputGroup className="cf-input">
            <BaseCombobox.Input placeholder={placeholder} aria-label={label === undefined ? placeholder : undefined} />
            <BaseCombobox.Trigger className="cf-input-action" aria-label="Show options"><ChevronDownIcon /></BaseCombobox.Trigger>
          </BaseCombobox.InputGroup>
          <BaseCombobox.Portal>
            <BaseCombobox.Positioner className="cf-positioner" sideOffset={4}>
              <BaseCombobox.Popup className="cf-popup cf-menu">
                <BaseCombobox.Empty className="cf-picker-empty">{emptyText}</BaseCombobox.Empty>
                <BaseCombobox.List>
                  {(option: SelectOption) => (
                    <BaseCombobox.Item key={option.value} value={option} disabled={option.disabled} className="cf-menu-item">
                      {option.avatar ?? option.icon}
                      <span className="cf-menu-text">
                        {option.label}
                        {option.description && <span className="cf-field-hint">{option.description}</span>}
                      </span>
                      <BaseCombobox.ItemIndicator className="cf-menu-end"><CheckIcon /></BaseCombobox.ItemIndicator>
                    </BaseCombobox.Item>
                  )}
                </BaseCombobox.List>
              </BaseCombobox.Popup>
            </BaseCombobox.Positioner>
          </BaseCombobox.Portal>
        </BaseCombobox.Root>
        {error ? <Field.Error match className="cf-field-error">{error}</Field.Error> : hint && <Field.Description className="cf-field-hint">{hint}</Field.Description>}
      </Field.Root>
    );
  }

  return (
    <RichCombobox
      {...{
        label, hideLabel, hint, error, optional, required, disabled, className,
        options, value, defaultValue, onChange, isMulti, creatable, onCreate,
        createLabel, maxVisibleTags, defaultOpen, placeholder, emptyText, name,
      }}
    />
  );
}

function RichCombobox({
  label, hideLabel, hint, error, optional, required, disabled, className,
  options, value, defaultValue, onChange, isMulti, creatable, onCreate,
  createLabel, maxVisibleTags, defaultOpen, placeholder, emptyText, name,
}: Omit<ComboboxProps, "multiple" | "creatable" | "createLabel" | "defaultOpen" | "placeholder" | "emptyText"> & {
  isMulti: boolean;
  creatable: boolean;
  createLabel: (text: string) => string;
  defaultOpen: boolean;
  placeholder: string;
  emptyText: string;
}) {
  const [createdOptions, setCreatedOptions] = useState<ComboboxOption[]>([]);
  const allOptions = [...options, ...createdOptions.filter((c) => !options.some((o) => o.value === c.value))];

  const toArray = (v: string | string[] | null | undefined): string[] | undefined => {
    if (v === undefined) return undefined;
    if (v === null) return [];
    return Array.isArray(v) ? v : [v];
  };

  const [selected, setSelected] = useControlled<string[]>(
    toArray(value),
    toArray(defaultValue) ?? [],
    (next) => onChange?.(isMulti ? next : (next[0] ?? null)),
  );
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingBackspace, setPendingBackspace] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = allOptions.filter((opt) => !q || opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q));
  const exactMatch = q.length > 0 && allOptions.some((opt) => opt.label.toLowerCase() === q || opt.value.toLowerCase() === q);
  const showCreate = creatable && query.trim().length > 0 && !exactMatch;

  type RowItem = { kind: "option"; option: ComboboxOption } | { kind: "create"; text: string };
  const groups = [...new Set(filtered.map((o) => o.group ?? ""))];
  const orderedOptions = groups.flatMap((g) => filtered.filter((o) => (o.group ?? "") === g));
  const rows: RowItem[] = [
    ...orderedOptions.map((option): RowItem => ({ kind: "option", option })),
    ...(showCreate ? [{ kind: "create" as const, text: query.trim() }] : []),
  ];

  const safeActive = rows.length === 0 ? -1 : Math.min(activeIndex, rows.length - 1);

  const toggleValue = (opt: ComboboxOption) => {
    if (opt.disabled) return;
    if (isMulti) {
      const exists = selected.includes(opt.value);
      const next = exists ? selected.filter((v) => v !== opt.value) : [...selected, opt.value];
      setSelected(next);
      setAnnouncement(`${opt.label} ${exists ? "removed" : "selected"}, ${next.length} selected`);
      setQuery("");
      setPendingBackspace(false);
    } else {
      setSelected([opt.value]);
      setQuery(opt.label);
      setAnnouncement(`${opt.label} selected`);
      setOpen(false);
    }
    inputRef.current?.focus();
  };

  const handleCreate = (text: string) => {
    const built = onCreate?.(text) ?? { value: text, label: text };
    setCreatedOptions((prev) => [...prev, built]);
    toggleValue(built);
  };

  const visibleSelected = maxVisibleTags !== undefined ? selected.slice(0, maxVisibleTags) : selected;
  const hiddenCount = selected.length - visibleSelected.length;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else if (rows.length > 0) setActiveIndex((prev) => (prev + 1) % rows.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) setOpen(true);
      else if (rows.length > 0) setActiveIndex((prev) => (prev - 1 + rows.length) % rows.length);
    } else if (event.key === "Enter" && open && safeActive >= 0) {
      event.preventDefault();
      const row = rows[safeActive]!;
      if (row.kind === "create") handleCreate(row.text);
      else toggleValue(row.option);
    } else if (event.key === "Backspace" && isMulti && !query && selected.length > 0) {
      event.preventDefault();
      if (!pendingBackspace) {
        setPendingBackspace(true);
      } else {
        const last = selected[selected.length - 1]!;
        const lastOpt = allOptions.find((o) => o.value === last);
        const next = selected.slice(0, -1);
        setSelected(next);
        setPendingBackspace(false);
        setAnnouncement(`${lastOpt?.label ?? last} removed, ${next.length} selected`);
      }
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
      } else if (query) {
        event.preventDefault();
        setQuery("");
      }
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={cx("cf-field cf-combobox-rich", className)}>
      {label !== undefined && (
        <label htmlFor={`${id}-input`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </label>
      )}
      {name && selected.map((val) => <input key={val} type="hidden" name={name} value={val} />)}
      <div
        className="cf-input cf-tag-box"
        data-invalid={Boolean(error) || undefined}
        data-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) {
            inputRef.current?.focus();
            setOpen(true);
          }
        }}
      >
        {isMulti && visibleSelected.map((val, idx) => {
          const opt = allOptions.find((o) => o.value === val);
          const isHighlightedLast = pendingBackspace && idx === visibleSelected.length - 1 && hiddenCount === 0;
          return (
            <span key={val} className="cf-tag-chip" data-flash={isHighlightedLast || undefined}>
              {opt?.avatar ?? opt?.icon}
              <span>{opt?.label ?? val}</span>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${opt?.label ?? val}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected(selected.filter((v) => v !== val));
                    inputRef.current?.focus();
                  }}
                >
                  <CloseIcon />
                </button>
              )}
            </span>
          );
        })}
        {isMulti && hiddenCount > 0 && <span className="cf-tag-chip cf-tag-more">+{hiddenCount}</span>}
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          role="combobox"
          disabled={disabled}
          required={required && selected.length === 0}
          aria-expanded={open}
          aria-controls={open ? `${id}-listbox` : undefined}
          aria-activedescendant={open && safeActive >= 0 ? `${id}-opt-${safeActive}` : undefined}
          aria-autocomplete="list"
          aria-label={label === undefined ? placeholder : undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          placeholder={isMulti && selected.length > 0 ? "" : placeholder}
          value={query}
          onFocus={() => { if (!disabled) setOpen(true); }}
          onChange={(e) => {
            setQuery(e.target.value);
            setPendingBackspace(false);
            setActiveIndex(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          className="cf-input-action"
          aria-label="Show options"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
            inputRef.current?.focus();
          }}
        >
          <ChevronDownIcon />
        </button>
      </div>
      {open && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-label={typeof label === "string" ? label : "Options"}
          aria-multiselectable={isMulti || undefined}
          className="cf-popup cf-menu cf-combobox-list"
        >
          {rows.length === 0 ? (
            <div className="cf-picker-empty">{emptyText}</div>
          ) : (
            groups.map((g) => {
              const groupOpts = filtered.filter((o) => (o.group ?? "") === g);
              if (groupOpts.length === 0) return null;
              return (
                <div key={g || "__default"} role={g ? "group" : undefined} aria-label={g || undefined}>
                  {g && <div className="cf-menu-group-label cf-muted">{g}</div>}
                  {groupOpts.map((opt) => {
                    const rowIdx = rows.findIndex((r) => r.kind === "option" && r.option.value === opt.value);
                    const isPicked = selected.includes(opt.value);
                    return (
                      <div
                        key={opt.value}
                        id={`${id}-opt-${rowIdx}`}
                        role="option"
                        aria-selected={isPicked}
                        aria-disabled={opt.disabled || undefined}
                        data-highlighted={rowIdx === safeActive || undefined}
                        className="cf-menu-item"
                        onPointerMove={() => setActiveIndex(rowIdx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => toggleValue(opt)}
                      >
                        {opt.avatar ?? opt.icon}
                        <span className="cf-menu-text">
                          <span>{opt.label}</span>
                          {opt.description && <span className="cf-field-hint">{opt.description}</span>}
                        </span>
                        {isPicked && <span className="cf-menu-end"><CheckIcon /></span>}
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
          {showCreate && (
            <div
              id={`${id}-opt-${rows.length - 1}`}
              role="option"
              aria-selected={false}
              data-highlighted={safeActive === rows.length - 1 || undefined}
              className="cf-menu-item cf-combobox-create"
              onPointerMove={() => setActiveIndex(rows.length - 1)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleCreate(query.trim())}
            >
              <PlusIcon />
              <span className="cf-menu-text">{createLabel(query.trim())}</span>
            </div>
          )}
        </div>
      )}
      <span className="cf-sr-only" role="status" aria-live="polite">{announcement}</span>
      {error ? <p id={`${id}-err`} className="cf-field-error">{error}</p> : hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
    </div>
  );
}

export interface Command {
  id: string;
  label: string;
  group?: string;
  /** Other words that should find it. */
  keywords?: string;
  hint?: ReactNode;
  icon?: ReactNode;
  logo?: ReactNode;
  shortcut?: ReactNode;
  onSelect?: () => void;
}

export interface CommandGroup {
  id: string;
  label: string;
  commands: Command[];
}

export interface CommandMenuProps {
  /** Flat list of commands (Coface prop). */
  commands?: Command[];
  /** Grouped commands (affectUI 1:1 prop). */
  groups?: CommandGroup[];
  /** Called when a command runs (`"ask"` with `query` when the assistant fallback runs). */
  onRun?: (id: string, query?: string) => void;
  /** Called when Escape is pressed in an empty search field. */
  onClose?: () => void;
  trigger?: ReactElement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Also opens it with ⌘ K or Ctrl K anywhere on the page. */
  hotkey?: boolean;
  autoFocus?: boolean;
  /** Render inline as a card rather than inside a modal dialog (`true` by default when `groups` is provided without dialog props). */
  inline?: boolean;
  title?: string;
  placeholder?: string;
  className?: string;
}

function CommandList({
  commands,
  placeholder,
  autoFocus = true,
  onPick,
  onClose,
}: {
  commands: Command[];
  placeholder: string;
  autoFocus?: boolean;
  onPick: (command: Command, query: string) => void;
  onClose?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [lastRan, setLastRan] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = commands.filter((command) => {
    const text = `${command.label} ${command.group ?? ""} ${command.keywords ?? ""} ${typeof command.hint === "string" ? command.hint : ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const groups = [...new Set(found.map((command) => command.group))].map((name) => ({
    name,
    items: found.filter((command) => command.group === name),
  }));
  const order = groups.flatMap((group) => group.items);
  useEffect(() => {
    list.current?.querySelector("[data-highlighted]")?.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  const execute = (cmd: Command) => {
    setLastRan(cmd.label);
    onPick(cmd, query);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if ((event.metaKey || event.ctrlKey) && /^[1-5]$/.test(event.key)) {
      const idx = Number(event.key) - 1;
      if (order[idx]) {
        event.preventDefault();
        execute(order[idx]!);
      }
      return;
    }
    if (event.key === "Escape") {
      if (query) {
        event.preventDefault();
        event.stopPropagation();
        setQuery("");
        setActive(0);
      } else if (onClose) {
        event.preventDefault();
        onClose();
      }
      return;
    }
    if (order.length === 0) {
      if (event.key === "Enter" && query.trim()) {
        event.preventDefault();
        execute({ id: "ask", label: `Ask “${query.trim()}”` });
      }
      return;
    }
    if (event.key === "ArrowDown") setActive((active + 1) % order.length);
    else if (event.key === "ArrowUp") setActive((active - 1 + order.length) % order.length);
    else if (event.key === "Enter") execute(order[active]!);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <input
        autoFocus={autoFocus}
        className="cf-command-input"
        role="combobox"
        aria-label={placeholder}
        aria-expanded={order.length > 0}
        aria-autocomplete="list"
        aria-controls={order.length > 0 ? `${id}-list` : undefined}
        aria-activedescendant={order[active] && `${id}-${order[active].id}`}
        placeholder={placeholder}
        value={query}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
      />
      <span role="status" aria-live="polite" className={order.length === 0 ? "cf-picker-empty" : "cf-sr-only"}>
        {lastRan ? `Ran ${lastRan}` : order.length === 0 ? "No matches" : `${order.length} commands`}
      </span>
      {order.length > 0 && (
        <div ref={list} id={`${id}-list`} role="listbox" aria-label="Commands" className="cf-command-list">
          {groups.map((group, index) => (
            <div key={group.name ?? ""} role="group" aria-label={group.name ?? "Commands"}>
              {group.name && <p id={`${id}-group-${index}`} className="cf-muted" aria-hidden="true">{group.name}</p>}
              {group.items.map((command) => {
                const position = order.indexOf(command);
                return (
                  <div
                    key={command.id}
                    id={`${id}-${command.id}`}
                    role="option"
                    aria-selected={position === active}
                    data-highlighted={position === active || undefined}
                    className="cf-menu-item"
                    onPointerMove={() => setActive(position)}
                    onClick={() => execute(command)}
                  >
                    {command.logo ?? command.icon}
                    <span className="cf-menu-text">
                      <span>{command.label}</span>
                      {command.hint && <span className="cf-field-hint">{command.hint}</span>}
                    </span>
                    {command.shortcut && <span className="cf-menu-end" aria-hidden="true">{command.shortcut}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** Every action by name. */
export function CommandMenu({
  commands,
  groups,
  onRun,
  onClose,
  trigger,
  open,
  defaultOpen,
  onOpenChange,
  hotkey = false,
  autoFocus = true,
  inline,
  title = "Commands",
  placeholder = "Search commands",
  className,
}: CommandMenuProps) {
  const flatCommands: Command[] = groups
    ? groups.flatMap((g) => g.commands.map((c) => ({ ...c, group: c.group ?? g.label })))
    : (commands ?? []);

  const asDialog = inline === false || (!inline && (hotkey || trigger !== undefined || open !== undefined || defaultOpen !== undefined || groups === undefined));
  const [internal, setInternal] = useState(defaultOpen ?? false);
  const shown = open ?? internal;
  const setOpen = (next: boolean) => {
    setInternal(next);
    onOpenChange?.(next);
    if (!next) onClose?.();
  };
  const toggle = useRef(() => {});
  toggle.current = () => setOpen(!shown);
  useEffect(() => {
    if (!hotkey) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      toggle.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hotkey]);

  const handlePick = (command: Command, q: string) => {
    if (asDialog) setOpen(false);
    command.onSelect?.();
    onRun?.(command.id, command.id === "ask" ? q : undefined);
  };

  if (!asDialog) {
    return (
      <div className={cx("cf-card cf-command cf-command-inline", className)} role="region" aria-label={title}>
        <CommandList commands={flatCommands} placeholder={placeholder} autoFocus={autoFocus} onPick={handlePick} onClose={onClose} />
      </div>
    );
  }

  return (
    <BaseDialog.Root open={shown} onOpenChange={(next) => setOpen(next)}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="cf-backdrop" />
        <BaseDialog.Popup className={cx("cf-dialog cf-command", className)}>
          <BaseDialog.Title className="cf-sr-only">{title}</BaseDialog.Title>
          <CommandList commands={flatCommands} placeholder={placeholder} autoFocus={autoFocus} onPick={handlePick} onClose={() => setOpen(false)} />
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
