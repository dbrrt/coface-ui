"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { addDays, addMonths, formatDate, monthWeeks, today, type IsoDate } from "../lib/dates.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Checkbox, type FieldShellProps } from "./fields.js";
import { Popover } from "./overlays.js";

export interface DatePickerProps extends Omit<FieldShellProps, "optional" | "required"> {
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onChange?: (date: IsoDate | null) => void;
  min?: IsoDate;
  max?: IsoDate;
  weekStartsOn?: number;
  placeholder?: string;
}

/** Single-date calendar picker with keyboard grid navigation. */
export function DatePicker({
  label, hideLabel, hint, error, disabled, className,
  value, defaultValue = null, onChange, min, max, weekStartsOn = 1, placeholder = "Choose date",
}: DatePickerProps) {
  const [picked, setPicked] = useControlled(value, defaultValue, onChange);
  const [open, setOpen] = useState(false);
  const clamp = (date: IsoDate) => (min && date < min ? min : max && date > max ? max : date);
  const [cursor, setCursor] = useState<IsoDate>(() => clamp(picked ?? today()));
  const grid = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  const id = useId();

  useEffect(() => {
    if (moved.current) grid.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus();
    moved.current = false;
  }, [cursor]);

  const weeks = monthWeeks(cursor, weekStartsOn);
  const month = formatDate(cursor, { month: "long", year: "numeric" });
  const steps: Record<string, (date: IsoDate) => IsoDate> = {
    ArrowLeft: (d) => addDays(d, -1), ArrowRight: (d) => addDays(d, 1),
    ArrowUp: (d) => addDays(d, -7), ArrowDown: (d) => addDays(d, 7),
    PageUp: (d) => addMonths(d, -1), PageDown: (d) => addMonths(d, 1),
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const next = clamp(step(cursor));
    moved.current = next !== cursor;
    setCursor(next);
  };

  const selectDate = (date: IsoDate | null) => {
    if (date) setCursor(date);
    setPicked(date);
    setOpen(false);
  };

  return (
    <div className={cx("cf-field", className)}>
      <span id={`${id}-label`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>{label}</span>
      <Popover
        open={open}
        onOpenChange={(next) => { if (!disabled) setOpen(next); }}
        aria-label={typeof label === "string" ? label : "Choose date"}
        className="cf-range"
        trigger={
          <button
            type="button"
            disabled={disabled}
            className="cf-input cf-select"
            aria-labelledby={`${id}-label ${id}-val`}
            aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
            aria-invalid={Boolean(error) || undefined}
          >
            <span id={`${id}-val`} className="cf-select-value" data-placeholder={!picked || undefined}>
              {picked ? formatDate(picked) : placeholder}
            </span>
            <ChevronDownIcon className="cf-select-icon" />
          </button>
        }
      >
        <div className="cf-month-head">
          <IconButton size="sm" tooltip={false} label="Previous month" icon={<ChevronLeftIcon />} disabled={Boolean(min && cursor.slice(0, 7) <= min.slice(0, 7))} onClick={() => setCursor(clamp(addMonths(cursor, -1)))} />
          <span aria-live="polite">{month}</span>
          <IconButton size="sm" tooltip={false} label="Next month" icon={<ChevronRightIcon />} disabled={Boolean(max && cursor.slice(0, 7) >= max.slice(0, 7))} onClick={() => setCursor(clamp(addMonths(cursor, 1)))} />
        </div>
        <table ref={grid} role="grid" aria-label={month} className="cf-month" onKeyDown={onKeyDown}>
          <thead>
            <tr>{weeks[0]!.map((d) => <th key={d} scope="col" aria-label={formatDate(d, { weekday: "long" })}>{formatDate(d, { weekday: "narrow" })}</th>)}</tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((d) => (
                  <td key={d} role="gridcell" aria-selected={picked === d} data-edge={picked === d || undefined}>
                    <button
                      type="button"
                      data-date={d}
                      data-outside={d.slice(0, 7) !== cursor.slice(0, 7) || undefined}
                      tabIndex={d === cursor ? 0 : -1}
                      aria-label={formatDate(d, { dateStyle: "full" })}
                      disabled={d !== clamp(d)}
                      onClick={() => selectDate(d)}
                    >
                      {Number(d.slice(8))}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {picked && <Button size="sm" variant="ghost" onClick={() => selectDate(null)}>Clear</Button>}
      </Popover>
      {error ? <p id={`${id}-err`} className="cf-field-error">{error}</p> : hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
    </div>
  );
}

/** Parses common typed times ("930", "14:15", "2:30 pm") to "HH:MM". */
export function parseTimeText(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  const ampm = clean.endsWith("am") ? "am" : clean.endsWith("pm") ? "pm" : null;
  const body = ampm ? clean.slice(0, -2).trim() : clean;
  let hours = 0;
  let mins = 0;
  if (/^\d{1,2}:\d{2}$/.test(body)) {
    const [h, m] = body.split(":").map(Number);
    hours = h!; mins = m!;
  } else if (/^\d{3,4}$/.test(body)) {
    const pad = body.padStart(4, "0");
    hours = Number(pad.slice(0, 2));
    mins = Number(pad.slice(2, 4));
  } else if (/^\d{1,2}$/.test(body)) {
    hours = Number(body);
  } else {
    return null;
  }
  if (ampm === "pm" && hours < 12) hours += 12;
  if (ampm === "am" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export interface TimePickerProps extends Omit<FieldShellProps, "optional" | "required"> {
  /** 24-hour "HH:MM" string. */
  value?: string;
  defaultValue?: string;
  onChange?: (time: string) => void;
  stepMinutes?: number;
  placeholder?: string;
}

/** Time input with tolerant parsing and a quick-pick time menu. */
export function TimePicker({
  label, hideLabel, hint, error, disabled, className,
  value, defaultValue = "09:00", onChange, stepMinutes = 30, placeholder = "09:00",
}: TimePickerProps) {
  const [time, setTime] = useControlled(value, defaultValue, onChange);
  const [draft, setDraft] = useState(time);
  const [open, setOpen] = useState(false);
  const id = useId();

  useEffect(() => { setDraft(time); }, [time]);

  const slots: string[] = [];
  for (let m = 0; m < 24 * 60; m += Math.max(5, stepMinutes)) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }

  const commit = (raw: string) => {
    const parsed = parseTimeText(raw);
    if (parsed) {
      setTime(parsed);
      setDraft(parsed);
    } else {
      setDraft(time);
    }
  };

  return (
    <div className={cx("cf-field", className)}>
      <label htmlFor={`${id}-in`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>{label}</label>
      <div className="cf-time-row">
        <div className="cf-input">
          <input
            id={`${id}-in`}
            type="text"
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => commit(draft)}
            onKeyDown={(event) => { if (event.key === "Enter") commit(draft); }}
          />
        </div>
        <Popover
          open={open}
          onOpenChange={(next) => { if (!disabled) setOpen(next); }}
          aria-label={typeof label === "string" ? `${label} times` : "Choose time"}
          className="cf-menu cf-time-menu"
          trigger={<Button size="sm" variant="secondary" disabled={disabled} aria-label={typeof label === "string" ? `Choose ${label} from list` : "Choose time from list"}><ChevronDownIcon /></Button>}
        >
          <div role="listbox" aria-label={typeof label === "string" ? label : "Times"}>
            {slots.map((slot) => (
              <button
                key={slot}
                type="button"
                role="option"
                aria-selected={slot === time}
                className="cf-menu-item cf-time-opt"
                data-selected={slot === time || undefined}
                onClick={() => { setTime(slot); setDraft(slot); setOpen(false); }}
              >
                <span className="cf-menu-text">{slot}</span>
                {slot === time && <CheckIcon className="cf-menu-end" />}
              </button>
            ))}
          </div>
        </Popover>
      </div>
      {error ? <p id={`${id}-err`} className="cf-field-error">{error}</p> : hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
    </div>
  );
}

export interface ColorPickerProps extends Omit<FieldShellProps, "optional" | "required"> {
  value?: string;
  defaultValue?: string;
  onChange?: (hex: string) => void;
  presets?: string[];
}

const defaultColorPresets = ["#0b63c4", "#17713f", "#9a5000", "#bf300a", "#5b3fd1", "#1c1c1e", "#636366"];

/** Hex colour input with preset swatches and hue/lightness sliders. */
export function ColorPicker({
  label, hideLabel, hint, error, disabled, className,
  value, defaultValue = "#0b63c4", onChange, presets = defaultColorPresets,
}: ColorPickerProps) {
  const [color, setColor] = useControlled(value, defaultValue, onChange);
  const [hue, setHue] = useState(212);
  const [light, setLight] = useState(41);
  const id = useId();

  const applyHsl = (nextHue: number, nextLight: number) => {
    setHue(nextHue);
    setLight(nextLight);
    const l = nextLight / 100;
    const a = 0.72 * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + nextHue / 30) % 12;
      const col = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * col).toString(16).padStart(2, "0");
    };
    setColor(`#${f(0)}${f(8)}${f(4)}`);
  };

  return (
    <div className={cx("cf-field", className)}>
      <span id={`${id}-label`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>{label}</span>
      <Popover
        aria-label={typeof label === "string" ? label : "Choose colour"}
        className="cf-color-pop"
        trigger={
          <button
            type="button"
            disabled={disabled}
            className="cf-input cf-select"
            aria-labelledby={`${id}-label ${id}-val`}
          >
            <span className="cf-color-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
            <span id={`${id}-val`} className="cf-select-value cf-mono">{color}</span>
            <ChevronDownIcon className="cf-select-icon" />
          </button>
        }
      >
        <div className="cf-color-panel">
          <label className="cf-color-slider">
            <span className="cf-muted">Hue</span>
            <input type="range" min={0} max={359} value={hue} aria-label="Hue" className="cf-hue" onChange={(event) => applyHsl(Number(event.target.value), light)} />
          </label>
          <label className="cf-color-slider">
            <span className="cf-muted">Lightness</span>
            <input type="range" min={15} max={85} value={light} aria-label="Lightness" onChange={(event) => applyHsl(hue, Number(event.target.value))} />
          </label>
          <div className="cf-input">
            <input
              type="text"
              aria-label="Hex colour"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </div>
          <div className="cf-color-presets" role="group" aria-label="Preset colours">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                className="cf-color-dot"
                style={{ backgroundColor: preset }}
                aria-label={preset}
                aria-pressed={color.toLowerCase() === preset.toLowerCase()}
                onClick={() => setColor(preset)}
              />
            ))}
          </div>
        </div>
      </Popover>
      {error ? <p className="cf-field-error">{error}</p> : hint && <p className="cf-field-hint">{hint}</p>}
    </div>
  );
}

export interface FilterGroup {
  id: string;
  label: string;
  options: { value: string; label: string; count?: number }[];
}

export interface FilterMenuProps {
  groups: FilterGroup[];
  value?: Record<string, string[]>;
  defaultValue?: Record<string, string[]>;
  onChange?: (next: Record<string, string[]>) => void;
  label?: string;
  className?: string;
}

/** Grouped filter popover reflected as removable active chips. */
export function FilterMenu({
  groups, value, defaultValue = {}, onChange, label = "Filter", className,
}: FilterMenuProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);

  const toggle = (groupId: string, optionValue: string, checked: boolean) => {
    const current = selected[groupId] ?? [];
    const nextGroup = checked ? [...current, optionValue] : current.filter((v) => v !== optionValue);
    const next = { ...selected, [groupId]: nextGroup };
    if (nextGroup.length === 0) delete next[groupId];
    setSelected(next);
  };

  const activeChips = groups.flatMap((group) =>
    (selected[group.id] ?? []).map((val) => ({
      groupId: group.id,
      groupLabel: group.label,
      value: val,
      label: group.options.find((o) => o.value === val)?.label ?? val,
    })),
  );

  return (
    <div className={cx("cf-filter-bar", className)}>
      <Popover
        aria-label={label}
        className="cf-filter-pop"
        trigger={<Button size="sm" variant="secondary">{label}{activeChips.length > 0 ? ` (${activeChips.length})` : ""}<ChevronDownIcon /></Button>}
      >
        <div className="cf-filter-groups">
          {groups.map((group) => (
            <fieldset key={group.id} className="cf-filter-group">
              <legend className="cf-muted">{group.label}</legend>
              {group.options.map((opt) => (
                <div key={opt.value} className="cf-filter-row">
                  <Checkbox
                    label={opt.label}
                    checked={(selected[group.id] ?? []).includes(opt.value)}
                    onChange={(checked) => toggle(group.id, opt.value, checked)}
                  />
                  {opt.count !== undefined && <span className="cf-time">{opt.count}</span>}
                </div>
              ))}
            </fieldset>
          ))}
        </div>
      </Popover>
      {activeChips.map((chip) => (
        <span key={`${chip.groupId}:${chip.value}`} className="cf-tag-chip">
          <span className="cf-muted">{chip.groupLabel}:</span>
          <span>{chip.label}</span>
          <button
            type="button"
            aria-label={`Remove ${chip.groupLabel}: ${chip.label}`}
            onClick={() => toggle(chip.groupId, chip.value, false)}
          >
            <CloseIcon />
          </button>
        </span>
      ))}
      {activeChips.length > 0 && (
        <Button size="sm" variant="ghost" onClick={() => setSelected({})}>Clear</Button>
      )}
    </div>
  );
}

