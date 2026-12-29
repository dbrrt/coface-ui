"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ArrowDownIcon, ArrowUpIcon } from "../lib/icons.js";
import { Pagination } from "./navigation.js";
import { EmptyState } from "./status.js";

export interface DataColumn<Row> {
  id: string;
  header: string;
  /** Sorts the column, and is shown unless there is a `cell`. */
  value: (row: Row) => string | number | null;
  cell?: (row: Row) => ReactNode;
  align?: "start" | "end";
  sortable?: boolean;
}

export interface TableSort {
  columnId: string;
  descending: boolean;
}

export interface DataTableProps<Row> {
  title: string;
  columns: DataColumn<Row>[];
  rows: Row[];
  rowId: (row: Row) => string;
  /** Names a row for its checkbox. The first column is used otherwise. */
  rowLabel?: (row: Row) => string;
  sort?: TableSort | null;
  defaultSort?: TableSort | null;
  onSortChange?: (sort: TableSort | null) => void;
  /** Ids of the selected rows. Pass it, or `onSelect`, to show checkboxes. */
  selected?: string[];
  onSelect?: (ids: string[]) => void;
  /** Shown while rows are selected. */
  actions?: (ids: string[]) => ReactNode;
  pageSize?: number;
  emptyText?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Sorts text by locale and numbers by size. Empty values come last in both directions. */
export function sortRows<Row>(rows: Row[], value: (row: Row) => string | number | null, descending: boolean): Row[] {
  return [...rows].sort((a, b) => {
    const [left, right] = [value(a), value(b)];
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    const order = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true });
    return descending ? -order : order;
  });
}

/** Rows to sort, select and page through. */
export function DataTable<Row>({
  title, columns, rows, rowId, rowLabel, sort, defaultSort = null, onSortChange, selected, onSelect, actions, pageSize,
  emptyText = "Nothing here", headingLevel = 3, className,
}: DataTableProps<Row>) {
  const [order, setOrder] = useControlled(sort, defaultSort, onSortChange);
  const [picked, setPicked] = useControlled(selected, [], onSelect);
  const [page, setPage] = useState(1);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const selectable = Boolean(selected || onSelect);
  const sorted = columns.find((column) => column.id === order?.columnId);
  const all = sorted && order ? sortRows(rows, sorted.value, order.descending) : rows;
  const current = pageSize ? Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize))) : 1;
  const visible = pageSize ? all.slice((current - 1) * pageSize, current * pageSize) : all;
  const ids = visible.map(rowId);
  const chosen = ids.filter((id) => picked.includes(id)).length;
  const press = (column: DataColumn<Row>) => {
    const same = order?.columnId === column.id;
    setOrder(!same ? { columnId: column.id, descending: false } : order.descending ? null : { columnId: column.id, descending: true });
  };
  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted" role="status">{picked.length > 0 ? `${picked.length} selected` : `${rows.length} rows`}</span>
        {picked.length > 0 && actions && <span className="cf-fold-actions">{actions(picked)}</span>}
      </header>
      {rows.length === 0 ? <div className="cf-card-body"><EmptyState title={emptyText} /></div> : (
        <div className="cf-table-scroll" tabIndex={0} role="region" aria-label={`${title}, scrollable`}>
          <table className="cf-table" aria-labelledby={titleId}>
            <thead>
              <tr>
                {selectable && (
                  <td>
                    <input
                      type="checkbox" aria-label="Select all rows on this page" checked={chosen === ids.length}
                      ref={(node) => {
                        if (node) node.indeterminate = chosen > 0 && chosen < ids.length;
                      }}
                      onChange={() => setPicked(chosen === ids.length ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])}
                    />
                  </td>
                )}
                {columns.map((column) => {
                  const active = order?.columnId === column.id;
                  return (
                    <th key={column.id} scope="col" data-align={column.align} aria-sort={active ? (order.descending ? "descending" : "ascending") : undefined}>
                      {column.sortable === false ? column.header : (
                        <button type="button" onClick={() => press(column)}>{column.header}{active && (order.descending ? <ArrowDownIcon /> : <ArrowUpIcon />)}</button>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const id = rowId(row);
                const on = picked.includes(id);
                return (
                  <tr key={id} data-selected={on || undefined}>
                    {selectable && (
                      <td>
                        <input
                          type="checkbox" aria-label={`Select ${rowLabel?.(row) ?? columns[0]?.value(row) ?? id}`} checked={on}
                          onChange={() => setPicked(on ? picked.filter((other) => other !== id) : [...picked, id])}
                        />
                      </td>
                    )}
                    {columns.map((column) => <td key={column.id} data-align={column.align}>{column.cell ? column.cell(row) : column.value(row)}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pageSize !== undefined && rows.length > pageSize && (
        <div className="cf-table-foot"><Pagination aria-label={`${title} pages`} total={rows.length} pageSize={pageSize} page={current} onChange={setPage} /></div>
      )}
    </section>
  );
}
