"use client";
import {
  Children, isValidElement, useEffect, useId, useRef, useState,
  type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode, type Ref,
} from "react";
import { cx } from "../lib/cx.js";
import { addDays, addMonths, formatDate, monthWeeks, today as getTodayIso, type IsoDate } from "../lib/dates.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Checkbox, type FieldShellProps, type FieldSize } from "./fields.js";
import { Popover } from "./overlays.js";

function toIsoDate(input: Date | IsoDate): IsoDate {
  if (typeof input === "string") return input;
  const y = input.getFullYear();
  const m = String(input.getMonth() + 1).padStart(2, "0");
  const d = String(input.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isoToDate(iso: IsoDate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export interface DatePickerProps extends FieldShellProps {
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onChange?: (date: IsoDate | null) => void;
  min?: IsoDate;
  max?: IsoDate;
  /** Rules out individual days (e.g. weekends or holidays); they stay visible with `aria-disabled`. */
  isDateDisabled?: (date: Date) => boolean;
  /** BCP 47 locale for month names, weekdays, and formatted value. */
  locale?: string;
  weekStartsOn?: number;
  placeholder?: string;
  size?: FieldSize;
  name?: string;
  /** Reference today date (`Date` or `"YYYY-MM-DD"`). */
  today?: Date | IsoDate;
  /** Open the calendar on mount. */
  defaultOpen?: boolean;
  "aria-label"?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Single-date calendar picker with keyboard grid navigation. */
export function DatePicker({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = null, onChange, min, max, isDateDisabled, locale,
  weekStartsOn = 1, placeholder = "Choose date", size = "md", name,
  today: todayProp, defaultOpen = false, "aria-label": ariaLabel, ref,
}: DatePickerProps) {
  const todayIso = todayProp ? toIsoDate(todayProp) : getTodayIso();
  const [picked, setPicked] = useControlled(value, defaultValue, onChange);
  const [open, setOpen] = useState(defaultOpen);
  const clamp = (date: IsoDate) => (min && date < min ? min : max && date > max ? max : date);
  const [cursor, setCursor] = useState<IsoDate>(() => clamp(picked ?? todayIso));
  const grid = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  const id = useId();

  useEffect(() => {
    if (moved.current) grid.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus();
    moved.current = false;
  }, [cursor]);

  const fmt = (iso: IsoDate, opts?: Intl.DateTimeFormatOptions) =>
    locale ? new Intl.DateTimeFormat(locale, opts ?? { dateStyle: "medium" }).format(isoToDate(iso)) : formatDate(iso, opts);

  const weeks = monthWeeks(cursor, weekStartsOn);
  const month = fmt(cursor, { month: "long", year: "numeric" });

  const isBlocked = (d: IsoDate) => d !== clamp(d) || Boolean(isDateDisabled?.(isoToDate(d)));

  const onKeyDown = (event: KeyboardEvent) => {
    let next: IsoDate | null = null;
    if (event.key === "ArrowLeft") next = addDays(cursor, -1);
    else if (event.key === "ArrowRight") next = addDays(cursor, 1);
    else if (event.key === "ArrowUp") next = addDays(cursor, -7);
    else if (event.key === "ArrowDown") next = addDays(cursor, 7);
    else if (event.key === "PageUp") next = addMonths(cursor, event.shiftKey ? -12 : -1);
    else if (event.key === "PageDown") next = addMonths(cursor, event.shiftKey ? 12 : 1);
    else if (event.key === "Home") {
      const week = weeks.find((w) => w.includes(cursor));
      if (week) next = week[0]!;
    } else if (event.key === "End") {
      const week = weeks.find((w) => w.includes(cursor));
      if (week) next = week[6]!;
    }
    if (!next) return;
    event.preventDefault();
    const clamped = clamp(next);
    moved.current = clamped !== cursor;
    setCursor(clamped);
  };

  const selectDate = (date: IsoDate | null) => {
    if (date && isBlocked(date)) return;
    if (date) setCursor(date);
    setPicked(date);
    setOpen(false);
  };

  return (
    <div className={cx("cf-field", className)}>
      {label !== undefined && (
        <span id={`${id}-label`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </span>
      )}
      {name && <input type="hidden" name={name} value={picked ?? ""} />}
      <Popover
        open={open}
        onOpenChange={(next) => { if (!disabled) setOpen(next); }}
        aria-label={typeof label === "string" ? label : (ariaLabel ?? "Choose date")}
        className="cf-range"
        trigger={
          <button
            ref={ref}
            type="button"
            disabled={disabled}
            data-size={size}
            className="cf-input cf-select"
            aria-label={label === undefined ? (ariaLabel ?? placeholder) : undefined}
            aria-labelledby={label !== undefined ? `${id}-label ${id}-val` : undefined}
            aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
            aria-invalid={Boolean(error) || undefined}
            aria-required={required || undefined}
          >
            <span id={`${id}-val`} className="cf-select-value" data-placeholder={!picked || undefined}>
              {picked ? fmt(picked) : placeholder}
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
            <tr>{weeks[0]!.map((d) => <th key={d} scope="col" aria-label={fmt(d, { weekday: "long" })}>{fmt(d, { weekday: "narrow" })}</th>)}</tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((d) => {
                  const blocked = isBlocked(d);
                  return (
                    <td key={d} role="gridcell" aria-selected={picked === d} data-edge={picked === d || undefined}>
                      <button
                        type="button"
                        data-date={d}
                        data-today={d === todayIso || undefined}
                        data-outside={d.slice(0, 7) !== cursor.slice(0, 7) || undefined}
                        tabIndex={d === cursor ? 0 : -1}
                        aria-current={d === todayIso ? "date" : undefined}
                        aria-disabled={blocked || undefined}
                        aria-label={fmt(d, { dateStyle: "full" })}
                        disabled={d !== clamp(d)}
                        onClick={() => selectDate(d)}
                      >
                        {Number(d.slice(8))}
                      </button>
                    </td>
                  );
                })}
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

/** Parses common typed times ("930", "14:15", "21.30", "2:30 pm") to "HH:MM". */
export function parseTimeText(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  const ampm = clean.endsWith("am") ? "am" : clean.endsWith("pm") ? "pm" : null;
  const body = ampm ? clean.slice(0, -2).trim() : clean;
  let hours = 0;
  let mins = 0;
  if (/^\d{1,2}[:.]\d{2}$/.test(body)) {
    const [h, m] = body.split(/[:.]/).map(Number);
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

function formatTimeDisplay(hhmm: string, hourCycle?: 12 | 24, locale?: string): string {
  if (!hourCycle && !locale) return hhmm;
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(2026, 0, 1, h ?? 0, m ?? 0);
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: hourCycle ? hourCycle === 12 : undefined,
  }).format(d);
}

export interface TimePickerProps extends FieldShellProps {
  /** 24-hour "HH:MM" string. */
  value?: string;
  defaultValue?: string;
  onChange?: (time: string) => void;
  /** Minutes between times in the dropdown list (`15` by default in affectUI; `stepMinutes` supported as alias). */
  step?: number;
  /** Alias for `step`. */
  stepMinutes?: number;
  /** Earliest allowed time `"HH:mm"`. */
  min?: string;
  /** Latest allowed time `"HH:mm"`. */
  max?: string;
  /** 12- or 24-hour display format. */
  hourCycle?: 12 | 24;
  /** BCP 47 locale for time display. */
  locale?: string;
  size?: FieldSize;
  name?: string;
  placeholder?: string;
  "aria-label"?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Time input with tolerant parsing and a quick-pick time menu. */
export function TimePicker({
  label, hideLabel, hint, error, optional, required, disabled, className,
  value, defaultValue = "09:00", onChange, step, stepMinutes, min, max,
  hourCycle, locale, size = "md", name, placeholder = "09:00", "aria-label": ariaLabel, ref,
}: TimePickerProps) {
  const interval = Math.max(1, step ?? stepMinutes ?? 15);
  const [time, setTime] = useControlled(value, defaultValue, onChange);
  const [draft, setDraft] = useState(() => formatTimeDisplay(time, hourCycle, locale));
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const id = useId();

  useEffect(() => {
    setDraft(formatTimeDisplay(time, hourCycle, locale));
  }, [time, hourCycle, locale]);

  const toMins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  const minM = min ? toMins(min) : 0;
  const maxM = max && toMins(max) >= minM ? toMins(max) : 24 * 60 - 1;

  const slots: string[] = [];
  for (let m = minM; m <= maxM; m += interval) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }

  const inBounds = (parsed: string) => {
    const m = toMins(parsed);
    return m >= minM && m <= maxM;
  };

  const commit = (raw: string) => {
    const parsed = parseTimeText(raw);
    if (parsed && inBounds(parsed)) {
      setTime(parsed);
      setDraft(formatTimeDisplay(parsed, hourCycle, locale));
    } else {
      setDraft(formatTimeDisplay(time, hourCycle, locale));
    }
  };

  return (
    <div className={cx("cf-field", className)}>
      {label !== undefined && (
        <label htmlFor={`${id}-in`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>
          {label}
          {required && <span className="cf-field-required" aria-hidden="true"> *</span>}
          {optional && <span className="cf-field-optional"> Optional</span>}
        </label>
      )}
      {name && <input type="hidden" name={name} value={time} />}
      <div className="cf-time-row">
        <div className="cf-input" data-size={size}>
          <input
            ref={ref}
            id={`${id}-in`}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? `${id}-listbox` : undefined}
            aria-activedescendant={open && slots[activeIdx] ? `${id}-slot-${activeIdx}` : undefined}
            aria-label={label === undefined ? (ariaLabel ?? placeholder) : undefined}
            aria-required={required || undefined}
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
            value={draft}
            onChange={(event) => {
              const val = event.target.value;
              setDraft(val);
              const parsed = parseTimeText(val);
              if (parsed) {
                const idx = slots.findIndex((s) => s >= parsed);
                if (idx >= 0) setActiveIdx(idx);
              }
            }}
            onBlur={() => commit(draft)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                if (!open) {
                  const idx = Math.max(0, slots.indexOf(time));
                  setActiveIdx(idx);
                  setOpen(true);
                } else if (slots.length > 0) {
                  setActiveIdx((i) => Math.min(slots.length - 1, i + 1));
                }
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (!open) {
                  const idx = Math.max(0, slots.indexOf(time));
                  setActiveIdx(idx);
                  setOpen(true);
                } else if (slots.length > 0) {
                  setActiveIdx((i) => Math.max(0, i - 1));
                }
              } else if (event.key === "PageDown" && open) {
                event.preventDefault();
                const stepCount = Math.max(1, Math.round(60 / interval));
                setActiveIdx((i) => Math.min(slots.length - 1, i + stepCount));
              } else if (event.key === "PageUp" && open) {
                event.preventDefault();
                const stepCount = Math.max(1, Math.round(60 / interval));
                setActiveIdx((i) => Math.max(0, i - stepCount));
              } else if (event.key === "Enter") {
                if (open && slots[activeIdx]) {
                  event.preventDefault();
                  const chosen = slots[activeIdx]!;
                  setTime(chosen);
                  setDraft(formatTimeDisplay(chosen, hourCycle, locale));
                  setOpen(false);
                } else {
                  commit(draft);
                }
              } else if (event.key === "Escape") {
                if (open) {
                  event.preventDefault();
                  setOpen(false);
                } else {
                  setDraft(formatTimeDisplay(time, hourCycle, locale));
                }
              }
            }}
          />
        </div>
        <Popover
          open={open}
          onOpenChange={(next) => { if (!disabled) setOpen(next); }}
          aria-label={typeof label === "string" ? `${label} times` : "Choose time"}
          className="cf-menu cf-time-menu"
          trigger={<Button size="sm" variant="secondary" disabled={disabled} aria-label={typeof label === "string" ? `Choose ${label} from list` : "Choose time from list"}><ChevronDownIcon /></Button>}
        >
          <div id={`${id}-listbox`} role="listbox" aria-label={typeof label === "string" ? label : "Times"}>
            {slots.map((slot, idx) => (
              <button
                key={slot}
                id={`${id}-slot-${idx}`}
                type="button"
                role="option"
                aria-selected={slot === time}
                className="cf-menu-item cf-time-opt"
                data-selected={slot === time || undefined}
                data-highlighted={idx === activeIdx || undefined}
                onClick={() => {
                  setTime(slot);
                  setDraft(formatTimeDisplay(slot, hourCycle, locale));
                  setOpen(false);
                }}
              >
                <span className="cf-menu-text">{formatTimeDisplay(slot, hourCycle, locale)}</span>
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

export type ColorPreset = string | { label: string; value: string };

export interface ColorPickerProps extends Omit<FieldShellProps, "optional" | "required"> {
  value?: string;
  defaultValue?: string;
  /** affectUI 1:1 callback. */
  onValueChange?: (hex: string) => void;
  /** Alias for `onValueChange`. */
  onChange?: (hex: string) => void;
  /** Shows an opacity slider and percentage. */
  alpha?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Show the hex value next to the swatch (`true` by default). */
  showValue?: boolean;
  size?: "sm" | "md";
  side?: "bottom" | "top";
  align?: "start" | "end";
  name?: string;
  presets?: ColorPreset[];
}

const defaultColorPresets: ColorPreset[] = [
  { label: "Blue", value: "#0b63c4" },
  { label: "Green", value: "#17713f" },
  { label: "Amber", value: "#9a5000" },
  { label: "Red", value: "#bf300a" },
  { label: "Purple", value: "#5b3fd1" },
  { label: "Charcoal", value: "#1c1c1e" },
  { label: "Slate", value: "#636366" },
];

function parseColorInput(raw: string): string | null {
  const s = raw.trim();
  if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
  }
  const rgb = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (rgb) {
    const [r, g, b] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    if (r <= 255 && g <= 255 && b <= 255) {
      const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
      if (rgb[4] !== undefined) {
        const a = Math.round(Math.max(0, Math.min(1, Number(rgb[4]))) * 255).toString(16).padStart(2, "0");
        return `${hex}${a}`;
      }
      return hex;
    }
  }
  return null;
}

/** Hex colour input with preset swatches and hue/lightness/opacity sliders. */
export function ColorPicker({
  label = "Color", hideLabel, hint, error, disabled, className,
  value, defaultValue = "#0b63c4", onValueChange, onChange,
  alpha = false, open, defaultOpen = false, onOpenChange,
  showValue = true, size = "md", side = "bottom", align = "start", name,
  presets = defaultColorPresets,
}: ColorPickerProps) {
  const [color, setColor] = useControlled(value, defaultValue, (next) => {
    onChange?.(next);
    onValueChange?.(next);
  });
  const [hue, setHue] = useState(212);
  const [light, setLight] = useState(41);
  const [opacity, setOpacity] = useState(100);
  const [hexDraft, setHexDraft] = useState(color);
  const [hexInvalid, setHexInvalid] = useState(false);
  const id = useId();

  useEffect(() => {
    setHexDraft(color);
    setHexInvalid(false);
  }, [color]);

  const applyHsl = (nextHue: number, nextLight: number, nextAlpha = opacity) => {
    setHue(nextHue);
    setLight(nextLight);
    setOpacity(nextAlpha);
    const l = nextLight / 100;
    const a = 0.72 * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + nextHue / 30) % 12;
      const col = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * col).toString(16).padStart(2, "0");
    };
    const baseHex = `#${f(0)}${f(8)}${f(4)}`;
    const alphaSuffix = alpha && nextAlpha < 100 ? Math.round((nextAlpha / 100) * 255).toString(16).padStart(2, "0") : "";
    setColor(`${baseHex}${alphaSuffix}`);
  };

  const labelText = typeof label === "string" ? label : "Color";

  return (
    <div className={cx("cf-field", className)}>
      {label !== undefined && (
        <span id={`${id}-label`} className={cx("cf-field-label", hideLabel && "cf-sr-only")}>{label}</span>
      )}
      {name && <input type="hidden" name={name} value={color} />}
      <Popover
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        side={side}
        align={align}
        aria-label={labelText}
        className="cf-color-pop"
        trigger={
          <button
            type="button"
            disabled={disabled}
            data-size={size}
            className={cx("cf-input cf-select", !showValue && "cf-color-swatch-only")}
            aria-label={`${labelText}: ${color}`}
          >
            <span className="cf-color-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
            {showValue && <span id={`${id}-val`} className="cf-select-value cf-mono">{color}</span>}
            {showValue && <ChevronDownIcon className="cf-select-icon" />}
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
          {alpha && (
            <label className="cf-color-slider">
              <span className="cf-muted">Opacity ({opacity}%)</span>
              <input type="range" min={0} max={100} value={opacity} aria-label="Opacity" onChange={(event) => applyHsl(hue, light, Number(event.target.value))} />
            </label>
          )}
          <div className="cf-input" data-invalid={hexInvalid || undefined}>
            <input
              type="text"
              aria-label="Hex colour"
              aria-invalid={hexInvalid || undefined}
              value={hexDraft}
              onChange={(event) => {
                const raw = event.target.value;
                setHexDraft(raw);
                const parsed = parseColorInput(raw);
                if (parsed && (raw.trim().length >= 7 || raw.trim().startsWith("rgb"))) {
                  setHexInvalid(false);
                  setColor(alpha ? parsed : parsed.slice(0, 7));
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  const parsed = parseColorInput(hexDraft);
                  if (parsed) {
                    setHexInvalid(false);
                    setColor(alpha ? parsed : parsed.slice(0, 7));
                  } else {
                    setHexInvalid(true);
                  }
                }
              }}
              onBlur={() => {
                const parsed = parseColorInput(hexDraft);
                if (parsed) {
                  setHexInvalid(false);
                  setColor(alpha ? parsed : parsed.slice(0, 7));
                } else {
                  setHexInvalid(false);
                  setHexDraft(color);
                }
              }}
            />
          </div>
          <div className="cf-color-presets" role="radiogroup" aria-label="Preset colours">
            {presets.map((entry) => {
              const presetVal = typeof entry === "string" ? entry : entry.value;
              const presetName = typeof entry === "string" ? entry : entry.label;
              const checked = color.slice(0, 7).toLowerCase() === presetVal.toLowerCase();
              return (
                <button
                  key={presetVal}
                  type="button"
                  role="radio"
                  className="cf-color-dot"
                  style={{ backgroundColor: presetVal }}
                  aria-label={presetName}
                  aria-checked={checked}
                  onClick={() => setColor(presetVal)}
                />
              );
            })}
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
  /** Group IDs that start expanded (defaults to the first group, or all groups when <= 2). */
  defaultOpen?: string[];
  /** Heading inside the filter tray (`"Filters"` by default). */
  title?: string;
  /** Trigger button label (`"Filter"` by default). */
  label?: string;
  /** Show keyboard navigation hints in the tray footer (`true` by default). */
  hints?: boolean;
  /** Render the filter tray inline instead of behind a Popover button. */
  inline?: boolean;
  className?: string;
}

/** Grouped filter popover or inline panel reflected as removable active chips. */
export function FilterMenu({
  groups, value, defaultValue = {}, onChange,
  defaultOpen, title = "Filters", label = "Filter", hints = true, inline = false, className,
}: FilterMenuProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);
  const [openGroups, setOpenGroups] = useState<string[]>(() => defaultOpen ?? (groups[0] ? [groups[0].id] : []));

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => (prev.includes(groupId) ? prev.filter((g) => g !== groupId) : [...prev, groupId]));
  };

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

  const tray = (
    <div className="cf-filter-tray">
      <div className="cf-filter-head">
        <strong>{title}</strong>
        {activeChips.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setSelected({})}>Clear all</Button>
        )}
      </div>
      <div className="cf-filter-groups">
        {groups.map((group) => {
          const isOpen = openGroups.includes(group.id);
          return (
            <div key={group.id} className="cf-filter-group">
              <button
                type="button"
                className="cf-filter-group-btn"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(group.id)}
              >
                <span className="cf-muted">{group.label}</span>
                <ChevronDownIcon className="cf-filter-caret" data-open={isOpen || undefined} />
              </button>
              {isOpen && group.options.map((opt) => (
                <div key={opt.value} className="cf-filter-row">
                  <Checkbox
                    label={opt.label}
                    checked={(selected[group.id] ?? []).includes(opt.value)}
                    onChange={(checked) => toggle(group.id, opt.value, checked)}
                  />
                  {opt.count !== undefined && <span className="cf-time">{opt.count}</span>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {hints && <p className="cf-muted cf-filter-hints" aria-hidden="true">↑↓ navigate · Space toggle</p>}
    </div>
  );

  return (
    <div className={cx("cf-filter-bar", className)}>
      {inline ? (
        <div className="cf-card cf-filter-inline">{tray}</div>
      ) : (
        <Popover
          aria-label={label}
          className="cf-filter-pop"
          trigger={<Button size="sm" variant="secondary">{label}{activeChips.length > 0 ? ` (${activeChips.length})` : ""}<ChevronDownIcon /></Button>}
        >
          {tray}
        </Popover>
      )}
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
      {activeChips.length > 0 && !inline && (
        <Button size="sm" variant="ghost" onClick={() => setSelected({})}>Clear</Button>
      )}
      <span className="cf-sr-only" role="status" aria-live="polite">
        {activeChips.length === 0 ? "No active filters" : `${activeChips.length} active filters`}
      </span>
    </div>
  );
}

export interface ResizableSplitProps {
  first: ReactNode;
  second: ReactNode;
  /** Direction of the split (`"horizontal"` = side by side, `"vertical"` = stacked). */
  orientation?: "horizontal" | "vertical";
  /** Alias for `orientation` matching affectUI `ResizablePanelGroup`. */
  direction?: "horizontal" | "vertical";
  /** Percentage from 0 to 100. */
  defaultRatio?: number;
  minRatio?: number;
  maxRatio?: number;
  /** How far an arrow key moves the handle in % (`5` by default; Shift doubles it). */
  keyboardStep?: number;
  /** Allow folding the first pane via Enter or dragging past half its minimum. */
  collapsible?: boolean;
  /** Size in % when folded (`0` by default). */
  collapsedSize?: number;
  /** Show a visual drag grip on the divider line. */
  withHandle?: boolean;
  onRatioChange?: (ratio: number) => void;
  onLayout?: (sizes: [number, number]) => void;
  "aria-label"?: string;
  className?: string;
}

/** Two panes with a draggable and keyboard-movable divider. */
export function ResizableSplit({
  first, second, orientation, direction, defaultRatio = 50, minRatio = 20, maxRatio = 80,
  keyboardStep = 5, collapsible = false, collapsedSize = 0, withHandle = false,
  onRatioChange, onLayout, "aria-label": ariaLabel = "Resize panes", className,
}: ResizableSplitProps) {
  const dir = direction ?? orientation ?? "horizontal";
  const [ratio, setRatio] = useState(defaultRatio);
  const lastExpanded = useRef(defaultRatio);
  const boxRef = useRef<HTMLDivElement>(null);
  const firstId = useId();
  const isCollapsed = collapsible && ratio <= collapsedSize;

  const clamp = (next: number) => {
    if (collapsible && next < minRatio / 2) return collapsedSize;
    return Math.round(Math.max(minRatio, Math.min(maxRatio, next)));
  };

  const commit = (clamped: number) => {
    if (clamped > collapsedSize) lastExpanded.current = clamped;
    setRatio(clamped);
    onRatioChange?.(clamped);
    onLayout?.([clamped, 100 - clamped]);
  };

  const update = (next: number) => commit(clamp(next));

  const toggleCollapse = () => {
    if (!collapsible) return;
    if (isCollapsed) commit(Math.max(minRatio, lastExpanded.current || defaultRatio));
    else commit(collapsedSize);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!(event.buttons & 1) || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const pos = dir === "horizontal"
      ? ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100
      : ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    update(pos);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? keyboardStep * 2 : keyboardStep;
    if ((dir === "horizontal" && event.key === "ArrowLeft") || (dir === "vertical" && event.key === "ArrowUp")) {
      event.preventDefault();
      update(ratio - step);
    } else if ((dir === "horizontal" && event.key === "ArrowRight") || (dir === "vertical" && event.key === "ArrowDown")) {
      event.preventDefault();
      update(ratio + step);
    } else if (event.key === "Home") {
      event.preventDefault();
      commit(collapsible ? collapsedSize : minRatio);
    } else if (event.key === "End") {
      event.preventDefault();
      commit(maxRatio);
    } else if (event.key === "Enter" && collapsible) {
      event.preventDefault();
      toggleCollapse();
    }
  };

  return (
    <div
      ref={boxRef}
      className={cx("cf-split", className)}
      data-orientation={dir}
      style={{
        gridTemplateColumns: dir === "horizontal" ? `${ratio}fr auto ${100 - ratio}fr` : undefined,
        gridTemplateRows: dir === "vertical" ? `${ratio}fr auto ${100 - ratio}fr` : undefined,
      }}
    >
      <div id={firstId} className="cf-split-pane" hidden={isCollapsed && collapsedSize === 0} aria-hidden={isCollapsed && collapsedSize === 0 ? true : undefined}>
        {first}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-controls={firstId}
        aria-orientation={dir === "horizontal" ? "vertical" : "horizontal"}
        aria-valuenow={ratio}
        aria-valuemin={collapsible ? collapsedSize : minRatio}
        aria-valuemax={maxRatio}
        className="cf-split-handle"
        data-with-handle={withHandle || undefined}
        onDoubleClick={() => update(defaultRatio)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
      >
        {withHandle && <span className="cf-split-grip" aria-hidden="true" />}
      </div>
      <div className="cf-split-pane">{second}</div>
    </div>
  );
}

export interface ResizablePanelProps {
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  collapsible?: boolean;
  collapsedSize?: number;
  className?: string;
  children?: ReactNode;
}

export function ResizablePanel({ className, children }: ResizablePanelProps) {
  return <div className={cx("cf-split-pane", className)}>{children}</div>;
}

export interface ResizableHandleProps {
  withHandle?: boolean;
  "aria-label"?: string;
  className?: string;
}

export function ResizableHandle(_props: ResizableHandleProps) {
  return null;
}

export interface ResizablePanelGroupProps {
  direction?: "horizontal" | "vertical";
  onLayout?: (sizes: number[]) => void;
  keyboardStep?: number;
  className?: string;
  children: ReactNode;
}

/** Composable multi-pane resizable group (`ResizablePanelGroup` + `ResizablePanel` + `ResizableHandle`). */
export function ResizablePanelGroup({
  direction = "horizontal",
  onLayout,
  keyboardStep = 5,
  className,
  children,
}: ResizablePanelGroupProps) {
  const nodes = Children.toArray(children).filter(isValidElement) as ReactElement<any>[];
  const panels = nodes.filter((el) => el.type === ResizablePanel);
  const handle = nodes.find((el) => el.type === ResizableHandle);
  if (panels.length >= 2) {
    const firstPanel = panels[0]!;
    const restPanels = panels.slice(1);
    const pProps = firstPanel.props as ResizablePanelProps;
    const hProps = (handle?.props ?? {}) as ResizableHandleProps;
    return (
      <ResizableSplit
        direction={direction}
        defaultRatio={pProps.defaultSize ?? Math.round(100 / panels.length)}
        minRatio={pProps.minSize ?? 10}
        maxRatio={pProps.maxSize ?? 90}
        collapsible={pProps.collapsible}
        collapsedSize={pProps.collapsedSize}
        keyboardStep={keyboardStep}
        withHandle={hProps.withHandle}
        aria-label={hProps["aria-label"] ?? "Resize"}
        onLayout={(sizes) => onLayout?.(sizes)}
        className={className}
        first={firstPanel}
        second={restPanels.length === 1 ? restPanels[0] : (
          <ResizablePanelGroup direction={direction} keyboardStep={keyboardStep}>
            {restPanels}
          </ResizablePanelGroup>
        )}
      />
    );
  }
  return <div className={cx("cf-split", className)}>{children}</div>;
}

/** Alias for `ResizablePanelGroup`. */
export const Resizable = ResizablePanelGroup;
