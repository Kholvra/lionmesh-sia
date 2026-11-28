"use client";

/*
 * Provenance — adopted component family: table (state-row and pagination patterns)
 * Source project: Untitled UI React (free / open source)
 * Source files: https://github.com/untitleduico/react/blob/main/components/application/table/table.demo.tsx
 *   (empty/error state rows and pagination placement inside TableCard.Root)
 * Docs / API: https://untitledui.com/react/components/tables
 * Secondary source: lionmesh-sia's existing DataTable empty/error/loading/pagination rows
 *   (src/components/ui/data-table-view.tsx; read-only reference, not modified).
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Rewire list:
 *   - @untitledui/icons -> lucide-react; Untitled UI EmptyState/Pagination primitives -> native
 *     <tr>/<td>/<nav> markup using the same compound slots.
 *   - Untitled UI palette/type/spacing/radius/motion utilities -> globals.css v2 tokens.
 *   - English default labels with a `labels` override slot for localized callers.
 */

import type { ReactNode, TdHTMLAttributes } from "react";
import { ChevronLeft, ChevronRight, SearchX, TriangleAlert } from "lucide-react";

import type { TableSelectionMode, TableSize } from "./table";

const FOCUS_RING_CLASS =
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]";
const ROW_CLASS =
  "px-[var(--space-8)] py-[var(--space-10)] text-center text-[color:var(--text-secondary)]";
const BUTTON_CLASS = [
  "inline-flex min-h-[var(--button-sm-height)] cursor-pointer items-center justify-center gap-[var(--space-2)] px-[var(--space-3)]",
  "rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)]",
  "bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]",
  "transition-colors duration-[var(--motion-fast)] ease-out hover:not-disabled:bg-[var(--bg-subtle)]",
  "disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--ink-300)] disabled:opacity-70",
  FOCUS_RING_CLASS,
].join(" ");

/* ------------------------------- Loading rows -------------------------------- */

export interface TableLoadingRowsProps {
  /** Number of columns, including the selection column when present. */
  columnCount: number;
  /** Skeleton row count; defaults to 5. */
  rows?: number;
  selectionMode?: TableSelectionMode;
  size?: TableSize;
}

/** Drop into `<Table.Body>` while data is loading; mirrors our `loading` DataTable state. */
export function TableLoadingRows({
  columnCount,
  rows = 5,
  selectionMode = "none",
  size = "md",
}: TableLoadingRowsProps) {
  const padding = size === "sm" ? "px-[var(--space-5)] py-[var(--space-3)]" : "px-[var(--space-6)] py-[var(--space-4)]";
  const height = size === "sm" ? "h-[var(--control-height)]" : "h-[var(--table-row-height)]";

  return Array.from({ length: rows }, (_, rowIndex) => (
    <tr aria-hidden="true" key={rowIndex}>
      {selectionMode !== "none" ? <td className={`${padding} ${height}`} /> : null}
      {Array.from({ length: columnCount }, (_, columnIndex) => (
        <td className={`${padding} ${height}`} key={columnIndex}>
          <span className="block h-[var(--space-3)] w-[var(--space-12)] rounded-[var(--radius-full)] bg-[var(--ink-100)]" />
        </td>
      ))}
    </tr>
  ));
}

/* ---------------------------- Empty / error rows ------------------------------ */

export interface TableMessageRowProps
  extends Omit<TdHTMLAttributes<HTMLTableCellElement>, "children"> {
  /** Span every column of the table. */
  colSpan: number;
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "error";
}

