"use client";

/*
 * Provenance — adopted component family: table (core compound)
 * Source project: Untitled UI React (free / open source)
 * Source file: https://github.com/untitleduico/react/blob/main/components/application/table/table.tsx
 *   (byte-identical output from `npx untitledui@latest add table -t application`)
 * Docs / API: https://untitledui.com/react/components/tables
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Rewire list (vanilla rule: upstream verbatim except colors):
 *   - react-aria-components primitives -> native semantic <table> parts with caller-owned
 *     selection/sort state (react-aria-components is not a project dependency). This is the
 *     one structural re-platforming retained from the original adoption; prop names, compound
 *     shape and the caller-owned state API are preserved (additive only).
 *   - Colors only -> globals.css v2 tokens. Spacing/type/radius/shadow/motion stay at
 *     upstream literals (h-14/h-18 rows, h-9/h-11 header, gap-0.5, ring-1, rounded-xl, ...).
 *   - Focus rings use the upstream recipes (glow ring on head/button, outline on row/cell),
 *     recolored to our tokens; no flat 2px outline restyle.
 *   - @untitledui/icons -> lucide-react; @/utils/cx -> local cx helper.
 *   - Sort chevron (ChevronUp/ChevronsUpDown + rotate + animate-sort-in) kept deliberately
 *     under a separate tech-lead approval: the only non-color visual deviation here.
 *   - Additive props kept: align/id passthrough, level on TableCard.Header, selectionLabel,
 *     className render callbacks, DOM props on every part. Not adopted: TableRowActionsDropdown.
 */

