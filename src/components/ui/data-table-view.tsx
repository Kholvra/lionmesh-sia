import type { Key } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { LOADING_ROW_COUNT, ROWS_PER_PAGE, nextTableSort } from "@/components/ui/data-table.types";
import type {
  DataTableColumn,
  DataTableProps,
  DataTableSelection,
  TableSort,
} from "@/components/ui/data-table.types";
import styles from "@/components/ui/data-table.module.css";

type DataTableViewProps<Row> = DataTableProps<Row> & {
  emptyMessage: string;
};

type TableHeadProps<Row> = {
  columns: readonly DataTableColumn<Row>[];
  sort: TableSort | null;
  onSort: (column: DataTableColumn<Row>) => void;
  selection?: DataTableSelection<Row>;
  selectedKeys: ReadonlySet<Key>;
  visibleKeys: readonly Key[];
};

function toggleSelectedKey<Row>(
  selection: DataTableSelection<Row>,
  selectedKeys: ReadonlySet<Key>,
  key: Key,
) {
  const next = new Set(selectedKeys);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  selection.onSelectionChange(Array.from(next));
}

function TableHead<Row>({
  columns,
  onSort,
  selectedKeys,
  selection,
  sort,
  visibleKeys,
}: TableHeadProps<Row>) {
  const selectedOnPage = visibleKeys.filter((key) => selectedKeys.has(key)).length;
  const allSelected = visibleKeys.length > 0 && selectedOnPage === visibleKeys.length;

  return (
    <thead className={styles.tableHead}>
      <tr>
        {selection ? (
          <th className={styles.selectCell} scope="col">
            <input
              aria-label="Pilih semua baris pada halaman ini"
              checked={allSelected}
              className={styles.selectCheckbox}
              disabled={visibleKeys.length === 0}
              onChange={() => {
                const next = new Set(selectedKeys);
                for (const key of visibleKeys) {
                  if (allSelected) {
                    next.delete(key);
                  } else {
                    next.add(key);
                  }
                }
                selection.onSelectionChange(Array.from(next));
              }}
              ref={(node) => {
                if (node) {
                  node.indeterminate = selectedOnPage > 0 && !allSelected;
                }
              }}
              type="checkbox"
            />
          </th>
        ) : null}
        {columns.map((column) => {
          const sorted = sort?.columnId === column.id;
          const ariaSort = sorted ? sort?.direction ?? "none" : "none";
          return (
            <th
              key={column.id}
              aria-sort={ariaSort}
              className={styles.tableHeaderCell}
              data-align={column.align ?? "left"}
              scope="col"
            >
              {column.sortValue ? (
                <button
                  aria-label={`Urutkan ${column.header} ${
                    sorted && sort?.direction === "ascending" ? "menurun" : "menaik"
                  }`}
                  className={styles.sortButton}
                  onClick={() => onSort(column)}
                  type="button"
                >
                  {column.header}
                  {sorted ? (
                    sort?.direction === "ascending" ? (
                      <ArrowUp
                        aria-hidden="true"
                        className={styles.sortIndicator}
                        size={16}
                      />
                    ) : (
                      <ArrowDown
                        aria-hidden="true"
                        className={styles.sortIndicator}
                        size={16}
                      />
                    )
                  ) : (
                    <ChevronsUpDown
                      aria-hidden="true"
                      className={styles.sortIndicator}
                      size={16}
                    />
                  )}
                </button>
              ) : (
                column.header
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

function LoadingBody<Row>({
  columns,
  selection,
}: Pick<TableHeadProps<Row>, "columns" | "selection">) {
  return (
    <tbody>
      {Array.from({ length: LOADING_ROW_COUNT }, (_, rowIndex) => (
        <tr aria-hidden="true" className={styles.tableRow} key={rowIndex}>
          {selection ? <td className={styles.selectCell} key="select" /> : null}
          {columns.map((column) => (
            <td
              className={styles.tableCell}
              data-align={column.align ?? "left"}
              key={`${column.id}-${rowIndex}`}
            >
              <span className={styles.skeleton} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

function MessageBody({
  columnCount,
  message,
  onRetry,
  role,
}: {
  columnCount: number;
  message: string;
  onRetry?: () => void;
  role: "alert" | "status";
}) {
  return (
    <tbody>
      <tr>
        <td className={styles.tableMessage} colSpan={columnCount}>
          <span className={styles.tableMessageContent} role={role}>
            {message}
            {onRetry ? (
              <button
                className={styles.messageRetry}
                onClick={onRetry}
                type="button"
              >
                Coba lagi
              </button>
            ) : null}
          </span>
        </td>
      </tr>
    </tbody>
  );
}

function TableRows<Row>({
  columns,
  rowKey,
  rows,
  selection,
  selectedKeys,
}: {
  columns: readonly DataTableColumn<Row>[];
  rowKey: (row: Row) => Key;
  rows: readonly Row[];
  selection?: DataTableSelection<Row>;
  selectedKeys: ReadonlySet<Key>;
}) {
  return (
    <tbody>
      {rows.map((row, rowIndex) => {
        const key = rowKey(row);
        const selected = selectedKeys.has(key);
        return (
          <tr
            aria-selected={selection ? selected : undefined}
            className={styles.tableRow}
            key={key}
          >
            {selection ? (
              <td className={`${styles.tableCell} ${styles.selectCell}`}>
                <input
                  aria-label={
                    selection.labelForRow?.(row) ?? `Pilih baris ${rowIndex + 1}`
                  }
                  checked={selected}
                  className={styles.selectCheckbox}
                  onChange={() => toggleSelectedKey(selection, selectedKeys, key)}
                  type="checkbox"
                />
              </td>
            ) : null}
            {columns.map((column) => (
              <td
                className={styles.tableCell}
                data-align={column.align ?? "left"}
                key={column.id}
              >
                {column.render(row)}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}

function TableBody<Row>({
  columns,
  emptyMessage,
  errorMessage,
  loading,
  onRetry,
  rowKey,
  rows,
  selection,
  selectedKeys,
}: {
  columns: readonly DataTableColumn<Row>[];
  emptyMessage: string;
  errorMessage?: string;
  loading: boolean;
  onRetry?: () => void;
  rowKey: (row: Row) => Key;
  rows: readonly Row[];
  selection?: DataTableSelection<Row>;
  selectedKeys: ReadonlySet<Key>;
}) {
  const columnCount = columns.length + (selection ? 1 : 0);

  if (loading) return <LoadingBody columns={columns} selection={selection} />;
  if (errorMessage !== undefined) {
    return (
      <MessageBody
        columnCount={columnCount}
        message={errorMessage}
        onRetry={onRetry}
        role="alert"
      />
    );
  }
  if (rows.length === 0) {
    return (
      <MessageBody
        columnCount={columnCount}
        message={emptyMessage}
        role="status"
      />
    );
  }

  return (
    <TableRows
      columns={columns}
      rowKey={rowKey}
      rows={rows}
      selection={selection}
      selectedKeys={selectedKeys}
    />
  );
}

function TablePagination({
  currentPage,
  endItem,
  onPageChange,
  startItem,
  totalItems,
  totalPages,
}: {
  currentPage: number;
  endItem: number;
  onPageChange: (page: number) => void;
  startItem: number;
  totalItems: number;
  totalPages: number;
}) {
  return (
    <div className={styles.pagination}>
      <span>
        Menampilkan {startItem}–{endItem} dari {totalItems}
      </span>
      <nav aria-label="Navigasi halaman" className={styles.paginationControls}>
        <button
          aria-label="Halaman sebelumnya"
          className={styles.paginationButton}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          Sebelumnya
        </button>
        <span aria-current="page" className={styles.currentPage}>
          {currentPage} / {totalPages}
        </span>
        <button
          aria-label="Halaman berikutnya"
          className={styles.paginationButton}
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          Berikutnya
        </button>
      </nav>
    </div>
  );
}

export function DataTableView<Row>({
  caption,
  columns,
  emptyMessage,
  errorMessage,
  loading = false,
  onPageChange,
  onRetry,
  onSortChange,
  page,
  rowKey,
  rows,
  selectable,
  sort,
  totalItems,
  variant = "default",
}: DataTableViewProps<Row>) {
  const pageRows = rows.slice(0, ROWS_PER_PAGE);
  const visibleKeys = selectable ? pageRows.map((row) => rowKey(row)) : [];
  const selectedKeys = new Set<Key>(selectable?.selectedKeys ?? []);
  const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * ROWS_PER_PAGE + 1;
  const endItem = Math.min(currentPage * ROWS_PER_PAGE, totalItems);
  const showStateRow = loading || errorMessage !== undefined || rows.length === 0;

  function changeSort(column: DataTableColumn<Row>) {
    onSortChange(nextTableSort(column.id, sort));
  }

  return (
    <div
      className={styles.dataTable}
      data-variant={variant === "compact" ? "compact" : undefined}
    >
      <div className={styles.tableViewport}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>{caption}</caption>
          <TableHead
            columns={columns}
            onSort={changeSort}
            selectedKeys={selectedKeys}
            selection={selectable}
            sort={sort}
            visibleKeys={visibleKeys}
          />
          <TableBody
            columns={columns}
            emptyMessage={emptyMessage}
            errorMessage={errorMessage}
            loading={loading}
            onRetry={onRetry}
            rowKey={rowKey}
            rows={pageRows}
            selectedKeys={selectedKeys}
            selection={selectable}
          />
        </table>
      </div>
      {!showStateRow && totalItems > 0 ? (
        <TablePagination
          currentPage={currentPage}
          endItem={endItem}
          onPageChange={onPageChange}
          startItem={startItem}
          totalItems={totalItems}
          totalPages={totalPages}
        />
      ) : null}
    </div>
  );
}
