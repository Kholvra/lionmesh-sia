import type { Key } from "react";
import { ChevronUp, ChevronsUpDown } from "lucide-react";

import { LOADING_ROW_COUNT, ROWS_PER_PAGE, nextTableSort } from "@/components/ui/data-table.types";
import type {
  DataTableColumn,
  DataTableHeader,
  DataTableProps,
  DataTableSelection,
  TableSort,
} from "@/components/ui/data-table.types";
import { StatusBadge } from "@/components/ui/status-badge";
import styles from "@/components/ui/data-table.module.css";

const DATA_TABLE_CLASS = "min-w-0 max-w-full";
const SELECT_CELL_CLASS = "w-[var(--space-10)] px-[var(--space-3)]! text-center";
const SELECT_CHECKBOX_CLASS = "m-0 h-[var(--space-4)] w-[var(--space-4)] cursor-pointer accent-[var(--brand-500)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)] disabled:cursor-not-allowed";
const SORT_BUTTON_CLASS = [
  "inline-flex min-h-[var(--control-height)] items-center gap-[var(--space-1)]",
  "-m-[var(--space-2)] px-[var(--space-2)] py-0",
  "cursor-pointer rounded-[var(--radius-sm)] border-0 bg-transparent text-inherit",
  "[font:inherit] [letter-spacing:inherit] [text-align:inherit] [text-transform:inherit]",
  "transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:bg-[var(--ink-100)] hover:text-[color:var(--text-primary)]",
].join(" ");
const SORT_INDICATOR_CLASS = "flex-none text-[color:var(--text-primary)] transition-transform duration-[var(--motion-fast)] ease-out";
const SORT_ASC_CLASS = "[transform:rotate(0deg)]";
const SORT_DESC_CLASS = "[transform:rotate(180deg)]";
const TABLE_ROW_CLASS = "hover:bg-[var(--bg-subtle)] aria-selected:bg-[var(--bg-subtle)]";
const SKELETON_CLASS = "block h-[var(--space-3)] w-[70%] rounded-[var(--radius-full)] bg-[var(--ink-100)]";
const TABLE_MESSAGE_CLASS = "px-[var(--space-4)] py-[var(--space-8)] text-center text-[color:var(--text-secondary)]";
const TABLE_MESSAGE_CONTENT_CLASS = "inline-flex items-center justify-center gap-[var(--space-3)]";
const RETRY_CLASS = [
  "inline-flex min-h-[var(--button-sm-height)] items-center justify-center gap-[var(--space-2)] px-[var(--space-3)] rounded-[var(--radius-md)] cursor-pointer text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)] no-underline transition-[background-color,border-color] duration-[var(--motion-fast)] ease-out disabled:opacity-70 aria-busy:cursor-wait",
  "border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--bg-subtle)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "disabled:cursor-not-allowed!",
].join(" ");
const PAGINATION_CLASS = "flex flex-wrap items-center justify-between gap-[var(--space-4)] py-[var(--space-3)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]";
const PAGINATION_CONTROLS_CLASS = "flex items-center gap-[var(--space-2)]";
const PAGINATION_BUTTON_CLASS = [
  "min-h-[var(--button-sm-height)] px-[var(--space-3)]",
  "rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)]",
  "bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]",
  "cursor-pointer transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:not-disabled:bg-[var(--bg-subtle)]",
  "disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--ink-300)] disabled:opacity-70",
].join(" ");
const CURRENT_PAGE_CLASS = "min-w-[var(--icon-target-size)] text-center text-[color:var(--text-primary)] font-semibold";

