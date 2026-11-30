"use client";

import { useMemo, type ReactNode } from "react";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import type { RiwayatHarga } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { formatTanggalSingkat } from "../format";

type Baris = {
  id: string;
  tanggal: string;
  barang: string;
  pemasok: string;
  harga: string;
};

type Props = {
  riwayat: readonly RiwayatHarga[];
  namaBarang: Readonly<Record<string, string>>;
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: Baris) => string | number;
  render: (row: Baris) => ReactNode;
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

export function RiwayatHargaTable({ namaBarang, riwayat }: Props) {
  const baris = useMemo<Baris[]>(
    () =>
      riwayat.map((item) => ({
        id: item.id,
        tanggal: item.tanggal,
        barang: namaBarang[item.produkId] ?? item.produkId,
        pemasok: item.pemasokNama,
        harga: item.harga,
      })),
    [namaBarang, riwayat],
  );
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.barang,
        render: (row) => row.barang,
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasok,
        render: (row) => row.pemasok,
      },
      {
        id: "harga",
        header: "Harga net",
        sortValue: (row) => Number(rupiahKeCents(row.harga)),
        render: (row) => formatRupiah(rupiahKeCents(row.harga)),
      },
    ],
    [],
  );
  const tabel = useTableState(baris, {
    columns,
    emptyMessage: "Belum ada riwayat harga untuk barang di permintaan ini.",
  });
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;
  const showStateRow = tabel.visibleRows.length === 0;

  return (
    <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
      <Table
        aria-label="Riwayat harga semua permintaan untuk barang yang sama."
        onSortChange={(next) =>
          tabel.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Riwayat harga semua permintaan untuk barang yang sama.
        </caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={
                column.sortValue
                  ? `Urutkan ${column.header} ${
                      sortDescriptor?.column === column.id &&
                      sortDescriptor.direction === "ascending"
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
            <TableEmptyState colSpan={columns.length} message={tabel.emptyMessage} />
          ) : (
            tabel.visibleRows.map((row) => (
              <Table.Row id={row.id} key={row.id}>
                {columns.map((column) => (
                  <Table.Cell align={column.align} key={column.id}>
                    {column.render(row)}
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
    </TableCard.Root>
  );
}
