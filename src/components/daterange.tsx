"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { addDays, addMonths, formatDate, monthWeeks, today, type IsoDate } from "../lib/dates.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronLeftIcon, ChevronRightIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Popover } from "./overlays.js";

export interface DateRange {
  /** Both ends are included. */
  from: IsoDate;
  to: IsoDate;
}

export interface DateRangeFieldProps {
  label: string;
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (range: DateRange | null) => void;
  presets?: { label: string; range: DateRange }[];
  min?: IsoDate;
  max?: IsoDate;
  /** 0 is Sunday. */
  weekStartsOn?: number;
  placeholder?: string;
  hint?: ReactNode;
  className?: string;
}

function Month({ value, min, max, weekStartsOn, onPick }: Pick<DateRangeFieldProps, "min" | "max"> & { value: DateRange | null; weekStartsOn: number; onPick: (range: DateRange) => void }) {
  const clamp = (date: IsoDate) => (min && date < min ? min : max && date > max ? max : date);
  const [cursor, setCursor] = useState(() => clamp(value?.to ?? today()));
  const [start, setStart] = useState<IsoDate | null>(null);
  const [preview, setPreview] = useState<IsoDate | null>(null);
  const grid = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) grid.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus();
    moved.current = false;
  }, [cursor]);
  const weeks = monthWeeks(cursor, weekStartsOn);
  const month = formatDate(cursor, { month: "long", year: "numeric" });
  const end = preview ?? start;
  const shown = start && end ? { from: start < end ? start : end, to: start < end ? end : start } : value;
  const steps: Record<string, (date: IsoDate) => IsoDate> = {
    ArrowLeft: (date) => addDays(date, -1), ArrowRight: (date) => addDays(date, 1),
    ArrowUp: (date) => addDays(date, -7), ArrowDown: (date) => addDays(date, 7),
    PageUp: (date) => addMonths(date, -1), PageDown: (date) => addMonths(date, 1),
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const next = clamp(step(cursor));
    moved.current = next !== cursor;
    setCursor(next);
    setPreview(next);
  };
  const pick = (date: IsoDate) => {
    setCursor(date);
    if (!start) return setStart(date);
    onPick(start < date ? { from: start, to: date } : { from: date, to: start });
  };
  return (
    <>
      <div className="cf-month-head">
        <IconButton size="sm" tooltip={false} label="Previous month" icon={<ChevronLeftIcon />} disabled={Boolean(min && cursor.slice(0, 7) <= min.slice(0, 7))} onClick={() => setCursor(clamp(addMonths(cursor, -1)))} />
        <span aria-live="polite">{month}</span>
        <IconButton size="sm" tooltip={false} label="Next month" icon={<ChevronRightIcon />} disabled={Boolean(max && cursor.slice(0, 7) >= max.slice(0, 7))} onClick={() => setCursor(clamp(addMonths(cursor, 1)))} />
      </div>
      <table ref={grid} role="grid" aria-label={month} className="cf-month" onKeyDown={onKeyDown} onPointerLeave={() => setPreview(null)}>
        <thead>
          <tr>{weeks[0]!.map((date) => <th key={date} scope="col" aria-label={formatDate(date, { weekday: "long" })}>{formatDate(date, { weekday: "narrow" })}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const inside = Boolean(shown && date >= shown.from && date <= shown.to);
                return (
                  <td key={date} role="gridcell" aria-selected={inside} data-edge={(shown && (date === shown.from || date === shown.to)) || undefined}>
                    <button
                      type="button" data-date={date} data-outside={date.slice(0, 7) !== cursor.slice(0, 7) || undefined} tabIndex={date === cursor ? 0 : -1}
                      aria-label={formatDate(date, { dateStyle: "full" })} disabled={date !== clamp(date)}
                      onClick={() => pick(date)} onPointerEnter={() => start && setPreview(date)}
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
      <p className="cf-muted" role="status">{start ? `From ${formatDate(start)}. Choose the last day` : "Choose the first day"}</p>
    </>
  );
}

/** A span of days, from presets or a calendar. */
export function DateRangeField({
  label, value, defaultValue = null, onChange, presets = [], min, max, weekStartsOn = 1, placeholder = "Any time", hint, className,
}: DateRangeFieldProps) {
  const [range, setRange] = useControlled(value, defaultValue, onChange);
  const [open, setOpen] = useState(false);
  const id = useId();
  const choose = (next: DateRange | null) => {
    setRange(next);
    setOpen(false);
  };
  const preset = range && presets.find((other) => other.range.from === range.from && other.range.to === range.to);
  return (
    <div className={cx("cf-field", className)}>
      <span id={`${id}-label`} className="cf-field-label">{label}</span>
      <Popover
        open={open} onOpenChange={setOpen} aria-label={label} className="cf-range"
        trigger={
          <button type="button" className="cf-input cf-select" aria-labelledby={`${id}-label ${id}-value`} aria-describedby={hint ? `${id}-hint` : undefined}>
            <span id={`${id}-value`} className="cf-select-value" data-placeholder={!range || undefined}>
              {preset ? preset.label : range ? `${formatDate(range.from)} – ${formatDate(range.to)}` : placeholder}
            </span>
          </button>
        }
      >
        {presets.length > 0 && (
          <div role="group" aria-label="Presets" className="cf-fold-actions">
            {presets.map((other) => <Button key={other.label} size="sm" aria-pressed={other === preset} onClick={() => choose(other.range)}>{other.label}</Button>)}
          </div>
        )}
        <Month value={range} min={min} max={max} weekStartsOn={weekStartsOn} onPick={choose} />
        {range && <Button size="sm" variant="ghost" onClick={() => choose(null)}>Clear</Button>}
      </Popover>
      {hint && <p id={`${id}-hint`} className="cf-field-hint">{hint}</p>}
    </div>
  );
}
