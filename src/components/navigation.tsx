"use client";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useId, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronLeftIcon, ChevronRightIcon, MoreIcon } from "../lib/icons.js";
import { IconButton } from "./actions.js";
import { Popover } from "./overlays.js";

export interface Crumb {
  label: string;
  href?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void;
  icon?: ReactNode;
}

export interface BreadcrumbProps {
  /** From the root to the current page. */
  items: Crumb[];
  /** Fold the middle into a menu above this many items. */
  maxItems?: number;
  /** Alias for `maxItems`. */
  max?: number;
  separator?: "slash" | "chevron" | ReactNode;
  "aria-label"?: string;
  className?: string;
}

export function Breadcrumb({
  items,
  maxItems,
  max,
  separator = "chevron",
  "aria-label": label = "Breadcrumb",
  className,
}: BreadcrumbProps) {
  const limit = maxItems ?? max ?? 4;
  const folded = items.length > Math.max(limit, 3) ? items.slice(1, -2) : [];
  const shown = folded.length ? [items[0]!, ...items.slice(-2)] : items;

  const renderSep = () => {
    if (separator === "chevron") return <ChevronRightIcon className="cf-breadcrumb-separator" aria-hidden="true" />;
    if (separator === "slash") return <span className="cf-breadcrumb-separator" aria-hidden="true">/</span>;
    return <span className="cf-breadcrumb-separator" aria-hidden="true">{separator}</span>;
  };

  const renderCrumb = (item: Crumb) => {
    const inner = (
      <>
        {item.icon && <span className="cf-crumb-icon" aria-hidden="true">{item.icon}</span>}
        <span dir="auto" title={item.label}>{item.label}</span>
      </>
    );
    if (item.href) {
      return <a href={item.href} onClick={item.onClick}>{inner}</a>;
    }
    if (item.onClick) {
      return <button type="button" className="cf-crumb-btn" onClick={item.onClick}>{inner}</button>;
    }
    return <span>{inner}</span>;
  };

  return (
    <nav aria-label={label} className={cx("cf-breadcrumb", className)}>
      <ol>
        {shown.map((item, index) => (
          <li key={`${index}${item.label}`}>
            {index > 0 && renderSep()}
            {index === 1 && folded.length > 0 && (
              <>
                <Popover
                  aria-label="Hidden pages"
                  trigger={
                    <IconButton
                      label={`Show ${folded.length} more crumbs`}
                      icon={<MoreIcon />}
                      size="sm"
                      tooltip={false}
                    />
                  }
                >
                  <ul className="cf-breadcrumb-folded">
                    {folded.map((hidden) => <li key={hidden.label}>{renderCrumb(hidden)}</li>)}
                  </ul>
                </Popover>
                {renderSep()}
              </>
            )}
            {index === shown.length - 1 ? (
              <span aria-current="page">
                {item.icon && <span className="cf-crumb-icon" aria-hidden="true">{item.icon}</span>}
                <span dir="auto" title={item.label}>{item.label}</span>
              </span>
            ) : renderCrumb(item)}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Page numbers to show, with null for a gap. Always the same length once there are gaps. */
export function pageWindow(page: number, pages: number, siblings = 1): Array<number | null> {
  const slots = 2 * siblings + 5;
  if (pages <= slots) return Array.from({ length: pages }, (_, index) => index + 1);
  const edgeThreshold = siblings + 3;
  if (page <= edgeThreshold) {
    const startCount = 2 * siblings + 3;
    return [...Array.from({ length: startCount }, (_, i) => i + 1), null, pages];
  }
  if (page >= pages - (siblings + 2)) {
    const endCount = 2 * siblings + 3;
    return [1, null, ...Array.from({ length: endCount }, (_, i) => pages - endCount + 1 + i)];
  }
  const mid = Array.from({ length: 2 * siblings + 1 }, (_, i) => page - siblings + i);
  return [1, null, ...mid, null, pages];
}

export interface PaginationProps {
  total?: number;
  pageSize?: number;
  pageCount?: number;
  /** Starts at 1. */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  onChange?: (page: number) => void;
  pageSizes?: number[];
  onPageSizeChange?: (pageSize: number) => void;
  siblings?: number;
  compact?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}

export function Pagination({
  total,
  pageSize = 20,
  pageCount,
  page,
  defaultPage = 1,
  onPageChange,
  onChange,
  pageSizes,
  onPageSizeChange,
  siblings = 1,
  compact = false,
  disabled = false,
  "aria-label": label = "Pagination",
  className,
}: PaginationProps) {
  const handleChange = (next: number) => {
    onPageChange?.(next);
    onChange?.(next);
  };
  const [value, setValue] = useControlled(page, defaultPage, handleChange);
  const sizeId = useId();
  const pages = pageCount !== undefined
    ? Math.max(1, pageCount)
    : Math.max(1, Math.ceil((total ?? 0) / pageSize));
  const current = Math.min(Math.max(1, value), pages);
  const from = total === undefined || total === 0 ? 0 : (current - 1) * pageSize + 1;
  const availableSizes = pageSizes
    ? (pageSizes.includes(pageSize) ? pageSizes : [...pageSizes, pageSize].sort((a, b) => a - b))
    : undefined;

  return (
    <nav aria-label={label} className={cx("cf-pagination", className)} data-compact={compact || undefined} data-disabled={disabled || undefined}>
      {availableSizes && (
        <div className="cf-pagination-sizes">
          <label htmlFor={sizeId} className="cf-muted">Rows per page</label>
          <select
            id={sizeId}
            className="cf-page-size-select"
            value={pageSize}
            disabled={disabled}
            onChange={(e) => {
              const nextSize = Number(e.target.value);
              const firstRowIndex = (current - 1) * pageSize;
              const nextPage = Math.max(1, Math.floor(firstRowIndex / nextSize) + 1);
              onPageSizeChange?.(nextSize);
              setValue(nextPage);
            }}
          >
            {availableSizes.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
          </select>
        </div>
      )}
      <span className="cf-muted" aria-live="polite">
        {total !== undefined
          ? `${from.toLocaleString()}–${Math.min(current * pageSize, total).toLocaleString()} of ${total.toLocaleString()}`
          : `Page ${current.toLocaleString()} of ${pages.toLocaleString()}`}
      </span>
      <ul>
        <li>
          <IconButton
            label="Previous page" icon={<ChevronLeftIcon />} size="sm" tooltip={false}
            disabled={disabled || current === 1} onClick={() => setValue(current - 1)}
          />
        </li>
        {!compact && pageWindow(current, pages, siblings).map((number, index) => (
          <li key={index}>
            {number === null ? (
              <span className="cf-page-gap" aria-hidden="true">…</span>
            ) : (
              <button
                type="button" className="cf-page" aria-label={`Page ${number}`}
                disabled={disabled}
                aria-current={number === current ? "page" : undefined} onClick={() => setValue(number)}
              >
                {number.toLocaleString()}
              </button>
            )}
          </li>
        ))}
        <li>
          <IconButton
            label="Next page" icon={<ChevronRightIcon />} size="sm" tooltip={false}
            disabled={disabled || current === pages} onClick={() => setValue(current + 1)}
          />
        </li>
      </ul>
    </nav>
  );
}

export interface Segment {
  value: string;
  label: string;
  icon?: ReactNode;
  count?: number;
  badge?: ReactNode;
  controls?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps {
  "aria-label": string;
  options: Segment[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  size?: "sm" | "md" | "lg";
  variant?: "tray" | "underline";
  fullWidth?: boolean;
  kind?: "radio" | "tabs";
  disabled?: boolean;
  name?: string;
  className?: string;
}

/** Exactly one of a few options, as a radiogroup or tablist. */
export function SegmentedControl({
  options,
  value,
  defaultValue = options[0]?.value ?? "",
  onChange,
  size = "md",
  variant = "tray",
  fullWidth = false,
  kind = "radio",
  disabled = false,
  name,
  className,
  "aria-label": label,
}: SegmentedControlProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = options.findIndex((option) => option.value === selected);

  if (kind === "tabs") {
    const enabledIndexes = options.map((o, idx) => (disabled || o.disabled ? -1 : idx)).filter((i) => i >= 0);
    const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      if (enabledIndexes.length === 0) return;
      const pos = enabledIndexes.indexOf(currentIdx);
      let nextPos = -1;
      if (event.key === "ArrowRight") nextPos = (pos + 1) % enabledIndexes.length;
      else if (event.key === "ArrowLeft") nextPos = (pos - 1 + enabledIndexes.length) % enabledIndexes.length;
      else if (event.key === "Home") nextPos = 0;
      else if (event.key === "End") nextPos = enabledIndexes.length - 1;
      if (nextPos >= 0) {
        event.preventDefault();
        const targetIdx = enabledIndexes[nextPos]!;
        setSelected(options[targetIdx]!.value);
        tabRefs.current[targetIdx]?.focus();
      }
    };

    return (
      <div
        role="tablist"
        aria-label={label}
        className={cx("cf-segmented", className)}
        data-size={size}
        data-variant={variant}
        data-full-width={fullWidth || undefined}
        style={{ "--cf-count": options.length, "--cf-index": index } as CSSProperties}
      >
        {index >= 0 && <span className="cf-segmented-pill" aria-hidden="true" />}
        {options.map((option, idx) => {
          const active = option.value === selected;
          const isDisabled = disabled || Boolean(option.disabled);
          return (
            <button
              key={option.value}
              ref={(el) => { tabRefs.current[idx] = el; }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={option.controls}
              disabled={isDisabled}
              tabIndex={active || (index < 0 && idx === 0) ? 0 : -1}
              className="cf-segment"
              aria-label={option.count === undefined ? option.label : `${option.label}, ${option.count}`}
              onClick={() => !isDisabled && setSelected(option.value)}
              onKeyDown={(e) => onTabKeyDown(e, idx)}
            >
              {option.icon}
              {option.label}
              {option.count !== undefined && <span className="cf-segment-count">{option.count}</span>}
              {option.badge}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <RadioGroup
      aria-label={label}
      name={name}
      disabled={disabled}
      value={selected}
      onValueChange={(next) => setSelected(next as string)}
      className={cx("cf-segmented", className)}
      data-size={size}
      data-variant={variant}
      data-full-width={fullWidth || undefined}
      style={{ "--cf-count": options.length, "--cf-index": index } as CSSProperties}
    >
      {index >= 0 && <span className="cf-segmented-pill" aria-hidden="true" />}
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          disabled={disabled || option.disabled}
          className="cf-segment"
          aria-label={option.count === undefined ? option.label : `${option.label}, ${option.count}`}
        >
          {option.icon}
          {option.label}
          {option.count !== undefined && <span className="cf-segment-count">{option.count}</span>}
          {option.badge}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