import type {
  ComponentPropsWithRef,
  HTMLAttributes,
  Key,
  ReactNode,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";
import {
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Check, ChevronUp, ChevronsUpDown, CircleHelp, Minus } from "lucide-react";
import { clsx, type ClassValue as ClsxClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export type TableSize = "sm" | "md";
export type TableSortDirection = "ascending" | "descending";
export type TableSortDescriptor = { column: Key; direction: TableSortDirection };
/** Mirrors React Aria's `Selection`: either every row, or an explicit key set. */
export type TableSelection = "all" | Set<Key>;
export type TableSelectionMode = "none" | "single" | "multiple";
export type TableSelectionBehavior = "toggle" | "replace";

export type TableColumnState = {
  allowsSorting: boolean;
  sortDirection: TableSortDirection | null;
  isRowHeader: boolean;
};
export type TableRowState = { isSelected: boolean };
export type TableRenderState = {
  size: TableSize;
  selectionMode: TableSelectionMode;
  selectionBehavior: TableSelectionBehavior;
  selectedKeys: TableSelection;
  sortDescriptor: TableSortDescriptor | null;
};

type ClassValue<State> = string | ((state: State) => string) | undefined;

function cx(...inputs: ClsxClassValue[]): string {
  return twMerge(clsx(...inputs));
}

function classFor<State>(value: ClassValue<State>, state: State): string | undefined {
  return typeof value === "function" ? value(state) : value;
}

/** Upstream density literals in px: h-9/h-11 header, h-14/h-18 rows, px-5/px-6 cells. */
const SIZE_CLASSES: Record<
  TableSize,
  { head: string; row: string; x: string; y: string; selectHead: string; selectCell: string }
> = {
  sm: {
    head: "h-9",
    row: "h-14",
    x: "px-5",
    y: "py-3",
    selectHead: "w-9 md:pl-5",
    selectCell: "md:pl-5",
  },
  md: {
    head: "h-11",
    row: "h-18",
    x: "px-6",
    y: "py-4",
    selectHead: "w-11 md:pl-6",
    selectCell: "md:pl-6",
  },
};

/* Upstream focus recipes, colors mapped to v2 tokens (no flat outline restyle). */
const FOCUS_RING_CLASS =
  "outline-hidden focus-visible:z-[1] focus-visible:ring-2 focus-visible:ring-[color:var(--border-focus)] focus-visible:ring-offset-[color:var(--bg-surface)] focus-visible:ring-inset";
const OUTLINE_FOCUS_CLASS =
  "outline-[color:var(--border-focus)] focus-visible:outline-2 focus-visible:-outline-offset-2";
const SELECT_CHECKBOX_CLASS = cx(
  "m-0 size-4 cursor-pointer accent-[var(--brand-500)]",
  FOCUS_RING_CLASS,
  "disabled:cursor-not-allowed",
);
// Custom checkbox so the tick uses the on-brand token instead of the browser's
// contrast-driven mark; radios keep the native appearance.
const SELECT_CUSTOM_CHECKBOX_CLASS = cx(
  "m-0 size-4 shrink-0 cursor-pointer appearance-none rounded-[var(--radius-sm)]",
  "border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] bg-[var(--bg-surface)]",
  "checked:border-[var(--brand-500)] checked:bg-[var(--brand-500)]",
  FOCUS_RING_CLASS,
  "disabled:cursor-not-allowed",
);
const ROW_BORDER_CLASS =
  "[&>td]:after:pointer-events-none [&>td]:after:absolute [&>td]:after:inset-x-0 [&>td]:after:bottom-0 [&>td]:after:h-px [&>td]:after:w-full [&>td]:after:bg-[var(--border-subtle)] last:[&>td]:after:hidden [&>td]:focus-visible:after:opacity-0 focus-visible:[&>td]:after:opacity-0";
const HEAD_BORDER_CLASS =
  "[&>tr>th]:after:pointer-events-none [&>tr>th]:after:absolute [&>tr>th]:after:inset-x-0 [&>tr>th]:after:bottom-0 [&>tr>th]:after:h-px [&>tr>th]:after:bg-[var(--border-subtle)] [&>tr>th]:focus-visible:after:bg-transparent";

/* TableCard.Root owns density; a nested Table inherits it (card wins over Table size). */
const CardSizeContext = createContext<TableSize | null>(null);

type TableContextValue = {
  size: TableSize;
  selectionMode: TableSelectionMode;
  selectionBehavior: TableSelectionBehavior;
  selectedKeys: TableSelection;
  rowKeys: readonly Key[];
  registerRowKey: (key: Key) => () => void;
  setSelectedKeys: (next: TableSelection) => void;
  sortDescriptor: TableSortDescriptor | null;
  setSortDescriptor: (next: TableSortDescriptor) => void;
};

const TableContext = createContext<TableContextValue | null>(null);

function useTableContext(part: string): TableContextValue {
  const context = useContext(TableContext);
  if (!context) {
    throw new Error(`${part} must be rendered inside <Table>.`);
  }
  return context;
}

function normalizeSelection(value: "all" | Iterable<Key> | undefined): TableSelection {
  return value === "all" ? "all" : new Set<Key>(value ?? []);
}

function toggleKey(
  selection: TableSelection,
  keys: readonly Key[],
  key: Key,
  mode: TableSelectionMode,
): TableSelection {
  if (selection === "all") {
    const next = new Set<Key>(keys);
    next.delete(key);
    return next;
  }
  const next = new Set(selection);
  if (mode === "single" && !next.has(key)) {
    return new Set<Key>([key]);
  }
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  return next;
}

function toggleAll(selection: TableSelection, keys: readonly Key[]): TableSelection {
  const allSelected =
    selection === "all" || (keys.length > 0 && keys.every((key) => selection.has(key)));
  return allSelected ? new Set<Key>() : new Set<Key>(keys);
}

function SelectionCheckbox({
  checked,
  indeterminate = false,
  label,
  onChange,
  disabled = false,
  inputType = "checkbox",
}: {
  checked: boolean;
  indeterminate?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  inputType?: "checkbox" | "radio";
}) {
  const isCheckbox = inputType === "checkbox";

  return (
    <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
      <input
        aria-label={label}
        checked={checked}
        className={isCheckbox ? SELECT_CUSTOM_CHECKBOX_CLASS : SELECT_CHECKBOX_CLASS}
        disabled={disabled}
        name={inputType === "radio" ? "table-row-selection" : undefined}
        onChange={(event) => onChange(event.target.checked)}
        ref={(node) => {
          if (node) {
            node.indeterminate = indeterminate;
          }
        }}
        type={inputType}
      />
      {isCheckbox && checked ? (
        <Check
          aria-hidden="true"
          className="pointer-events-none absolute size-3 text-[color:var(--text-on-brand)]"
        />
      ) : null}
      {isCheckbox && indeterminate ? (
        <Minus
          aria-hidden="true"
          className="pointer-events-none absolute size-3 text-[color:var(--text-on-brand)]"
        />
      ) : null}
    </span>
  );
}

/* ---------------------------------- TableCard --------------------------------- */

export interface TableCardRootProps extends HTMLAttributes<HTMLDivElement> {
  /** Density inherited by every descendant header, row and cell. */
  size?: TableSize;
}

export function TableCardRoot({
  children,
  className,
  size = "md",
  ...props
}: TableCardRootProps) {
  return (
    <CardSizeContext.Provider value={size}>
      <div
        {...props}
        className={cx(
          "min-w-0 w-full max-w-full overflow-hidden rounded-xl bg-[var(--bg-surface)] shadow-card",
          className,
        )}
      >
        {children}
      </div>
    </CardSizeContext.Provider>
  );
}
TableCardRoot.displayName = "TableCard.Root";

export interface TableCardHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** The title of the table card header. */
  title: string;
  /** A badge next to the title; strings/numbers get our neutral badge treatment. */
  badge?: ReactNode;
  /** Supporting copy under the title. */
  description?: string;
  /** Trailing slot for search, filters or an overflow menu. */
  contentTrailing?: ReactNode;
  /** Heading level, defaults to 2. Additive prop for our `tableHeader.level`. */
  level?: 2 | 3;
  className?: string;
}

export function TableCardHeader({
  title,
  badge,
  description,
  contentTrailing,
  level = 2,
  className,
  ...props
}: TableCardHeaderProps) {
  const size = useContext(CardSizeContext) ?? "md";

  return (
    <div
      {...props}
      className={cx(
        "relative flex flex-col items-start gap-4 border-b border-[color:var(--border-subtle)] bg-[var(--bg-surface)] px-4 md:flex-row md:items-center",
        size === "sm" ? "py-4 md:px-5" : "py-5 md:px-6",
        className,
      )}
    >
      <div className="flex flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          {level === 3 ? (
            <h3 className="text-md font-semibold text-[color:var(--text-primary)]">{title}</h3>
          ) : (
            <h2 className="text-md font-semibold text-[color:var(--text-primary)]">{title}</h2>
          )}
          {badge ? (
            isValidElement(badge) ? (
              badge
            ) : (
              <span className="size-max flex items-center whitespace-nowrap rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-medium text-[color:var(--text-secondary)] shadow-[var(--shadow-sm)] ring-1 ring-inset ring-[color:var(--border-subtle)]">
                {badge}
              </span>
            )
          ) : null}
        </div>
        {description ? (
          <p className="text-sm text-[color:var(--text-secondary)]">{description}</p>
        ) : null}
      </div>
      {contentTrailing}
    </div>
  );
}
TableCardHeader.displayName = "TableCard.Header";

