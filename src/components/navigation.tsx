"use client";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { CSSProperties, ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronLeftIcon, ChevronRightIcon, MoreIcon } from "../lib/icons.js";
import { IconButton } from "./actions.js";
import { Popover } from "./overlays.js";

export interface Crumb {
  label: string;
  href?: string;
}

export interface BreadcrumbProps {
  /** From the root to the current page. */
  items: Crumb[];
  /** Fold the middle into a menu above this many items. */
  max?: number;
  "aria-label"?: string;
  className?: string;
}

export function Breadcrumb({ items, max = 4, "aria-label": label = "Breadcrumb", className }: BreadcrumbProps) {
  const folded = items.length > Math.max(max, 3) ? items.slice(1, -2) : [];
  const shown = folded.length ? [items[0]!, ...items.slice(-2)] : items;
  const link = (item: Crumb) => (item.href ? <a href={item.href}>{item.label}</a> : <span>{item.label}</span>);
  return (
    <nav aria-label={label} className={cx("cf-breadcrumb", className)}>
      <ol>
        {shown.map((item, index) => (
          <li key={`${index}${item.label}`}>
            {index > 0 && <ChevronRightIcon className="cf-breadcrumb-separator" />}
            {index === 1 && folded.length > 0 && (
              <>
                <Popover
                  aria-label="Hidden pages"
                  trigger={<IconButton label="Show hidden pages" icon={<MoreIcon />} size="sm" tooltip={false} />}
                >
                  <ul className="cf-breadcrumb-folded">
                    {folded.map((hidden) => <li key={hidden.label}>{link(hidden)}</li>)}
                  </ul>
                </Popover>
                <ChevronRightIcon className="cf-breadcrumb-separator" />
              </>
            )}
            {index === shown.length - 1 ? <span aria-current="page">{item.label}</span> : link(item)}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Page numbers to show, with null for a gap. Always the same length once there are gaps. */
export function pageWindow(page: number, pages: number): Array<number | null> {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, null, pages];
  if (page >= pages - 3) return [1, null, pages - 4, pages - 3, pages - 2, pages - 1, pages];
  return [1, null, page - 1, page, page + 1, null, pages];
}

export interface PaginationProps {
  total: number;
  pageSize: number;
  /** Starts at 1. */
  page?: number;
  defaultPage?: number;
  onChange?: (page: number) => void;
  "aria-label"?: string;
  className?: string;
}

export function Pagination({
  total, pageSize, page, defaultPage = 1, onChange, "aria-label": label = "Pagination", className,
}: PaginationProps) {
  const [value, setValue] = useControlled(page, defaultPage, onChange);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, value), pages);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  return (
    <nav aria-label={label} className={cx("cf-pagination", className)}>
      <span className="cf-muted" aria-live="polite">
        {from.toLocaleString()}–{Math.min(current * pageSize, total).toLocaleString()} of {total.toLocaleString()}
      </span>
      <ul>
        <li>
          <IconButton
            label="Previous page" icon={<ChevronLeftIcon />} size="sm" tooltip={false}
            disabled={current === 1} onClick={() => setValue(current - 1)}
          />
        </li>
        {pageWindow(current, pages).map((number, index) => (
          <li key={index}>
            {number === null ? (
              <span className="cf-page-gap" aria-hidden="true">…</span>
            ) : (
              <button
                type="button" className="cf-page" aria-label={`Page ${number}`}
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
            disabled={current === pages} onClick={() => setValue(current + 1)}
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
  disabled?: boolean;
}

export interface SegmentedControlProps {
  "aria-label": string;
  options: Segment[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  className?: string;
}

/** Exactly one of a few options. */
export function SegmentedControl({
  options, value, defaultValue = options[0]?.value ?? "", onChange, name, className, "aria-label": label,
}: SegmentedControlProps) {
  const [selected, setSelected] = useControlled(value, defaultValue, onChange);
  const index = options.findIndex((option) => option.value === selected);
  return (
    <RadioGroup
      aria-label={label}
      name={name}
      value={selected}
      onValueChange={(next) => setSelected(next as string)}
      className={cx("cf-segmented", className)}
      style={{ "--cf-count": options.length, "--cf-index": index } as CSSProperties}
    >
      {index >= 0 && <span className="cf-segmented-pill" aria-hidden="true" />}
      {options.map((option) => (
        <Radio.Root key={option.value} value={option.value} disabled={option.disabled} className="cf-segment" aria-label={
          option.count === undefined ? option.label : `${option.label}, ${option.count}`
        }>
          {option.icon}
          {option.label}
          {option.count !== undefined && <span className="cf-segment-count">{option.count}</span>}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
