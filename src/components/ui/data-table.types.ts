import type { Key, ReactNode } from "react";

export const ROWS_PER_PAGE = 25;
export const LOADING_ROW_COUNT = 5;

export type TableSort = {
  columnId: string;
  direction: "ascending" | "descending";
};

/** Advances ascending → descending → ascending for the clicked column. */
export function nextTableSort(
  columnId: string,
  currentSort: TableSort | null,
): TableSort {
  const direction =
    currentSort?.columnId === columnId && currentSort.direction === "ascending"
      ? "descending"
      : "ascending";
  return { columnId, direction };
}

export type DataTableColumn<Row> = {
  /** Stable identifier; also the target of a sort click. */
  id: string;
  header: string;
  /** Cell content. Action links are ordinary columns and may use `align: "right"`. */
  render: (row: Row) => ReactNode;
  /** Presence makes the header sortable; sorting itself stays with the parent. */
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
};

/** Optional card header rendered above the table, inside the same card. */
export type DataTableHeader = {
  title: string;
  /** Compact neutral badge rendered inside the heading label. */
  count?: string;
  description?: string;
  actions?: ReactNode;
  /** Heading level relative to the surrounding page; defaults to 2. */
  level?: 2 | 3;
};
export type DataTableVariant = "default" | "compact";

/**
 * Controlled selection. Keys come from `rowKey`; the header checkbox selects
 * only the rows on the current page. The parent owns the selected-key list.
 */
export type DataTableSelection<Row> = {
  selectedKeys: readonly Key[];
  onSelectionChange: (selectedKeys: readonly Key[]) => void;
  /** Accessible name of one row checkbox, e.g. `Pilih ${row.nomor}`. */
  labelForRow?: (row: Row) => string;
};

/** Interactive callbacks stay in a client-owned module graph. */
export type DataTableProps<Row> = {
  /** Screen-reader name announced for the table. */
  caption: string;
  columns: readonly DataTableColumn<Row>[];
  /** Only the current page's rows are rendered. */
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  page: number;
  sort: TableSort | null;
  totalItems: number;
  /** Shows the built-in skeleton message row instead of data rows. */
  loading?: boolean;
  /** Built-in `role="status"` message row when there are no rows. */
  emptyMessage?: string;
  /** Built-in `role="alert"` message row, with a retry button when `onRetry` is set. */
  errorMessage?: string;
  onRetry?: () => void;
  onPageChange: (page: number) => void;
  onSortChange: (sort: TableSort) => void;
  /** `compact` renders 40px rows; `default` keeps the 48px row height. */
  variant?: DataTableVariant;
  /** Adds a leading checkbox column and `aria-selected` on selected rows. */
  selectable?: DataTableSelection<Row>;
  /** Replaces a screen-owned heading with a card-level header above the table. */
  tableHeader?: DataTableHeader;
};
