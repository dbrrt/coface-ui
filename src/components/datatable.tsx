"use client";
import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ArrowDownIcon, ArrowUpIcon } from "../lib/icons.js";
import { Pagination } from "./navigation.js";
import { Badge, EmptyState, Spinner } from "./status.js";

export interface DataColumn<Row> {
  id?: string;
  /** Alias for `id`. */
  key?: string;
  header?: string;
  /** Alias for `header`. */
  label?: string;
  /** Sorts the column, and is shown unless there is a `cell` or `format`. */
  value?: (row: Row) => string | number | null;
  cell?: (row: Row) => ReactNode;
  type?: "text" | "number" | "badge" | "select" | "boolean";
  editable?: boolean;
  options?: { value: string; label?: string }[];
  format?: (val: string | number | boolean | null, row: Row) => ReactNode;
  width?: number | string;
  align?: "start" | "end";
  sortable?: boolean;
}

export interface TableSort {
  columnId: string;
  descending: boolean;
}

export interface DataTableProps<Row> {
  title?: string;
  columns: DataColumn<Row>[];
  rows: Row[];
  rowId?: (row: Row) => string;
  /** Names a row for its checkbox. The first column is used otherwise. */
  rowLabel?: (row: Row) => string;
  sort?: TableSort | null;
  defaultSort?: TableSort | null;
  onSortChange?: (sort: TableSort | null) => void;
  /** Explicit toggle for row selection checkboxes. */
  selectable?: boolean;
  /** Ids of the selected rows. Pass it, or `onSelect`, to show checkboxes. */
  selected?: string[];
  /** Alias for `selected`. */
  selectedIds?: string[];
  defaultSelectedIds?: string[];
  onSelect?: (ids: string[]) => void;
  /** Alias for `onSelect`. */
  onSelectionChange?: (ids: string[]) => void;
  /** Shown while rows are selected. */
  actions?: (ids: string[]) => ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  stickyHeader?: boolean;
  loading?: boolean;
  onRowClick?: (row: Row) => void;
  density?: "compact" | "default" | "comfortable";
  onChange?: (rowId: string, columnId: string, value: string | number | boolean) => void;
  pageSize?: number;
  emptyText?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function colId<Row>(col: DataColumn<Row>, idx: number): string {
  return col.id ?? col.key ?? `col-${idx}`;
}

function colHeader<Row>(col: DataColumn<Row>, idx: number): string {
  return col.header ?? col.label ?? colId(col, idx);
}

function colRawValue<Row>(col: DataColumn<Row>, row: Row, idx: number): string | number | boolean | null {
  if (col.value) return col.value(row);
  const k = col.key ?? col.id;
  if (k && row && typeof row === "object" && k in (row as Record<string, unknown>)) {
    const v = (row as Record<string, unknown>)[k];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
    if (v === null || v === undefined) return null;
    return String(v);
  }
  void idx;
  return null;
}

function colSortValue<Row>(col: DataColumn<Row>, row: Row, idx: number): string | number | null {
  const v = colRawValue(col, row, idx);
  if (typeof v === "boolean") return v ? 1 : 0;
  return v;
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

/** Rows to sort, select, filter, edit and page through. */
export function DataTable<Row>({
  title = "Data", columns, rows, rowId, rowLabel, sort, defaultSort = null, onSortChange,
  selectable: selectableProp, selected, selectedIds, defaultSelectedIds = [], onSelect, onSelectionChange,
  actions, searchable = false, searchPlaceholder = "Filter rows…", stickyHeader = false, loading = false,
  onRowClick, density = "default", onChange, pageSize, emptyText = "Nothing here", headingLevel = 3, className,
}: DataTableProps<Row>) {
  const resolvedSelected = selected ?? selectedIds;
  const handleSelect = (ids: string[]) => {
    onSelect?.(ids);
    onSelectionChange?.(ids);
  };
  const [order, setOrder] = useControlled(sort, defaultSort, onSortChange);
  const [picked, setPicked] = useControlled(resolvedSelected, defaultSelectedIds, handleSelect);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const getRowId = (row: Row, idx: number): string => {
    if (rowId) return rowId(row);
    if (row && typeof row === "object" && "id" in (row as Record<string, unknown>)) {
      return String((row as Record<string, unknown>).id);
    }
    return String(idx);
  };
  const selectable = selectableProp ?? Boolean(resolvedSelected || onSelect || onSelectionChange);

  const filtered = searchable && query.trim()
    ? rows.filter((row) =>
      columns.some((col, idx) => {
        const val = colRawValue(col, row, idx);
        return val !== null && String(val).toLowerCase().includes(query.trim().toLowerCase());
      }))
    : rows;

  const sortedIndex = columns.findIndex((column, idx) => colId(column, idx) === order?.columnId);
  const sortedCol = sortedIndex >= 0 ? columns[sortedIndex] : undefined;
  const all = sortedCol && order ? sortRows(filtered, (r) => colSortValue(sortedCol, r, sortedIndex), order.descending) : filtered;
  const current = pageSize ? Math.min(page, Math.max(1, Math.ceil(all.length / pageSize))) : 1;
  const visible = pageSize ? all.slice((current - 1) * pageSize, current * pageSize) : all;
  const ids = visible.map((r, i) => getRowId(r, i));
  const chosen = ids.filter((id) => picked.includes(id)).length;
  const press = (column: DataColumn<Row>, idx: number) => {
    const cid = colId(column, idx);
    const same = order?.columnId === cid;
    setOrder(!same ? { columnId: cid, descending: false } : order.descending ? null : { columnId: cid, descending: true });
  };

  const renderCell = (column: DataColumn<Row>, row: Row, rId: string, cIdx: number) => {
    const cid = colId(column, cIdx);
    const cHead = colHeader(column, cIdx);
    const raw = colRawValue(column, row, cIdx);
    if (column.editable && onChange) {
      if (column.type === "boolean") {
        return (
          <input
            type="checkbox"
            aria-label={`${cHead} for ${rId}`}
            checked={Boolean(raw)}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onChange(rId, cid, e.target.checked)}
          />
        );
      }
      if (column.type === "select" && column.options) {
        return (
          <select
            className="cf-table-edit"
            aria-label={`${cHead} for ${rId}`}
            value={raw === null ? "" : String(raw)}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onChange(rId, cid, e.target.value)}
          >
            {column.options.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label ?? opt.value}</option>
            ))}
          </select>
        );
      }
      return (
        <input
          className="cf-table-edit"
          type={column.type === "number" ? "number" : "text"}
          aria-label={`${cHead} for ${rId}`}
          value={raw === null ? "" : String(raw)}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onChange(rId, cid, column.type === "number" ? Number(e.target.value) : e.target.value)}
        />
      );
    }
    if (column.cell) return column.cell(row);
    if (column.format) return column.format(raw, row);
    if (column.type === "badge" && raw !== null) return <Badge>{String(raw)}</Badge>;
    if (column.type === "boolean") return raw ? "Yes" : "No";
    return raw;
  };

  return (
    <section className={cx("cf-card", className)} data-density={density} aria-labelledby={titleId} aria-busy={loading || undefined}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted" role="status">{picked.length > 0 ? `${picked.length} selected` : `${all.length} rows`}</span>
        {loading && <Spinner size={14} label="Loading table" />}
        {searchable && (
          <div className="cf-input cf-table-search">
            <input
              type="search"
              aria-label={`Search ${title}`}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}
        {picked.length > 0 && actions && <span className="cf-fold-actions">{actions(picked)}</span>}
      </header>
      {all.length === 0 ? <div className="cf-card-body"><EmptyState title={emptyText} /></div> : (
        <div className="cf-table-scroll" data-sticky={stickyHeader || undefined} tabIndex={0} role="region" aria-label={`${title}, scrollable`}>
          <table className="cf-table" data-density={density} aria-labelledby={titleId}>
            <thead>
              <tr>
                {selectable && (
                  <td>
                    <input
                      type="checkbox" aria-label="Select all rows on this page" checked={ids.length > 0 && chosen === ids.length}
                      ref={(node) => {
                        if (node) node.indeterminate = chosen > 0 && chosen < ids.length;
                      }}
                      onChange={() => setPicked(chosen === ids.length ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])}
                    />
                  </td>
                )}
                {columns.map((column, idx) => {
                  const cid = colId(column, idx);
                  const head = colHeader(column, idx);
                  const active = order?.columnId === cid;
                  const align = column.align ?? (column.type === "number" ? "end" : undefined);
                  return (
                    <th
                      key={cid}
                      scope="col"
                      data-align={align}
                      style={column.width !== undefined ? { width: column.width } : undefined}
                      aria-sort={active ? (order.descending ? "descending" : "ascending") : undefined}
                    >
                      {column.sortable === false ? head : (
                        <button type="button" onClick={() => press(column, idx)}>{head}{active && (order.descending ? <ArrowDownIcon /> : <ArrowUpIcon />)}</button>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, rIdx) => {
                const id = getRowId(row, rIdx);
                const on = picked.includes(id);
                const firstRaw = columns[0] ? colRawValue(columns[0], row, 0) : null;
                return (
                  <tr
                    key={id}
                    data-selected={on || undefined}
                    data-clickable={Boolean(onRowClick) || undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {selectable && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox" aria-label={`Select ${rowLabel?.(row) ?? (firstRaw !== null ? String(firstRaw) : id)}`} checked={on}
                          onChange={() => setPicked(on ? picked.filter((other) => other !== id) : [...picked, id])}
                        />
                      </td>
                    )}
                    {columns.map((column, cIdx) => {
                      const cid = colId(column, cIdx);
                      const align = column.align ?? (column.type === "number" ? "end" : undefined);
                      return (
                        <td key={cid} data-align={align} style={column.width !== undefined ? { width: column.width } : undefined}>
                          {renderCell(column, row, id, cIdx)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pageSize !== undefined && all.length > pageSize && (
        <div className="cf-table-foot"><Pagination aria-label={`${title} pages`} total={all.length} pageSize={pageSize} page={current} onChange={setPage} /></div>
      )}
    </section>
  );
}
