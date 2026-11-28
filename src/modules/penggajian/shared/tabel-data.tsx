"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";

import {
  Table,
  TableEmptyState,
  TableLoadingRows,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui/use-table-state";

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
  /** Dense tables opt into the 36px rows. */
  variant?: "default" | "compact";
};

const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function TabelData({ baris, caption, kolom, pesanKosong, variant }: TabelDataProps) {
  const columns = useMemo(
    () =>
      kolom.map((k) => ({
        id: k.id,
        header: k.header,
        align: k.align,
        urut: k.urut,
      })),
    [kolom],
  );
  const tabel = useTableState<BarisTabel>(baris, {
    columns: columns.map((k) => ({
      id: k.id,
      sortValue: k.urut ? (row: BarisTabel) => row.nilaiUrut?.[k.id] ?? "" : undefined,
    })),
    locale: "id",
    // The previous hand-rolled sort kept the current page; preserve that.
    resetPageOnSort: false,
  });
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;
  const showStateRow = tabel.visibleRows.length === 0;

  return (
    <>
      <Table aria-label={caption} size={variant === "compact" ? "sm" : "md"} sortDescriptor={sortDescriptor} onSortChange={(next) =>
        tabel.setSort({ columnId: String(next.column), direction: next.direction })
      }>
        <caption className="sr-only">{caption}</caption>
        <Table.Header>
          {columns.map((k) => (
            <Table.Head
              align={k.align}
              allowsSorting={Boolean(k.urut)}
              id={k.id}
              key={k.id}
              label={k.header}
              sortLabel={
                k.urut
                  ? `Urutkan ${k.header} ${
                      tabel.sort?.columnId === k.id && tabel.sort.direction === "ascending"
                        ? "menurun"
                        : "menaik"
                    }`
                  : undefined
              }
            />
          ))}
        </Table.Header>
        <Table.Body>
          {showStateRow ? (
            <TableEmptyState colSpan={columns.length} message={pesanKosong} />
          ) : (
            tabel.visibleRows.map((row) => (
              <Table.Row id={row.key} key={row.key}>
                {columns.map((k) => (
                  <Table.Cell align={k.align} key={k.id}>
                    {row.cells[k.id]}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {!showStateRow && tabel.totalItems > 0 ? (
        <TablePagination
          labels={PAGINASI}
          onPageChange={tabel.setPage}
          page={tabel.page}
          pageSize={tabel.pageSize}
          totalItems={tabel.totalItems}
        />
      ) : null}
    </>
  );
}

export function TabelMemuat({ caption, kolom }: { caption: string; kolom: readonly KolomTabel[] }) {
  return (
    <>
      <Table aria-label={caption}>
        <caption className="sr-only">{caption}</caption>
        <Table.Header>
          {kolom.map((k) => (
            <Table.Head align={k.align} id={k.id} key={k.id} label={k.header} />
          ))}
        </Table.Header>
        <Table.Body>
          <TableLoadingRows columnCount={kolom.length} rows={5} />
        </Table.Body>
      </Table>
    </>
  );
}
