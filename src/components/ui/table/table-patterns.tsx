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
 * Rewire list (vanilla rule: upstream verbatim except colors):
 *   - @untitledui/icons -> lucide-react; Untitled UI EmptyState/Pagination primitives -> native
 *     <tr>/<td>/<nav> markup using the same compound slots.
 *   - Colors only -> globals.css v2 tokens. Spacing/type/radius/shadow/motion stay at
 *     upstream literals (gap-0.5, h-18 rows, duration-100, rounded-lg, ring-1, ...).
 *   - Focus rings use the upstream recipes recolored to our tokens.
 *   - English default labels with a `labels` override slot for localized callers.
 */

import type { ReactNode, TdHTMLAttributes } from "react";
import { ChevronLeft, ChevronRight, SearchX, TriangleAlert } from "lucide-react";

import type { TableSelectionMode, TableSize } from "./table";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

/* Upstream focus recipes, colors mapped to v2 tokens. */
const BUTTON_FOCUS_CLASS =
  "outline-[color:var(--border-focus)] focus-visible:outline-2 focus-visible:outline-offset-2";
const ROW_CLASS = "px-8 py-10 text-center text-[color:var(--text-secondary)]";
const BUTTON_CLASS = [
  "group relative inline-flex h-8 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium",
  "bg-[var(--bg-surface)] text-[color:var(--text-secondary)] shadow-[var(--shadow-sm)] ring-1 ring-inset ring-[color:var(--border-subtle)]",
  "transition duration-100 ease-linear hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
  BUTTON_FOCUS_CLASS,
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
  const padding = size === "sm" ? "px-5 py-3" : "px-6 py-4";
  const height = size === "sm" ? "h-14" : "h-18";

  return Array.from({ length: rows }, (_, rowIndex) => (
    <tr aria-hidden="true" key={rowIndex}>
      {selectionMode !== "none" ? <td className={`${padding} ${height}`} /> : null}
      {Array.from({ length: columnCount }, (_, columnIndex) => (
        <td className={`${padding} ${height}`} key={columnIndex}>
          <span className="block h-3 w-12 rounded-full bg-[var(--ink-100)]" />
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
      <td {...props} className={cn(ROW_CLASS, className)} colSpan={colSpan}>
        <span
          className="inline-flex flex-col items-center justify-center gap-4"
          role={tone === "error" ? "alert" : "status"}
        >
          <span className="flex flex-col items-center gap-3">
            {icon ? (
              <span
                aria-hidden="true"
                className="flex items-center justify-center rounded-full bg-[var(--bg-subtle)] p-3 text-[color:var(--text-muted)]"
              >
                {icon}
              </span>
            ) : null}
            <span className="text-md font-semibold text-[color:var(--text-primary)]">
              {title}
            </span>
            {description ? (
              <span className="text-sm text-[color:var(--text-secondary)]">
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
      icon={<SearchX aria-hidden="true" className="size-8" />}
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
      icon={<TriangleAlert aria-hidden="true" className="size-8" />}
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
      className={cn("flex flex-wrap items-center justify-between gap-4 px-4 md:px-6 py-3 text-sm text-[color:var(--text-secondary)]", className)}
    >
      <span>{showing}</span>
      <nav aria-label={labels?.navAriaLabel ?? "Pagination"} className="flex items-center gap-2">
        <button
          aria-label={labels?.previousAriaLabel ?? labels?.previous ?? "Previous page"}
          className={BUTTON_CLASS}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          {labels?.previous ?? "Previous"}
        </button>
        <span aria-current="page" className="min-w-11 text-center font-semibold text-[color:var(--text-primary)]">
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
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </nav>
    </div>
  );
}
