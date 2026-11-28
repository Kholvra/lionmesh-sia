# Table adoption — cheat-sheet (staging → migration wave)

Provenance: Untitled UI React, MIT © 2025 Untitled UI.
Source: https://github.com/untitleduico/react/tree/main/components/application/table ·
https://untitledui.com/react/components/tables ·
license: https://github.com/untitleduico/react/blob/main/LICENSE
Adopted 2026-11-28. This is a staging area only; the migration wave moves/renames these files and
rewrites call sites. Every adopted file carries the full provenance and rewire list in its header.

## Files

| File | Contents |
| --- | --- |
| `table.tsx` | `TableCard`, `Table` compound, selection/sort state, all tokens rewired |
| `table-patterns.tsx` | `TableLoadingRows`, `TableMessageRow`, `TableEmptyState`, `TableErrorState`, `TablePagination` |
| `index.ts` | local barrel (staging path only) |

No existing file was edited.

## Exports and props

| Export | Props (upstream names kept; additions marked `+`) |
| --- | --- |
| `TableCard.Root` | `size: "sm" \| "md"` (default `"md"`), all `<div>` props; provides density via context |
| `TableCard.Header` | `title: string`, `badge?: ReactNode`, `description?: string`, `contentTrailing?: ReactNode`, `className?`, `level?: 2 \| 3` `+`, `<div>` props |
| `Table` / `TableRoot` | `size?` (card wins), `selectionMode?: "none"\|"single"\|"multiple"`, `selectionBehavior?: "toggle"\|"replace"`, `selectedKeys?: "all"\|Iterable<Key>`, `defaultSelectedKeys?`, `onSelectionChange?: (keys: "all"\|Set<Key>) => void`, `sortDescriptor?: {column: Key; direction: "ascending"\|"descending"}\|null`, `defaultSortDescriptor?`, `onSortChange?`, `className?: string\|(state)=>string`, `<table>` props (`aria-label`, etc.) |
| `Table.Header` | `columns?: readonly T[]`, `children?: ReactNode\|(column:T)=>ReactNode`, `bordered?: boolean` (default true), `size?`, `selectAllLabel?: string` `+`, `<thead>` props; inserts the select-all column automatically |
| `Table.Head` | `id?: Key` (sort key), `label?: string`, `tooltip?: string`, `allowsSorting?: boolean`, `isRowHeader?: boolean`, `children?: ReactNode\|(state: TableColumnState)=>ReactNode`, `className?: string\|(state)=>string`, `size?`, `align?: "left"\|"right"` `+`, `sortLabel?: string` `+`, `<th>` props |
| `Table.Body` | `items?: readonly T[]`, `children?: ReactNode\|(item:T,index:number)=>ReactNode`, `className?`, `<tbody>` props |
| `Table.Row` | `id?: Key` (selection key), `columns?: readonly T[]`, `children?: ReactNode\|(column:T)=>ReactNode`, `highlightSelectedRow?: boolean` (default true), `size?`, `selectionLabel?: string` `+`, `<tr>` props |
| `Table.Cell` | `children?: ReactNode\|(state:TableRenderState)=>ReactNode`, `className?: string\|(state)=>string`, `size?`, `align?: "left"\|"right"` `+`, `<td>` props |
| `TableLoadingRows` | `columnCount`, `rows?` (default 5), `selectionMode?`, `size?` → array of `<tr>` |
| `TableMessageRow` | `colSpan`, `title`, `description?`, `icon?`, `action?`, `tone?: "neutral"\|"error"` → one `<tr>` with `role="status"/"alert"` |
| `TableEmptyState` | `colSpan`, `message`, `description?`, `action?` |
| `TableErrorState` | `colSpan`, `message`, `description?`, `onRetry?`, `retryLabel?` (default `"Retry"`) |
| `TablePagination` | `page`, `totalItems`, `pageSize?` (default 25), `totalPages?`, `onPageChange`, `labels?`, `className?` |

Individual parts (`TableRoot`, `TableHeader`, `TableHead`, `TableBody`, `TableRow`, `TableCell`,
`TableCardRoot`, `TableCardHeader`) are also named exports. `TableRowActionsDropdown` was **not**
adopted — it belongs to the separate dropdown family.

## Old → new feature mapping

