"use client";

import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingState } from "@/components/ui/states";
import {
  STATUS_HASIL_PRODUKSI,
  StatusBadge,
} from "@/components/ui/status-badge";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { muatHasilList } from "@/modules/produksi/queries";
import type { HasilProduksiSpkItem } from "./types";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { labelStatusSpk } from "@/modules/produksi/spk-status";

const EMPTY_MESSAGE = "Belum ada SPK yang sedang diproses.";

export function HasilProduksiScreen() {
  const { can } = useProduksiActor();
  const [items, setItems] = useState<HasilProduksiSpkItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const columns = useMemo<readonly DataTableColumn<HasilProduksiSpkItem>[]>(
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
        render: (item) =>
          STATUS_HASIL_PRODUKSI.some((option) => option.value === item.status) ? (
            <StatusBadge
              status={item.status}
              statuses={STATUS_HASIL_PRODUKSI}
              variant="compact"
            />
          ) : (
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
              {labelStatusSpk(item.status, STATUS_HASIL_PRODUKSI)}
            </span>
          ),
        sortValue: (item) => item.status,
      },
      {
        id: "aksi",
        header: "Aksi",
        align: "right",
        render: (item) => (
          <TableActionLink
            href={`/produksi/hasil-produksi/${item.nomorSpk.toLowerCase()}`}
          >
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
          </TableActionLink>
        ),
      },
    ],
    [can],
  );
  const table = useTableState(items ?? [], { columns });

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
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Hasil produksi" variant="cycle" />
        <ErrorState judul="Data hasil produksi tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!items) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Hasil produksi" variant="cycle" />
        <LoadingState judul="Memuat hasil produksi..." variant="inline" />
      </div>
    );
  }

  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        description="Catat hasil dan pemakaian bahan aktual setelah produksi selesai. Hasil diteruskan ke QC."
        title="Hasil produksi"
        variant="cycle"
      />


      {/* Card Sedang diproses */}
      <section className="shadow-card mt-5 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          Sedang diproses
        </h2>

        <DataTable
          caption="Perintah produksi yang sedang diproses"
          columns={columns}
          emptyMessage={EMPTY_MESSAGE}
          onPageChange={table.onPageChange}
          onSortChange={table.onSortChange}
          page={table.page}
          rowKey={(item) => item.id}
          rows={table.visibleRows}
          sort={table.sort}
          totalItems={table.totalItems}
        />
      </section>
    </div>
  );
}
