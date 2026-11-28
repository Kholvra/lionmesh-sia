"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";

import { DataTable, useTableState } from "@/components/ui";
import type { DataTableColumn, DataTableVariant } from "@/components/ui";

export type KolomTabel = { id: string; header: string; align?: "left" | "right"; urut?: boolean };

/** Cells are rendered on the server, so render functions never cross to the client. */
export type BarisTabel = {
  key: string;
  cells: Record<string, ReactNode>;
  nilaiUrut?: Record<string, string | number>;
};

type TabelDataProps = {
  caption: string;
  kolom: readonly KolomTabel[];
  baris: readonly BarisTabel[];
  pesanKosong: string;
  /** Dense tables opt into the 40px DataTable rows. */
  variant?: DataTableVariant;
};

export function TabelData({ baris, caption, kolom, pesanKosong, variant }: TabelDataProps) {
  const columns = useMemo<DataTableColumn<BarisTabel>[]>(
    () =>
      kolom.map((k) => ({
        id: k.id,
        header: k.header,
        align: k.align,
        render: (row) => row.cells[k.id],
        sortValue: k.urut ? (row) => row.nilaiUrut?.[k.id] ?? "" : undefined,
      })),
    [kolom],
  );
  const tabel = useTableState(baris, {
    columns,
    locale: "id",
    // The previous hand-rolled sort kept the current page; preserve that.
    resetPageOnSort: false,
  });

  return (
    <DataTable
      caption={caption}
      columns={columns}
      emptyMessage={pesanKosong}
      onPageChange={tabel.onPageChange}
      onSortChange={tabel.onSortChange}
      page={tabel.page}
      rowKey={(row) => row.key}
      rows={tabel.visibleRows}
      sort={tabel.sort}
      totalItems={tabel.totalItems}
      variant={variant}
    />
  );
}

export function TabelMemuat({ caption, kolom }: { caption: string; kolom: readonly KolomTabel[] }) {
  return (
    <DataTable
      caption={caption}
      columns={kolom.map((k) => ({ id: k.id, header: k.header, render: () => null }))}
      loading
      onPageChange={() => undefined}
      onSortChange={() => undefined}
      page={1}
      rowKey={() => ""}
      rows={[]}
      sort={null}
      totalItems={0}
    />
  );
}
