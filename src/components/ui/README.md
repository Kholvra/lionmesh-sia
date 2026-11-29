# Shared UI

These components are presentational. They do not import cycle modules, Supabase, or core services.

## Data table

Compose the adopted `Table` family (`Table`, `Table.Header`, `Table.Body`,
`Table.Cell`) with `TableEmptyState`, `TableErrorState`, `TableLoadingRows` and
`TablePagination` from `src/components/ui/table`. `useTableState` remains the
caller-owned paging, sorting and filtering hook; translate its `sort` into the
family's `sortDescriptor` (`{ column, direction }`). Rows and fetching stay in
the client parent — callbacks cannot cross from a Server Component.

Every column needs a stable `id` and header. Mark a `Table.Head` with
`allowsSorting` when the column can be ordered; sorting stays with the parent.

## Forms

Compose `Form`, `FormField`, and the adopted `Input` from
`src/components/ui/input`. A required field is blocked when empty; the field
displays `{Label} wajib diisi.` and receives focus. Once valid, the form
continues through its `onSubmit` or native `action`.

## Badges

Use `Badge` from `src/components/ui/badge` with a `BadgeTone`; status lists are
typed as `StatusOption`. An unmatched status simply is not rendered.

## Confirmation dialog

Use `ConfirmDialog` from `src/components/ui/dialog`. Keep `open` controlled by
the client parent; confirm runs only after the user selects the confirm action.
Cancel, Escape and backdrop dismissal close without running it, and `busy`
(legacy alias `pending`) blocks confirmation and dismissal.
