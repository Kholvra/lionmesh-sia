"use client";

import { useMemo, type ReactNode } from "react";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui/use-table-state";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { common } from "@/modules/pengeluaran/ui/kelas";
import type { Perbandingan } from "../perbandingan";

type PemasokKolom = { id: string; nama: string };
type NamaMap = Readonly<Record<string, string>>;
type Sel = { teks: string; termurah: boolean };
type BarisTabel = {
  id: string;
  label: string;
  qty: string;
  satuan: string;
  cells: Readonly<Record<string, Sel>>;
};

type Kolom = {
  id: string;
  header: string;
  render: (row: BarisTabel) => ReactNode;
};

type Props = {
  perbandingan: Perbandingan;
  pemasok: readonly PemasokKolom[];
  namaBarang: NamaMap;
  namaSatuan: NamaMap;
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

export function PerbandinganTable({
  namaBarang,
  namaSatuan,
  pemasok,
  perbandingan,
}: Props) {
  const kolom = pemasok.filter((item) =>
    perbandingan.pemasokIds.includes(item.id),
  );

  const baris = useMemo<BarisTabel[]>(
    () => [
      ...perbandingan.baris.map((item) => ({
        id: item.itemId,
        label: namaBarang[item.itemId] ?? item.itemId,
        qty: item.qty,
        satuan: namaSatuan[item.satuanId] ?? "",
        cells: Object.fromEntries(
          kolom.map((supplier) => {
            const harga = item.harga.get(supplier.id);
            return [
              supplier.id,
              {
                teks:
                  harga === undefined ? "—" : formatRupiah(rupiahKeCents(harga)),
                termurah: item.termurah.has(supplier.id),
              },
            ];
          }),
        ),
      })),
      {
        id: "total",
        label: "Total per pemasok",
        qty: "",
        satuan: "",
        cells: Object.fromEntries(
          kolom.map((supplier) => {
            const total = perbandingan.total.find(
              (item) => item.pemasokId === supplier.id,
            );
            return [
              supplier.id,
              {
                teks: total?.total
                  ? formatRupiah(rupiahKeCents(total.total))
                  : "Belum lengkap",
                termurah: Boolean(total?.termurah),
              },
            ];
          }),
        ),
      },
    ],
    [kolom, namaBarang, namaSatuan, perbandingan],
  );

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        render: (row) => (
          <>
            {row.label}
            {row.qty ? (
              <span className="block text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-normal tabular-nums">
                {row.qty} {row.satuan}
              </span>
            ) : null}
          </>
        ),
      },
      ...kolom.map((supplier) => ({
        id: supplier.id,
        header: supplier.nama,
        render: (row: BarisTabel) => {
          const sel = row.cells[supplier.id];
          return (
            <span className={sel?.termurah ? "bg-[var(--status-success-bg)] text-[color:var(--status-success-text)] tabular-nums" : undefined}>
              {sel?.teks ?? "—"}
              {sel?.termurah ? (
                <span className="block text-[length:var(--font-size-label)] font-semibold lowercase">terendah</span>
              ) : null}
            </span>
          );
        },
      })),
    ],
    [kolom],
  );
  const tabel = useTableState(baris, {
    columns,
    emptyMessage: "Belum ada harga pembanding.",
  });
  const showStateRow = tabel.visibleRows.length === 0;

  if (kolom.length === 0) {
    return (
      <p className={common.emptyState}>
        Belum ada harga pembanding. Isi harga per barang dan pemasok untuk mulai
        membandingkan.
      </p>
    );
  }
  return (
    <TableCard.Root size="sm">
      <Table aria-label="Harga net sebelum PPN per barang. Tanda “terendah” berarti harga terkecil untuk barang itu.">
        <caption className="sr-only">
          Harga net sebelum PPN per barang. Tanda “terendah” berarti harga
          terkecil untuk barang itu.
        </caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head id={column.id} key={column.id} label={column.header} />
          ))}
        </Table.Header>
        <Table.Body>
          {showStateRow ? (
            <TableEmptyState colSpan={columns.length} message={tabel.emptyMessage} />
          ) : (
            tabel.visibleRows.map((row) => (
              <Table.Row id={row.id} key={row.id}>
                {columns.map((column) => (
                  <Table.Cell key={column.id}>{column.render(row)}</Table.Cell>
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