const TABLE_CARD_CLASS = "overflow-hidden rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";
const TABLE_HEADER_CLASS = "grid gap-[var(--space-1)] p-[var(--space-5)]";
const TABLE_HEADER_ROW_CLASS = "flex flex-wrap items-center justify-between gap-[var(--space-3)]";
const TABLE_HEADER_TITLE_CLASS = "m-0 flex flex-wrap items-center gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]";
const TABLE_HEADER_DESCRIPTION_CLASS = "m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";
const TABLE_HEADER_ACTIONS_CLASS = "flex flex-wrap items-center justify-end gap-[var(--space-2)]";
const TABLE_HEADER_DIVIDER_CLASS = "border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]";
const VIEWPORT_IN_CARD_CLASS = "w-full min-w-0 max-w-full overflow-x-auto";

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
          <th className={SELECT_CELL_CLASS} scope="col">
            <input
              aria-label="Pilih semua baris pada halaman ini"
              checked={allSelected}
              className={SELECT_CHECKBOX_CLASS}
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
                  className={`${SORT_BUTTON_CLASS} ${styles.sortButton}`}
                  onClick={() => onSort(column)}
                  type="button"
                >
                  {column.header}
                  {sorted ? (
                    <ChevronUp
                      aria-hidden="true"
                      className={`${SORT_INDICATOR_CLASS} ${styles.sortIndicator} ${sort?.direction === "ascending" ? SORT_ASC_CLASS : SORT_DESC_CLASS}`}
                      size={16}
                    />
                  ) : (
                    <ChevronsUpDown
                      aria-hidden="true"
                      className={`${SORT_INDICATOR_CLASS} ${styles.sortIndicator}`}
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
        <tr aria-hidden="true" className={`${TABLE_ROW_CLASS} ${styles.tableRow}`} key={rowIndex}>
          {selection ? <td className={SELECT_CELL_CLASS} key="select" /> : null}
          {columns.map((column) => (
            <td
              className={styles.tableCell}
              data-align={column.align ?? "left"}
              key={`${column.id}-${rowIndex}`}
            >
              <span className={SKELETON_CLASS} />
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
        <td className={TABLE_MESSAGE_CLASS} colSpan={columnCount}>
          <span className={TABLE_MESSAGE_CONTENT_CLASS} role={role}>
            {message}
            {onRetry ? (
              <button
                className={RETRY_CLASS}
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
            className={`${TABLE_ROW_CLASS} ${styles.tableRow}`}
            key={key}
          >
            {selection ? (
              <td className={`${styles.tableCell} ${SELECT_CELL_CLASS}`}>
                <input
                  aria-label={
                    selection.labelForRow?.(row) ?? `Pilih baris ${rowIndex + 1}`
                  }
                  checked={selected}
                  className={SELECT_CHECKBOX_CLASS}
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
    <div className={PAGINATION_CLASS}>
      <span>
        Menampilkan {startItem}–{endItem} dari {totalItems}
      </span>
      <nav aria-label="Navigasi halaman" className={PAGINATION_CONTROLS_CLASS}>
        <button
          aria-label="Halaman sebelumnya"
          className={`${PAGINATION_BUTTON_CLASS} ${styles.paginationButton}`}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          Sebelumnya
        </button>
        <span aria-current="page" className={CURRENT_PAGE_CLASS}>
          {currentPage} / {totalPages}
        </span>
        <button
          aria-label="Halaman berikutnya"
          className={`${PAGINATION_BUTTON_CLASS} ${styles.paginationButton}`}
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

function TableCardHeader({ actions, count, description, level = 2, title }: DataTableHeader) {
  const heading = (
    <>
      {title}
      {count ? (
        <StatusBadge
          status={count}
          statuses={[{ value: count, label: count, tone: "neutral" }]}
          variant="compact"
        />
      ) : null}
    </>
  );

  return (
    <header className={TABLE_HEADER_CLASS}>
      <div className={TABLE_HEADER_ROW_CLASS}>
        {level === 3 ? (
          <h3 className={TABLE_HEADER_TITLE_CLASS}>{heading}</h3>
        ) : (
          <h2 className={TABLE_HEADER_TITLE_CLASS}>{heading}</h2>
        )}
        {actions ? (
          <div className={TABLE_HEADER_ACTIONS_CLASS}>{actions}</div>
        ) : null}
      </div>
      {description ? (
        <p className={TABLE_HEADER_DESCRIPTION_CLASS}>{description}</p>
      ) : null}
    </header>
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
  tableHeader,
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

  const table = (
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
  );

  return (
    <div
      className={DATA_TABLE_CLASS}
      data-variant={variant === "compact" ? "compact" : undefined}
    >
      {tableHeader ? (
        <div className={TABLE_CARD_CLASS}>
          <TableCardHeader {...tableHeader} />
          <div className={`${VIEWPORT_IN_CARD_CLASS} ${TABLE_HEADER_DIVIDER_CLASS}`}>
            {table}
          </div>
        </div>
      ) : (
        <div className={styles.tableViewport}>{table}</div>
      )}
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
