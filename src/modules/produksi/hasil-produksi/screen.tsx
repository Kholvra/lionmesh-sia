"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableEmptyState,
  TablePagination,
  TableCard,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { PAGE_CLASS } from "@/components/ui/page-classes";
import { muatHasilList } from "@/modules/produksi/queries";
import { STATUS_HASIL_PRODUKSI } from "@/modules/produksi/status";
import type { ProduksiColumn } from "@/modules/produksi/table-column";
import type { HasilProduksiSpkItem } from "./types";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { labelStatusSpk } from "@/modules/produksi/spk-status";

const EMPTY_MESSAGE = "Belum ada SPK yang sedang diproses.";
const PAGINASI_HASIL = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

const LABEL_STATUS_INT: Partial<Record<string, string>> = {
  HASIL_DICATAT: "Menunggu QC",
  QC_PASSED: "Lulus QC",
  SELESAI: "Selesai",
};

export function HasilProduksiScreen() {
  const { can } = useProduksiActor();
  const [items, setItems] = useState<HasilProduksiSpkItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const columns = useMemo<readonly ProduksiColumn<HasilProduksiSpkItem>[]>(
    () => [
      {
        id: "perintah",
        header: "Perintah",
        render: (item) => (
          <>
            <p className="text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--ink-900)]">
              {item.nomorSpk}
            </p>
            <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              {item.jadwalText}
            </p>
          </>
        ),
        sortValue: (item) => item.nomorSpk,
      },
      {
        id: "produk",
        header: "Produk",
        render: (item) => item.produkNama,
        sortValue: (item) => item.produkNama,
      },
      {
        id: "target",
        header: "Target",
        render: (item) => `${item.targetLembar.toLocaleString("id-ID")} ${item.produkSatuanKode}`,
        sortValue: (item) => item.targetLembar,
      },
      {
        id: "bahan",
        header: "Bahan diterima",
        render: (item) => item.bahanDiterimaText,
        sortValue: (item) => item.bahanDiterimaText,
      },
      {
        id: "status",
        header: "Status",
        render: (item) => {
          const option = STATUS_HASIL_PRODUKSI.find(
            (candidate) => candidate.value === item.status,
          );
          const labelSelesai = LABEL_STATUS_INT[item.statusInti];
          return (
            <Badge
              color={labelSelesai && item.statusInti === "SELESAI" ? "success" : option?.tone ?? "neutral"}
              size="sm"
              type="color"
            >
              {labelSelesai ?? option?.label ?? labelStatusSpk(item.status, STATUS_HASIL_PRODUKSI)}
            </Badge>
          );
        },
        sortValue: (item) => item.status,
      },
      {
        id: "aksi",
        header: "Aksi",
        render: (item) => {
          const selesai = item.statusInti === "SELESAI";
          const dasar = `/produksi/hasil-produksi/${item.nomorSpk.toLowerCase()}`;
          return (
            <Button
              className="px-0"
              render={<Link href={selesai ? `${dasar}/riwayat` : dasar} />}
              size="sm"
              variant="link"
            >
              <span>
                {selesai
                  ? "Lihat riwayat"
                  : item.statusInti === "HASIL_DICATAT"
                    ? can("inspect_qc")
                      ? "Periksa QC"
                      : "Lihat hasil"
                    : item.statusInti === "QC_PASSED"
                      ? can("receive_finish_goods")
                        ? "Terima barang jadi"
                        : "Lihat hasil"
                      : item.status === "REWORK"
                        ? "Lihat rework"
                        : "Catat hasil"}
              </span>
              <ArrowRight aria-hidden="true" />
            </Button>
          );
        },
      },
    ],
    [can],
  );
  const table = useTableState(items ?? [], {
    columns,
    getFilterValues: (item) => [
      item.nomorSpk,
      item.produkNama,
      item.produkKode,
      item.bahanDiterimaText,
      item.status,
    ],
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;

  useEffect(() => {
    let aktif = true;
    denganBatasMuat(muatHasilList()).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setItems(hasil.data);
      else setError(hasil.message);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, []);

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Hasil produksi" variant="page" />
        <ErrorState judul="Data hasil produksi tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!items) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Hasil produksi" variant="page" />
        <LoadingState judul="Memuat hasil produksi..." variant="inline" />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        description="Catat hasil dan pemakaian bahan aktual setelah produksi selesai. Hasil diteruskan ke QC."
        title="Hasil produksi"
        variant="page"
      />


      <div className="mb-[var(--space-4)] flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
          Cari perintah atau produk
          <Input
            aria-label="Cari nomor perintah atau nama produk"
            icon={Search}
            onChange={(e) => table.setFilterText(e.target.value)}
            placeholder="Cari nomor atau produk..."
            size="sm"
            trailingAdornment={
              table.filterText ? (
                <button
                  aria-label="Hapus pencarian"
                  className="mr-2 flex cursor-pointer items-center justify-center rounded-sm p-0.5 text-[color:var(--text-muted)] transition-colors hover:text-[color:var(--text-primary)]"
                  onClick={() => table.setFilterText("")}
                  type="button"
                >
                  ×
                </button>
              ) : undefined
            }
            value={table.filterText}
          />
        </label>
      </div>

      {/* Card Sedang diproses */}
      <TableCard.Root className="mt-5" size="md">
        <TableCard.Header title="Progres produksi" />

        <Table
          aria-label="Progres produksi per perintah produksi"
          onSortChange={(next) =>
            table.setSort({
              columnId: String(next.column),
              direction: next.direction,
            })
          }
          size="md"
          sortDescriptor={sortDescriptor}
        >
          <caption className="sr-only">
            Perintah produksi yang sedang diproses
          </caption>
          <Table.Header selectAllLabel="Pilih semua baris pada halaman ini">
            {columns.map((column) => (
              <Table.Head
                align={column.align}
                allowsSorting={Boolean(column.sortValue)}
                id={column.id}
                key={column.id}
                label={column.header}
                sortLabel={`Urutkan ${column.header} ${table.sort?.columnId === column.id && table.sort.direction === "ascending" ? "menurun" : "menaik"}`}
              />
            ))}
          </Table.Header>
          <Table.Body>
            {showStateRow ? (
              <TableEmptyState
                colSpan={columns.length}
                message={
                  table.filterText
                    ? `Tidak ada perintah atau produk yang cocok dengan pencarian “${table.filterText}”.`
                    : EMPTY_MESSAGE
                }
              />
            ) : (
              table.visibleRows.map((item) => (
                <Table.Row id={item.id} key={item.id}>
                  {columns.map((column) => (
                    <Table.Cell align={column.align} key={column.id}>
                      {column.render(item)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
        {!showStateRow && table.totalItems > 0 ? (
          <TablePagination
            labels={PAGINASI_HASIL}
            onPageChange={table.onPageChange}
            page={table.page}
            pageSize={table.pageSize}
            totalItems={table.totalItems}
            totalPages={table.totalPages}
          />
        ) : null}
      </TableCard.Root>
    </div>
  );
}
