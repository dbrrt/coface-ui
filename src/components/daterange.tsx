"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { addDays, addMonths, formatDate, monthWeeks, today, type IsoDate } from "../lib/dates.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronLeftIcon, ChevronRightIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Popover } from "./overlays.js";

export type DateRangeCompare = "off" | "previous" | "year";

export interface DateRange {
  /** Both ends are included. */
  from: IsoDate;
  to: IsoDate;
}

function toIso(input: IsoDate | Date | undefined): IsoDate | undefined {
  if (!input) return undefined;
  if (typeof input === "string") return input;
  const y = input.getFullYear();
  const m = String(input.getMonth() + 1).padStart(2, "0");
  const d = String(input.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface DateRangeFieldProps {
  label?: string;
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (range: DateRange | null) => void;
  presets?: { label: string; range: DateRange }[];
  min?: IsoDate | Date;
  max?: IsoDate | Date;
  /** 0 is Sunday. */
  weekStartsOn?: number;
  placeholder?: string;
  hint?: ReactNode;
  compare?: boolean;
  defaultCompare?: DateRangeCompare;
  onCompareChange?: (compare: DateRangeCompare) => void;
  defaultOpen?: boolean;
  today?: IsoDate | Date;
  months?: 1 | 2;
  className?: string;
}

function computeComparison(range: DateRange | null, mode: DateRangeCompare): DateRange | null {
  if (!range || !range.from || !range.to || mode === "off") return null;
  if (mode === "year") {
    return { from: addMonths(range.from, -12), to: addMonths(range.to, -12) };
  }
  const fromMs = Date.parse(`${range.from}T00:00:00Z`);
  const toMs = Date.parse(`${range.to}T00:00:00Z`);
  const spanDays = Math.max(1, Math.round((toMs - fromMs) / 86_400_000) + 1);
  return { from: addDays(range.from, -spanDays), to: addDays(range.from, -1) };
}

function Month({
  value, compareRange, min, max, todayIso, weekStartsOn, months = 1, onPick,
}: {
  value: DateRange | null;
  compareRange?: DateRange | null;
  min?: IsoDate;
  max?: IsoDate;
  todayIso: IsoDate;
  weekStartsOn: number;
  months?: 1 | 2;
  onPick: (range: DateRange) => void;
}) {
  const clamp = (date: IsoDate) => (min && date < min ? min : max && date > max ? max : date);
  const [cursor, setCursor] = useState(() => clamp(value?.to ?? todayIso));
  const [start, setStart] = useState<IsoDate | null>(null);
  const [preview, setPreview] = useState<IsoDate | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) containerRef.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus();
    moved.current = false;
  }, [cursor]);

  const end = preview ?? start;
  const shown = start && end ? { from: start < end ? start : end, to: start < end ? end : start } : value;
  const monthBases = months === 2 ? [addMonths(cursor, -1), cursor] : [cursor];

  const onKeyDown = (event: KeyboardEvent) => {
    let next: IsoDate | null = null;
    if (event.key === "ArrowLeft") next = addDays(cursor, -1);
    else if (event.key === "ArrowRight") next = addDays(cursor, 1);
    else if (event.key === "ArrowUp") next = addDays(cursor, -7);
    else if (event.key === "ArrowDown") next = addDays(cursor, 7);
    else if (event.key === "PageUp") next = addMonths(cursor, -1);
    else if (event.key === "PageDown") next = addMonths(cursor, 1);
    else if (event.key === "Home" || event.key === "End") {
      const weeks = monthWeeks(cursor, weekStartsOn);
      const row = weeks.find((w) => w.includes(cursor));
      if (row) next = event.key === "Home" ? row[0]! : row[6]!;
    }
    if (!next) return;
    event.preventDefault();
    const clamped = clamp(next);
    moved.current = clamped !== cursor;
    setCursor(clamped);
    setPreview(clamped);
  };

  const pick = (date: IsoDate) => {
    setCursor(date);
    if (!start) return setStart(date);
    onPick(start < date ? { from: start, to: date } : { from: date, to: start });
  };

  return (
    <div ref={containerRef} className="cf-range-months" data-months={months}>
      <div className="cf-month-head">
        <IconButton size="sm" tooltip={false} label="Previous month" icon={<ChevronLeftIcon />} disabled={Boolean(min && monthBases[0]!.slice(0, 7) <= min.slice(0, 7))} onClick={() => setCursor(clamp(addMonths(cursor, -1)))} />
        <span aria-live="polite">
          {monthBases.map((m) => formatDate(m, { month: "long", year: "numeric" })).join(" – ")}
        </span>
        <IconButton size="sm" tooltip={false} label="Next month" icon={<ChevronRightIcon />} disabled={Boolean(max && cursor.slice(0, 7) >= max.slice(0, 7))} onClick={() => setCursor(clamp(addMonths(cursor, 1)))} />
      </div>
      <div className="cf-range-grids">
        {monthBases.map((baseMonth) => {
          const weeks = monthWeeks(baseMonth, weekStartsOn);
          const monthLabel = formatDate(baseMonth, { month: "long", year: "numeric" });
          return (
            <table key={baseMonth.slice(0, 7)} role="grid" aria-label={monthLabel} className="cf-month" onKeyDown={onKeyDown} onPointerLeave={() => setPreview(null)}>
              <thead>
                <tr>{weeks[0]!.map((date) => <th key={date} scope="col" aria-label={formatDate(date, { weekday: "long" })}>{formatDate(date, { weekday: "narrow" })}</th>)}</tr>
              </thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={week[0]}>
                    {week.map((date) => {
                      const inside = Boolean(shown && date >= shown.from && date <= shown.to);
                      const inCompare = Boolean(compareRange && date >= compareRange.from && date <= compareRange.to);
                      return (
                        <td
                          key={date}
                          role="gridcell"
                          aria-selected={inside}
                          data-edge={(shown && (date === shown.from || date === shown.to)) || undefined}
                          data-compare={inCompare || undefined}
                        >
                          <button
                            type="button"
                            data-date={date}
                            data-outside={date.slice(0, 7) !== baseMonth.slice(0, 7) || undefined}
                            tabIndex={date === cursor ? 0 : -1}
                            aria-current={date === todayIso ? "date" : undefined}
                            aria-label={formatDate(date, { dateStyle: "full" })}
                            disabled={date !== clamp(date)}
                            onClick={() => pick(date)}
                            onPointerEnter={() => start && setPreview(date)}
                          >
                            {Number(date.slice(8))}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        })}
      </div>
      <p className="cf-muted" role="status">{start ? `From ${formatDate(start)}. Choose the last day` : "Choose the first day"}</p>
    </div>
  );
}

/** A span of days, from presets or a calendar. */
export function DateRangeField({
  label,
  value,
  defaultValue = null,
  onChange,
  presets = [],
  min,
  max,
  weekStartsOn = 1,
  placeholder = "Any time",
  hint,
  compare = false,
  defaultCompare = "previous",
  onCompareChange,
  defaultOpen = false,
  today: todayProp,
  months = 1,
  className,
}: DateRangeFieldProps) {
  const [range, setRange] = useControlled(value, defaultValue, onChange);
  const [open, setOpen] = useState(defaultOpen);
  const [compareMode, setCompareMode] = useState<DateRangeCompare>(compare ? defaultCompare : "off");
  const id = useId();
  const todayIso = toIso(todayProp) ?? today();
  const minIso = toIso(min);
  const maxIso = toIso(max);
  const defaultPresets: { label: string; range: DateRange }[] = presets.length > 0 ? presets : compare ? [
    { label: "Last 7 days", range: { from: addDays(todayIso, -6), to: todayIso } },
    { label: "Last 30 days", range: { from: addDays(todayIso, -29), to: todayIso } },
    { label: "Last 90 days", range: { from: addDays(todayIso, -89), to: todayIso } },
  ] : [];
  const choose = (next: DateRange | null) => {
    setRange(next);
    setOpen(false);
  };
  const preset = range && defaultPresets.find((other) => other.range.from === range.from && other.range.to === range.to);
  const compareRange = compare ? computeComparison(range, compareMode) : null;
  const accessibleLabel = label ?? "Date range";

  return (
    <div className={cx("cf-field", className)}>
      {label && <span id={`${id}-label`} className="cf-field-label">{label}</span>}
      <Popover
        open={open} onOpenChange={setOpen} aria-label={accessibleLabel} className="cf-range"
        trigger={
          <button
            type="button"
            className="cf-input cf-select"
            aria-label={label ? undefined : accessibleLabel}
            aria-labelledby={label ? `${id}-label ${id}-value` : undefined}
            aria-describedby={hint ? `${id}-hint` : undefined}
          >
            <span id={`${id}-value`} className="cf-select-value" data-placeholder={!range || undefined}>
              {preset ? preset.label : range ? `${formatDate(range.from)} – ${formatDate(range.to)}` : placeholder}
            </span>
          </button>
        }
      >
        {defaultPresets.length > 0 && (
          <div role="group" aria-label="Presets" className="cf-fold-actions">
            {defaultPresets.map((other) => <Button key={other.label} size="sm" aria-pressed={other === preset} onClick={() => choose(other.range)}>{other.label}</Button>)}
          </div>
        )}
        <Month value={range} compareRange={compareRange} min={minIso} max={maxIso} todayIso={todayIso} weekStartsOn={weekStartsOn} months={months} onPick={choose} />
        {compare && (
          <div role="group" aria-label="Compare" className="cf-range-compare cf-fold-actions">
            <span className="cf-muted">Compare:</span>
            {(["off", "previous", "year"] as const).map((mode) => (
              <Button
                key={mode}
                size="sm"
                variant={compareMode === mode ? "secondary" : "ghost"}
                aria-pressed={compareMode === mode}
                onClick={() => {
                  setCompareMode(mode);
                  onCompareChange?.(mode);
                }}
              >
                {mode === "off" ? "Off" : mode === "previous" ? "Previous period" : "Previous year"}
              </Button>
            ))}
          </div>
        )}
        {range && <Button size="sm" variant="ghost" onClick={() => choose(null)}>Clear</Button>}
      </Popover>
      {hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
    </div>
  );
}

export type DateRangePickerProps = DateRangeFieldProps;

/** Dual-calendar date range picker with comparison period presets (affectUI 1:1 alias). */
export function DateRangePicker({ compare = true, months = 2, ...props }: DateRangePickerProps) {
  return <DateRangeField compare={compare} months={months} {...props} />;
}