/* ----------------------------------- Table ----------------------------------- */

export interface TableProps
  extends Omit<ComponentPropsWithRef<"table">, "children" | "className"> {
  children: ReactNode;
  className?: ClassValue<TableRenderState>;
  /** Density; a wrapping TableCard.Root takes precedence. */
  size?: TableSize;
  selectionMode?: TableSelectionMode;
  selectionBehavior?: TableSelectionBehavior;
  /** Controlled selection; `"all"` is a visual state over registered row ids. */
  selectedKeys?: "all" | Iterable<Key>;
  defaultSelectedKeys?: "all" | Iterable<Key>;
  onSelectionChange?: (keys: TableSelection) => void;
  /** Controlled sort; hold this in caller state (same contract as React Aria). */
  sortDescriptor?: TableSortDescriptor | null;
  defaultSortDescriptor?: TableSortDescriptor | null;
  onSortChange?: (descriptor: TableSortDescriptor) => void;
}

export function TableRoot({
  children,
  className,
  size = "md",
  selectionMode = "none",
  selectionBehavior = "toggle",
  selectedKeys: selectedKeysProp,
  defaultSelectedKeys,
  onSelectionChange,
  sortDescriptor: sortDescriptorProp,
  defaultSortDescriptor,
  onSortChange,
  ...props
}: TableProps) {
  const cardSize = useContext(CardSizeContext);
  const effectiveSize = cardSize ?? size;

  const controlledSelection = useMemo(
    () =>
      selectedKeysProp === undefined
        ? undefined
        : normalizeSelection(selectedKeysProp),
    [selectedKeysProp],
  );
  const [internalSelection, setInternalSelection] = useState<TableSelection>(() =>
    normalizeSelection(defaultSelectedKeys),
  );
  const selectedKeys = controlledSelection ?? internalSelection;

  const setSelectedKeys = useCallback(
    (next: TableSelection) => {
      if (controlledSelection === undefined) {
        setInternalSelection(next);
      }
      onSelectionChange?.(next);
    },
    [controlledSelection, onSelectionChange],
  );

  const [internalSort, setInternalSort] = useState<TableSortDescriptor | null>(
    sortDescriptorProp ?? defaultSortDescriptor ?? null,
  );
  const sortDescriptor = sortDescriptorProp === undefined ? internalSort : sortDescriptorProp;
  const setSortDescriptor = useCallback(
    (next: TableSortDescriptor) => {
      if (sortDescriptorProp === undefined) {
        setInternalSort(next);
      }
      onSortChange?.(next);
    },
    [onSortChange, sortDescriptorProp],
  );

  // Row ids register on mount so the header checkbox can select the rendered page.
  const [rowKeys, setRowKeys] = useState<Key[]>([]);
  const registerRowKey = useCallback((key: Key) => {
    setRowKeys((previous) => (previous.includes(key) ? previous : [...previous, key]));
    return () => setRowKeys((previous) => previous.filter((item) => item !== key));
  }, []);

  const renderState: TableRenderState = {
    size: effectiveSize,
    selectionMode,
    selectionBehavior,
    selectedKeys,
    sortDescriptor,
  };

  return (
    <TableContext.Provider
      value={{
        size: effectiveSize,
        selectionMode,
        selectionBehavior,
        selectedKeys,
        rowKeys,
        registerRowKey,
        setSelectedKeys,
        sortDescriptor,
        setSortDescriptor,
      }}
    >
      <div className="min-w-0 max-w-full overflow-x-auto">
        <table
          {...props}
          className={cx("w-full overflow-x-hidden", classFor(className, renderState))}
        >
          {children}
        </table>
      </div>
    </TableContext.Provider>
  );
}
TableRoot.displayName = "Table";

