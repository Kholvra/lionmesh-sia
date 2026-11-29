import type { ReactNode } from "react";

/**
 * Column descriptor consumed by the retained `useTableState` hook and by the
 * compound table renderers in produksi screens. Structurally compatible with
 * the hook's `SortableColumn` contract (`id` + `sortValue`).
 */
export type ProduksiColumn<Row> = {
  id: string;
  header: string;
  render: (row: Row) => ReactNode;
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
};