| Old API (`src/components/ui/data-table*`, `use-table-state`) | Staged API |
| --- | --- |
| `DataTable` / `DataTableView` | `<TableCard.Root><TableCard.Header .../><Table>...parts...</Table><TablePagination .../></TableCard.Root>` |
| `columns: DataTableColumn[]` (`id`, `header`, `render`, `sortValue`, `align`) | One `<Table.Head id={column.id} label={column.header} allowsSorting={!!column.sortValue} align={column.align}/>` per column, and `<Table.Cell align={column.align}>{column.render(row)}</Table.Cell>` per cell. `Table.Body items={rows}` may render rows via a function |
| `rows`, `rowKey` | `<Table.Body items={visibleRows}>` + `<Table.Row id={rowKey(row)}>` |
| `caption` | `<caption className="sr-only">…</caption>` inside `<Table>`, or `aria-label` on `<Table>` |
| `sort`, `onSortChange`, `nextTableSort`, `TableSort {columnId, direction}` | `sortDescriptor {column: columnId, direction}`, `onSortChange`, `allowsSorting` on the Head. Direction strings are identical; click cycles ascending → descending → ascending. `sortValue` becomes a caller-side comparator (no sort logic in the component) |
| `useTableState` (`sort`, `toggleSort`, `filterText`, `filterValue`, `visibleRows`, `page`, `totalItems`, `totalPages`, `emptyMessage`) | Still caller-owned: pass `sortDescriptor`/`onSortChange` to `Table`, `state.visibleRows` to `Table.Body`, and `state.*` to `TablePagination`. Filtering stays in `filterRows`/`useTableState` upstream of the table. This matches their FAQ: the components only render state; consumers derive/filter/sort/page themselves |
| `selectable` (`selectedKeys`, `onSelectionChange`, `labelForRow`) | `selectionMode="multiple"` on `<Table>`; `selectedKeys={Set<Key>\|"all"}`, `onSelectionChange(keys)`, `selectAllLabel` on `Table.Header`, `selectionLabel` on each `Table.Row`. The leading checkbox column is inserted automatically — do **not** add a column for it |
| `loading` | `<TableLoadingRows columnCount={columns.length + (selectable ? 1 : 0)} .../>` inside `Table.Body` |
| `emptyMessage` | `<TableEmptyState colSpan={…} message={emptyMessage}/>` inside `Table.Body` (`role="status"`) |
| `errorMessage`, `onRetry` | `<TableErrorState colSpan={…} message={errorMessage} onRetry={onRetry} retryLabel="Coba lagi"/>` (`role="alert"`) |
| `tableHeader` (`title`, `count`, `description`, `actions`, `level`) | `<TableCard.Header title={tableHeader.title} badge={tableHeader.count} description={tableHeader.description} contentTrailing={tableHeader.actions} level={tableHeader.level}/>` |
| `variant="compact"` | `size="sm"` on `TableCard.Root` (or on individual `Table.Header`/`Table.Row`/`Table.Cell`) |

### Usage snippet (caller-owned sort, page, filter, selection)

```tsx
"use client";

import { useState, type Key } from "react";
import {
  Table, TableCard, TableEmptyState, TableErrorState, TableLoadingRows, TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table"; // staging path until closeout rename
import { useTableState } from "@/components/ui/use-table-state";

type Row = { id: string; name: string; status: string };

export function UsersTable({ rows, loading, errorMessage }: {
  rows: Row[]; loading?: boolean; errorMessage?: string;
}) {
  const state = useTableState(rows, {
    columns: [{ id: "name" }, { id: "status" }],
    getSortValue: (row, columnId) => row[columnId as "name" | "status"],
    pageSize: 25,
  });
  const [selectedKeys, setSelectedKeys] = useState<Set<Key>>(new Set());

  // Old TableSort -> their SortDescriptor; direction strings are unchanged.
  const sortDescriptor: TableSortDescriptor | null = state.sort
    ? { column: state.sort.columnId, direction: state.sort.direction }
    : null;

  const columns = [
    { id: "name", header: "Name", render: (row: Row) => row.name },
    { id: "status", header: "Status", render: (row: Row) => row.status },
  ];
  const columnCount = columns.length + 1; // +1 for the injected selection column

  return (
    <TableCard.Root size="md">
      <TableCard.Header
        title="Users"
        badge={`${state.totalItems}`}
        description="All users"
        level={2}
      />
      <Table
        aria-label="Users"
        selectionMode="multiple"
        selectedKeys={selectedKeys}
        onSelectionChange={(keys) =>
          setSelectedKeys(keys === "all"
            ? new Set(state.visibleRows.map((row) => row.id))
            : new Set(keys))
        }
        sortDescriptor={sortDescriptor}
        onSortChange={(next) =>
          state.setSort({ columnId: String(next.column), direction: next.direction })
        }
      >
        <caption className="sr-only">Users</caption>
        <Table.Header selectAllLabel="Select all users on this page">
          {columns.map((column) => (
            <Table.Head
              key={column.id}
              id={column.id}
              label={column.header}
              allowsSorting
            />
          ))}
        </Table.Header>
        <Table.Body>
          {loading ? (
            <TableLoadingRows columnCount={columnCount} selectionMode="multiple" />
          ) : errorMessage ? (
            <TableErrorState colSpan={columnCount} message={errorMessage}
              onRetry={state.reset} retryLabel="Coba lagi" />
          ) : state.visibleRows.length === 0 ? (
            <TableEmptyState colSpan={columnCount} message={state.emptyMessage} />
          ) : (
            state.visibleRows.map((row) => (
              <Table.Row key={row.id} id={row.id} selectionLabel={`Select ${row.name}`}>
                {columns.map((column) => (
                  <Table.Cell key={column.id}>{column.render(row)}</Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {!loading && !errorMessage && state.totalItems > 0 ? (
        <TablePagination
          page={state.page}
          pageSize={state.pageSize}
          totalItems={state.totalItems}
          onPageChange={state.setPage}
          labels={{
            showing: (start, end, total) => `Menampilkan ${start}–${end} dari ${total}`,
            previous: "Sebelumnya",
            next: "Berikutnya",
            previousAriaLabel: "Halaman sebelumnya",
            nextAriaLabel: "Halaman berikutnya",
            navAriaLabel: "Navigasi halaman",
          }}
        />
      ) : null}
    </TableCard.Root>
  );
}
```