export interface TableHeaderProps<T extends object = object>
  extends Omit<ComponentPropsWithRef<"thead">, "children" | "className"> {
  /** Collection passed to the children render function (React Aria's `columns`). */
  columns?: readonly T[];
  children?: ReactNode | ((column: T) => ReactNode);
  className?: ClassValue<TableRenderState>;
  /** Hairline under the header row. */
  bordered?: boolean;
  /** Overrides the density inherited from the card/table for the header row only. */
  size?: TableSize;
  /** Accessible name of the header select-all checkbox. */
  selectAllLabel?: string;
}

export function TableHeader<T extends object = object>({
  columns,
  children,
  className,
  bordered = true,
  size: sizeProp,
  selectAllLabel = "Select all rows",
  ...props
}: TableHeaderProps<T>) {
  const context = useTableContext("Table.Header");
  const size = sizeProp ?? context.size;
  const keys = context.rowKeys;
  const resolved = context.selectedKeys === "all" ? new Set<Key>(keys) : context.selectedKeys;
  const selectedOnPage = keys.filter((key) => resolved.has(key)).length;
  const allSelected =
    context.selectedKeys === "all" || (keys.length > 0 && selectedOnPage === keys.length);

  return (
    <thead
      {...props}
      className={cx(
        "relative bg-[var(--bg-subtle)]",
        SIZE_CLASSES[size].head,
        bordered && HEAD_BORDER_CLASS,
        classFor(className, {
          size,
          selectionMode: context.selectionMode,
          selectionBehavior: context.selectionBehavior,
          selectedKeys: context.selectedKeys,
          sortDescriptor: context.sortDescriptor,
        }),
      )}
    >
      <tr>
        {context.selectionBehavior === "toggle" && context.selectionMode !== "none" ? (
          <th
            className={cx("relative py-2 pr-0 pl-4", SIZE_CLASSES[size].selectHead)}
            scope="col"
          >
            {context.selectionMode === "multiple" ? (
              <div className="flex items-start">
                <SelectionCheckbox
                  checked={allSelected}
                  disabled={keys.length === 0}
                  indeterminate={selectedOnPage > 0 && !allSelected}
                  label={selectAllLabel}
                  onChange={() => context.setSelectedKeys(toggleAll(context.selectedKeys, keys))}
                />
              </div>
            ) : null}
          </th>
        ) : null}
        {typeof children === "function"
          ? columns?.map((column) => children(column) as ReactNode)
          : children}
      </tr>
    </thead>
  );
}
TableHeader.displayName = "Table.Header";

export interface TableHeadProps
  extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "children" | "className" | "id"> {
  /** Column id; used as the sort descriptor's `column`. */
  id?: Key;
  /** Column heading text, rendered before children. */
  label?: string;
  /** Help text shown next to the heading with a native tooltip. */
  tooltip?: string;
  allowsSorting?: boolean;
  isRowHeader?: boolean;
  children?: ReactNode | ((state: TableColumnState) => ReactNode);
  className?: ClassValue<TableColumnState>;
  size?: TableSize;
  /** Aligns the heading; mirrors our `DataTableColumn.align`. */
  align?: "left" | "right";
  /** Accessible name for the sort button. */
  sortLabel?: string;
}

