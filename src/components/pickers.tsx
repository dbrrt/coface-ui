"use client";
import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Field } from "@base-ui/react/field";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, ChevronDownIcon } from "../lib/icons.js";
import type { FieldShellProps, SelectOption } from "./fields.js";

export interface ComboboxProps extends FieldShellProps {
  options: SelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  emptyText?: string;
  name?: string;
}

/** A select to type in, for lists too long to scan. */
export function Combobox({
  label, hideLabel, hint, error, optional, required, disabled, className,
  options, value, defaultValue, onChange, placeholder = "Search…", emptyText = "No matches", name,
}: ComboboxProps) {
  const find = (id: string | null | undefined) => (id === undefined ? undefined : (options.find((option) => option.value === id) ?? null));
  return (
    <Field.Root className={cx("cf-field", className)} invalid={Boolean(error)} disabled={disabled}>
      <BaseCombobox.Root
        items={options} value={find(value)} defaultValue={find(defaultValue)} name={name} required={required} disabled={disabled}
        isItemEqualToValue={(item: SelectOption, other: SelectOption) => item.value === other.value}
        onValueChange={(next: SelectOption | null) => onChange?.(next?.value ?? null)}
      >
        <Field.Label className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </Field.Label>
        <BaseCombobox.InputGroup className="cf-input">
          <BaseCombobox.Input placeholder={placeholder} />
          <BaseCombobox.Trigger className="cf-input-action" aria-label="Show options"><ChevronDownIcon /></BaseCombobox.Trigger>
        </BaseCombobox.InputGroup>
        <BaseCombobox.Portal>
          <BaseCombobox.Positioner className="cf-positioner" sideOffset={4}>
            <BaseCombobox.Popup className="cf-popup cf-menu">
              <BaseCombobox.Empty className="cf-picker-empty">{emptyText}</BaseCombobox.Empty>
              <BaseCombobox.List>
                {(option: SelectOption) => (
                  <BaseCombobox.Item key={option.value} value={option} disabled={option.disabled} className="cf-menu-item">
                    {option.icon}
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

export interface Command {
  id: string;
  label: string;
  group?: string;
  /** Other words that should find it. */
  keywords?: string;
  icon?: ReactNode;
  shortcut?: ReactNode;
  onSelect: () => void;
}

export interface CommandMenuProps {
  commands: Command[];
  trigger?: ReactElement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Also opens it with ⌘ K or Ctrl K anywhere on the page. */
  hotkey?: boolean;
  title?: string;
  placeholder?: string;
}

function CommandList({ commands, placeholder, onPick }: { commands: Command[]; placeholder: string; onPick: (command: Command) => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = commands.filter((command) => {
    const text = `${command.label} ${command.group ?? ""} ${command.keywords ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const groups = [...new Set(found.map((command) => command.group))].map((name) => ({ name, items: found.filter((command) => command.group === name) }));
  const order = groups.flatMap((group) => group.items);
  useEffect(() => {
    list.current?.querySelector("[data-highlighted]")?.scrollIntoView({ block: "nearest" });
  }, [active, query]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (order.length === 0 || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") setActive((active + 1) % order.length);
    else if (event.key === "ArrowUp") setActive((active - 1 + order.length) % order.length);
    else if (event.key === "Enter") onPick(order[active]!);
    else return;
    event.preventDefault();
  };
  return (
    <>
      <input
        autoFocus className="cf-command-input" role="combobox" aria-label={placeholder} aria-expanded={order.length > 0} aria-autocomplete="list"
        aria-controls={order.length > 0 ? `${id}-list` : undefined} aria-activedescendant={order[active] && `${id}-${order[active].id}`}
        placeholder={placeholder} value={query} onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
      />
      <span role="status" className={order.length === 0 ? "cf-picker-empty" : "cf-sr-only"}>{order.length === 0 ? "No matches" : `${order.length} commands`}</span>
      {order.length > 0 && (
        <div ref={list} id={`${id}-list`} role="listbox" aria-label="Commands" className="cf-command-list">
          {groups.map((group, index) => (
            <div key={group.name ?? ""} role="group" aria-label={group.name ?? "Commands"}>
              {group.name && <p id={`${id}-group-${index}`} className="cf-muted" aria-hidden="true">{group.name}</p>}
              {group.items.map((command) => {
                const position = order.indexOf(command);
                return (
                  <div
                    key={command.id} id={`${id}-${command.id}`} role="option" aria-selected={position === active} data-highlighted={position === active || undefined}
                    className="cf-menu-item" onPointerMove={() => setActive(position)} onClick={() => onPick(command)}
                  >
                    {command.icon}
                    <span className="cf-menu-text">{command.label}</span>
                    {command.shortcut && <span className="cf-menu-end">{command.shortcut}</span>}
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
  commands, trigger, open, defaultOpen = false, onOpenChange, hotkey = false, title = "Commands", placeholder = "Search commands",
}: CommandMenuProps) {
  const [internal, setInternal] = useState(defaultOpen);
  const shown = open ?? internal;
  const setOpen = (next: boolean) => {
    setInternal(next);
    onOpenChange?.(next);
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
  return (
    <BaseDialog.Root open={shown} onOpenChange={(next) => setOpen(next)}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="cf-backdrop" />
        <BaseDialog.Popup className="cf-dialog cf-command">
          <BaseDialog.Title className="cf-sr-only">{title}</BaseDialog.Title>
          <CommandList
            commands={commands} placeholder={placeholder}
            onPick={(command) => {
              setOpen(false);
              command.onSelect();
            }}
          />
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