## Token mapping (theirs → ours)

| Upstream utility / value | Our token utility | Note |
| --- | --- | --- |
| `bg-primary` | `bg-[var(--bg-surface)]` | |
| `bg-secondary` / `bg-secondary` rows | `bg-[var(--bg-subtle)]` | |
| `bg-[var(--bg-selected)]` for selected rows | inherited from old DataTable selection treatment | `--bg-selected` (`--brand-50`) |
| `ring-1 ring-secondary` / `border-secondary` | `border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)]` | |
| `border-border-secondary` (hairlines) | `[&>td]:after:bg-[var(--border-subtle)]` with `h-[var(--border-width-default)]` | pseudo-element, same as upstream |
| `selected:bg-secondary` | `aria-selected:bg-[var(--bg-selected)]` | `--bg-selected` = `--brand-50` |
| `rounded-xl` | `rounded-[var(--radius-lg)]` | both 12px |
| `rounded` (badge / skeleton) | `rounded-[var(--radius-full)]` / `rounded-[var(--radius-md)]` | |
| `text-primary` | `text-[color:var(--text-primary)]` | |
| `text-tertiary` | `text-[color:var(--text-secondary)]` | |
| `text-quaternary` / `text-fg-quaternary` | `text-[color:var(--text-muted)]` | |
| `text-sm`, `text-xs` | `text-[length:var(--font-size-body-sm)]` / `text-[length:var(--font-size-caption)]` + matching `leading-[var(--line-height-*)]` | |
| `text-md` (card title) | `text-[length:var(--font-size-section)]` | |
| `tracking` on labels | `tracking-[var(--letter-spacing-caption)]` | from our table header convention |
| `focus ring-2 ring-focus-ring ring-offset-bg-primary` | `outline-[length:var(--focus-ring-width)] outline-[color:var(--border-focus)] outline-offset-[var(--focus-ring-offset)]` | |
| `h-9` / `h-11` header | `h-[var(--control-height)]` / `h-[var(--table-header-height)]` | 36px / 40px |
| `h-14` / `h-18` rows | `h-[var(--control-height)]` / `h-[var(--table-row-height)]` | 36px / 48px (see gaps) |
| `px-5` / `px-6` | `px-[var(--space-5)]` / `px-[var(--space-6)]` | |
| `py-2` / `py-3` / `py-4` / `py-5` | `py-[var(--space-2..5)]` | |
| `gap-1` / `gap-2` / `gap-4` | `gap-[var(--space-1..4)]` | |
| `size-4` icons | `h-[var(--space-4)] w-[var(--space-4)]` | |
| `h-px` | `h-[var(--border-width-default)]` | |
| `duration-100 ease-linear` | `duration-[var(--motion-fast)] ease-out` | 100ms → 120ms |
| gray modern badge | `bg-[var(--status-neutral-bg)] text-[color:var(--status-neutral-text)]` | |
| checkbox accent | `accent-[var(--brand-500)]` | |

No new CSS tokens were introduced. Structural Tailwind utilities (`flex`, `w-full`, `overflow-x-auto`,
`whitespace-nowrap`, etc.) are unchanged.

## Gaps / decisions for the migration wave

1. **Missing packages**: upstream needs `react-aria-components@^1.22.1` and `@untitledui/icons`; neither
   is installed and `package.json` was out of scope. The staged version uses native semantic table
   markup with caller-owned state, `lucide-react` icons and a local `cx`. Consequently the React Aria
   table's grid keyboard navigation/typeahead is not reproduced; ordinary tab/focus behavior is.
2. **Row heights**: upstream `sm` = 56px, `md` = 72px; our tokens only offer `--control-height` 36px
   and `--table-row-height` 48px, used for `sm`/`md` respectively. 56px/72px have no token.
3. **Header heights**: upstream `sm` = 36px, `md` = 44px; ours 36px (`--control-height`) and 40px
   (`--table-header-height`).
4. **Card header title**: upstream `text-md` (14px); ours uses `--font-size-section` (16px), matching
   our existing card headers.
5. **Card header gap**: upstream `gap-0.5` (2px); nearest token `--space-1` (4px).
6. **Motion**: upstream `duration-100` (100ms); nearest token `--motion-fast` (120ms).
7. `"all"` selection is a visual state over mounted row ids; the caller receives an explicit
   `Set<Key>` from our select-all handler (React Aria resolves against its full collection).
8. `TableRowActionsDropdown` (upstream) and upstream `EmptyState`/`Pagination` families are not part
   of this scope; the staged state-row/pagination patterns cover the old DataTable features.
