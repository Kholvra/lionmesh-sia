"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui-adopt/badge/badge";
import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { CARD_MT5_CLASS, PAGE_CLASS } from "@/components/ui/page-classes";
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
        render: (item) => `${item.targetLembar.toLocaleString("id-ID")} lembar`,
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
          return option ? (
            <Badge color={option.tone} size="sm" type="color">
              {option.label}
            </Badge>
          ) : (
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
              {labelStatusSpk(item.status, STATUS_HASIL_PRODUKSI)}
            </span>
          );
        },
        sortValue: (item) => item.status,
      },
      {
        id: "aksi",
        header: "Aksi",
        align: "right",
        render: (item) => (
          <Button
            render={
              <Link
                href={`/produksi/hasil-produksi/${item.nomorSpk.toLowerCase()}`}
              />
            }
            size="sm"
            variant="link"
          >
            <span>
              {item.statusInti === "HASIL_DICATAT"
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
        ),
      },
    ],
    [can],
  );
  const table = useTableState(items ?? [], { columns });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;

  useEffect(() => {
    let aktif = true;
    muatHasilList().then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setItems(hasil.data);
      else setError(hasil.message);
    });
    return () => {
      aktif = false;
    };
  }, []);

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Hasil produksi" variant="cycle" />
        <ErrorState judul="Data hasil produksi tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!items) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Hasil produksi" variant="cycle" />
        <LoadingState judul="Memuat hasil produksi..." variant="inline" />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        description="Catat hasil dan pemakaian bahan aktual setelah produksi selesai. Hasil diteruskan ke QC."
        title="Hasil produksi"
        variant="cycle"
      />


      {/* Card Sedang diproses */}
      <section className={CARD_MT5_CLASS}>
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          Sedang diproses
        </h2>

        <Table
          aria-label="Perintah produksi yang sedang diproses"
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
              <TableEmptyState colSpan={columns.length} message={EMPTY_MESSAGE} />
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
      </section>
    </div>
  );
}