export function TableHead({
  id,
  label,
  tooltip,
  allowsSorting = false,
  isRowHeader = false,
  children,
  className,
  size: sizeProp,
  align = "left",
  sortLabel,
  ...props
}: TableHeadProps) {
  const context = useTableContext("Table.Head");
  const size = sizeProp ?? context.size;
  const columnKey = id ?? label ?? "";
  const sortDirection =
    context.sortDescriptor?.column === columnKey ? context.sortDescriptor.direction : null;
  const columnState: TableColumnState = {
    allowsSorting,
    sortDirection,
    isRowHeader,
  };
  const headingContent = (
    <span className={cx("flex items-center gap-1", align === "right" && "justify-end")}>
      {label ? (
        <span className="text-xs font-semibold whitespace-nowrap text-[color:var(--text-muted)]">
          {label}
        </span>
      ) : null}
      {typeof children === "function" ? children(columnState) : children}
    </span>
  );

  return (
    <th
      {...props}
      aria-sort={allowsSorting ? (sortDirection ?? "none") : undefined}
      className={cx(
        "relative p-0 py-2",
        FOCUS_RING_CLASS,
        SIZE_CLASSES[size].x,
        context.selectionBehavior === "toggle" && context.selectionMode !== "none" && "nth-2:pl-3",
        allowsSorting && "cursor-pointer",
        align === "right" && "text-end",
        classFor(className, columnState),
      )}
      data-align={align}
      scope={isRowHeader ? "row" : "col"}
    >
      <span className="flex items-center gap-1">
        {allowsSorting ? (
          <button
            aria-label={sortLabel ?? `Sort by ${label ?? String(columnKey)}`}
            className={cx(
              "inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-inherit",
              "[font:inherit] [letter-spacing:inherit] [text-align:inherit] [text-transform:inherit]",
              FOCUS_RING_CLASS,
            )}
            onClick={() =>
              context.setSortDescriptor({
                column: columnKey,
                direction: sortDirection === "ascending" ? "descending" : "ascending",
              })
            }
            type="button"
          >
            {headingContent}
            {sortDirection ? (
              <ChevronUp
                aria-hidden="true"
                className={cx(
                  "h-[var(--space-4)] w-[var(--space-4)] flex-none text-[color:var(--text-muted)] transition-transform duration-[var(--motion-fast)] ease-out animate-sort-in",
                  sortDirection === "descending" && "rotate-180",
                )}
              />
            ) : (
              <ChevronsUpDown
                aria-hidden="true"
                className="h-[var(--space-4)] w-[var(--space-4)] flex-none text-[color:var(--text-muted)] animate-sort-in"
              />
            )}
          </button>
        ) : (
          headingContent
        )}
        {tooltip ? (
          <span
            aria-label={tooltip}
            className={cx(
              "cursor-pointer text-[color:var(--text-muted)] transition duration-100 ease-linear hover:text-[color:var(--text-primary)] focus:text-[color:var(--text-primary)]",
              FOCUS_RING_CLASS,
            )}
            role="img"
            tabIndex={0}
            title={tooltip}
          >
            <CircleHelp aria-hidden="true" className="size-4" />
          </span>
        ) : null}
      </span>
    </th>
  );
}
TableHead.displayName = "Table.Head";

export interface TableBodyProps<T extends object = object>
  extends Omit<ComponentPropsWithRef<"tbody">, "children" | "className"> {
  items?: readonly T[];
  children?: ReactNode | ((item: T, index: number) => ReactNode);
  className?: ClassValue<TableRenderState>;
}

export function TableBody<T extends object = object>({
  items,
  children,
  className,
  ...props
}: TableBodyProps<T>) {
  const context = useTableContext("Table.Body");
  const renderState: TableRenderState = {
    size: context.size,
    selectionMode: context.selectionMode,
    selectionBehavior: context.selectionBehavior,
    selectedKeys: context.selectedKeys,
    sortDescriptor: context.sortDescriptor,
  };

  return (
    <tbody {...props} className={classFor(className, renderState)}>
      {typeof children === "function"
        ? items?.map((item, index) => children(item, index))
        : children}
    </tbody>
  );
}
TableBody.displayName = "Table.Body";