export interface ResizableSplitProps {
  first: ReactNode;
  second: ReactNode;
  orientation?: "horizontal" | "vertical";
  /** Percentage from 15 to 85. */
  defaultRatio?: number;
  minRatio?: number;
  maxRatio?: number;
  onRatioChange?: (ratio: number) => void;
  "aria-label"?: string;
  className?: string;
}

/** Two panes with a draggable and keyboard-movable divider. */
export function ResizableSplit({
  first, second, orientation = "horizontal", defaultRatio = 50, minRatio = 20, maxRatio = 80,
  onRatioChange, "aria-label": ariaLabel = "Resize panes", className,
}: ResizableSplitProps) {
  const [ratio, setRatio] = useState(defaultRatio);
  const boxRef = useRef<HTMLDivElement>(null);

  const clamp = (next: number) => Math.round(Math.max(minRatio, Math.min(maxRatio, next)));
  const update = (next: number) => {
    const clamped = clamp(next);
    setRatio(clamped);
    onRatioChange?.(clamped);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!(event.buttons & 1) || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const pos = orientation === "horizontal"
      ? ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100
      : ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    update(pos);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    if ((orientation === "horizontal" && event.key === "ArrowLeft") || (orientation === "vertical" && event.key === "ArrowUp")) {
      event.preventDefault();
      update(ratio - step);
    } else if ((orientation === "horizontal" && event.key === "ArrowRight") || (orientation === "vertical" && event.key === "ArrowDown")) {
      event.preventDefault();
      update(ratio + step);
    } else if (event.key === "Home") {
      event.preventDefault();
      update(minRatio);
    } else if (event.key === "End") {
      event.preventDefault();
      update(maxRatio);
    }
  };

  return (
    <div
      ref={boxRef}
      className={cx("cf-split", className)}
      data-orientation={orientation}
      style={{ gridTemplateColumns: orientation === "horizontal" ? `${ratio}fr auto ${100 - ratio}fr` : undefined, gridTemplateRows: orientation === "vertical" ? `${ratio}fr auto ${100 - ratio}fr` : undefined }}
    >
      <div className="cf-split-pane">{first}</div>
      <div
        role="separator"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-orientation={orientation}
        aria-valuenow={ratio}
        aria-valuemin={minRatio}
        aria-valuemax={maxRatio}
        className="cf-split-handle"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
      />
      <div className="cf-split-pane">{second}</div>
    </div>
  );
}