/** One full-width `<tr><td>` message row; use inside `<Table.Body>`. */
export function TableMessageRow({
  colSpan,
  title,
  description,
  icon,
  action,
  tone = "neutral",
  className,
  ...props
}: TableMessageRowProps) {
  return (
    <tr>
      <td {...props} className={`${ROW_CLASS} ${className ?? ""}`} colSpan={colSpan}>
        <span
          className="inline-flex flex-col items-center justify-center gap-[var(--space-4)]"
          role={tone === "error" ? "alert" : "status"}
        >
          <span className="flex flex-col items-center gap-[var(--space-3)]">
            {icon ? (
              <span
                aria-hidden="true"
                className="flex items-center justify-center rounded-[var(--radius-full)] bg-[var(--bg-subtle)] p-[var(--space-3)] text-[color:var(--text-muted)]"
              >
                {icon}
              </span>
            ) : null}
            <span className="text-[color:var(--text-primary)] text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)]">
              {title}
            </span>
            {description ? (
              <span className="text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                {description}
              </span>
            ) : null}
          </span>
          {action}
        </span>
      </td>
    </tr>
  );
}

export interface TableEmptyStateProps {
  colSpan: number;
  /** Maps to our `emptyMessage`. */
  message: string;
  description?: string;
  action?: ReactNode;
}

/** Empty pattern: role="status" row with a search icon. */
export function TableEmptyState({
  colSpan,
  message,
  description,
  action,
}: TableEmptyStateProps) {
  return (
    <TableMessageRow
      action={action}
      colSpan={colSpan}
      description={description}
      icon={<SearchX aria-hidden="true" className="h-[var(--space-8)] w-[var(--space-8)]" />}
      title={message}
    />
  );
}

export interface TableErrorStateProps {
  colSpan: number;
  /** Maps to our `errorMessage`. */
  message: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/** Error pattern: role="alert" row with an optional retry button. */
export function TableErrorState({
  colSpan,
  message,
  description,
  onRetry,
  retryLabel = "Retry",
}: TableErrorStateProps) {
  return (
    <TableMessageRow
      action={
        onRetry ? (
          <button className={BUTTON_CLASS} onClick={onRetry} type="button">
            {retryLabel}
          </button>
        ) : null
      }
      colSpan={colSpan}
      description={description}
      icon={<TriangleAlert aria-hidden="true" className="h-[var(--space-8)] w-[var(--space-8)]" />}
      title={message}
      tone="error"
    />
  );
}

/* -------------------------------- Pagination --------------------------------- */

export type TablePaginationLabels = {
  /** Defaults to `Showing {start}–{end} of {total}`. */
  showing?: (start: number, end: number, total: number) => string;
  previous?: string;
  next?: string;
  previousAriaLabel?: string;
  nextAriaLabel?: string;
  navAriaLabel?: string;
};

export interface TablePaginationProps {
  page: number;
  totalItems: number;
  /** Defaults to 25, matching our `ROWS_PER_PAGE`; pass `state.pageSize` when customized. */
  pageSize?: number;
  totalPages?: number;
  onPageChange: (page: number) => void;
  labels?: TablePaginationLabels;
  className?: string;
}

/** Caller-owned pagination, rendered after `<Table>` inside `<TableCard.Root>`. */
export function TablePagination({
  page,
  totalItems,
  pageSize = 25,
  totalPages: totalPagesProp,
  onPageChange,
  labels,
  className,
}: TablePaginationProps) {
  const totalPages = totalPagesProp ?? Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);
  const showing =
    labels?.showing?.(startItem, endItem, totalItems) ??
    `Showing ${startItem}–${endItem} of ${totalItems}`;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-[var(--space-4)] py-[var(--space-3)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${className ?? ""}`}
    >
      <span>{showing}</span>
      <nav aria-label={labels?.navAriaLabel ?? "Pagination"} className="flex items-center gap-[var(--space-2)]">
        <button
          aria-label={labels?.previousAriaLabel ?? labels?.previous ?? "Previous page"}
          className={BUTTON_CLASS}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          <ChevronLeft aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
          {labels?.previous ?? "Previous"}
        </button>
        <span aria-current="page" className="min-w-[var(--icon-target-size)] text-center font-semibold text-[color:var(--text-primary)]">
          {currentPage} / {totalPages}
        </span>
        <button
          aria-label={labels?.nextAriaLabel ?? labels?.next ?? "Next page"}
          className={BUTTON_CLASS}
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          {labels?.next ?? "Next"}
          <ChevronRight aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
        </button>
      </nav>
    </div>
  );
}