export interface TableRowProps<T extends object = object>
  extends Omit<ComponentPropsWithRef<"tr">, "children" | "className" | "id"> {
  /** Stable row id used for selection and as the selection key. */
  id?: Key;
  children?: ReactNode | ((column: T) => ReactNode);
  columns?: readonly T[];
  className?: ClassValue<TableRowState>;
  /** Keeps the selected background; defaults to true. */
  highlightSelectedRow?: boolean;
  size?: TableSize;
  /** Accessible name of the row checkbox. */
  selectionLabel?: string;
}

export function TableRow<T extends object = object>({
  id,
  children,
  columns,
  className,
  highlightSelectedRow = true,
  size: sizeProp,
  selectionLabel,
  ...props
}: TableRowProps<T>) {
  const context = useTableContext("Table.Row");
  const size = sizeProp ?? context.size;
  const isSelected =
    id !== undefined &&
    (context.selectedKeys === "all" || context.selectedKeys.has(id));

  useEffect(() => {
    if (id === undefined) {
      return;
    }
    return context.registerRowKey(id);
  }, [context.registerRowKey, id]);

  return (
    <tr
      {...props}
      aria-selected={context.selectionMode !== "none" ? isSelected : undefined}
      className={cx(
        "relative transition-colors duration-[var(--motion-fast)] after:pointer-events-none hover:bg-[var(--bg-subtle)]/70",
        OUTLINE_FOCUS_CLASS,
        SIZE_CLASSES[size].row,
        highlightSelectedRow && "aria-selected:bg-[var(--bg-subtle)]",
        ROW_BORDER_CLASS,
        classFor(className, { isSelected }),
      )}
    >
      {context.selectionBehavior === "toggle" && context.selectionMode !== "none" ? (
        <td className={cx("relative py-2 pr-0 pl-4", SIZE_CLASSES[size].selectCell)}>
          {context.selectionMode === "multiple" || context.selectionMode === "single" ? (
            <div className="flex items-end">
              <SelectionCheckbox
                checked={isSelected}
                inputType={context.selectionMode === "single" ? "radio" : "checkbox"}
                label={selectionLabel ?? `Select row ${String(id ?? "")}`}
                onChange={() => {
                  if (id === undefined) {
                    return;
                  }
                  context.setSelectedKeys(
                    toggleKey(context.selectedKeys, context.rowKeys, id, context.selectionMode),
                  );
                }}
              />
            </div>
          ) : null}
        </td>
      ) : null}
      {typeof children === "function"
        ? columns?.map((column) => children(column) as ReactNode)
        : children}
    </tr>
  );
}
TableRow.displayName = "Table.Row";

export interface TableCellProps
  extends Omit<TdHTMLAttributes<HTMLTableCellElement>, "children" | "className"> {
  children?: ReactNode | ((state: TableRenderState) => ReactNode);
  className?: ClassValue<TableRenderState>;
  size?: TableSize;
  align?: "left" | "right";
}

export function TableCell({
  children,
  className,
  size: sizeProp,
  align = "left",
  ...props
}: TableCellProps) {
  const context = useTableContext("Table.Cell");
  const size = sizeProp ?? context.size;
  const renderState: TableRenderState = {
    size,
    selectionMode: context.selectionMode,
    selectionBehavior: context.selectionBehavior,
    selectedKeys: context.selectedKeys,
    sortDescriptor: context.sortDescriptor,
  };

  return (
    <td
      {...props}
      className={cx(
        "relative text-sm text-[color:var(--text-secondary)] focus-visible:z-[1]",
        OUTLINE_FOCUS_CLASS,
        SIZE_CLASSES[size].x,
        SIZE_CLASSES[size].y,
        context.selectionBehavior === "toggle" && context.selectionMode !== "none" && "nth-2:pl-3",
        align === "right" && "text-end",
        classFor(className, renderState),
      )}
      data-align={align}
    >
      {typeof children === "function" ? children(renderState) : children}
    </td>
  );
}
TableCell.displayName = "Table.Cell";

export const TableCard = {
  Root: TableCardRoot,
  Header: TableCardHeader,
};

export const Table = TableRoot as typeof TableRoot & {
  Body: typeof TableBody;
  Cell: typeof TableCell;
  Head: typeof TableHead;
  Header: typeof TableHeader;
  Row: typeof TableRow;
};
Table.Body = TableBody;
Table.Cell = TableCell;
Table.Head = TableHead;
Table.Header = TableHeader;
Table.Row = TableRow;
