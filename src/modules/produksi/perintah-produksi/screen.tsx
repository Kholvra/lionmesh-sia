"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { submitButtonClassName } from "@/components/ui/submit-button";
import {
  STATUS_PERINTAH_PRODUKSI,
  StatusBadge,
} from "@/components/ui/status-badge";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { muatSpkList } from "@/modules/produksi/queries";
import { labelStatusSpk } from "@/modules/produksi/spk-status";
import { useProduksiActor } from "../context/actor-context";
import type { SpkFilterTab, SpkItem } from "./types";


export function PerintahProduksiScreen() {
  const [spkList, setSpkList] = useState<SpkItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { can, activeRole } = useProduksiActor();
  const canCreate = can("create_spk");

  useEffect(() => {
    let aktif = true;
    muatSpkList().then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setSpkList(hasil.data);
      else setError(hasil.message);
    });
    return () => {
      aktif = false;
    };
  }, []);

  const counts = useMemo(() => {
    return {
      semua: spkList?.length ?? 0,
      direncanakan: spkList?.filter((s) => s.filterCategory === "direncanakan").length ?? 0,
      menunggu_bahan: spkList?.filter((s) => s.filterCategory === "menunggu_bahan").length ?? 0,
      diproses: spkList?.filter((s) => s.filterCategory === "diproses").length ?? 0,
      hasil_dicatat: spkList?.filter((s) => s.filterCategory === "hasil_dicatat").length ?? 0,
    };
  }, [spkList]);

  const columns = useMemo<DataTableColumn<SpkItem>[]>(
    () => [
      {
        id: "nomor_spk",
        header: "Perintah",
        sortValue: (item) => item.nomorSpk,
        render: (item) => (
          <div>
            <p className="font-semibold text-[color:var(--ink-900)]">
              {item.nomorSpk}
            </p>
            <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              {item.sumberInfo}
            </p>
          </div>
        ),
      },
      {
        id: "produk",
        header: "Produk",
        sortValue: (item) => item.produkNama,
        render: (item) => item.produkNama,
      },
      {
        id: "jumlah",
        header: "Jumlah",
        align: "right",
        sortValue: (item) => item.jumlahLembar,
        render: (item) => `${item.jumlahLembar.toLocaleString("id-ID")} lembar`,
      },
      {
        id: "jadwal",
        header: "Jadwal",
        sortValue: (item) => item.tanggalMulaiISO,
        render: (item) => item.jadwalText,
      },
      {
        id: "status",
        header: "Status",
        sortValue: (item) => item.status,
        render: (item) =>
          STATUS_PERINTAH_PRODUKSI.some((option) => option.value === item.status) ? (
            <StatusBadge
              status={item.status}
              statuses={STATUS_PERINTAH_PRODUKSI}
              variant="compact"
            />
          ) : (
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
              {labelStatusSpk(item.status, STATUS_PERINTAH_PRODUKSI)}
            </span>
          ),
      },
      {
        id: "aksi",
        header: "Aksi",
        align: "right",
        render: (item) => (
          <TableActionLink
            href={`/produksi/perintah-produksi/${item.nomorSpk.toLowerCase()}`}
          >
            Lihat
          </TableActionLink>
        ),
      },
    ],
    [],
  );

  const table = useTableState(spkList ?? [], {
    columns,
    getFilterValue: (item: SpkItem) => item.filterCategory,
    initialFilterValue: "semua",
    matchAllFilterValue: "semua",
    emptyMessage: "Belum ada perintah produksi pada kategori ini.",
  });

  const tabs: { key: SpkFilterTab; label: string }[] = [
    { key: "semua", label: `Semua (${counts.semua})` },
    {
      key: "direncanakan",
      label:
        counts.direncanakan > 0
          ? `Direncanakan (${counts.direncanakan})`
          : "Direncanakan",
    },
    {
      key: "menunggu_bahan",
      label:
        counts.menunggu_bahan > 0
          ? `Menunggu bahan (${counts.menunggu_bahan})`
          : "Menunggu bahan",
    },
    {
      key: "diproses",
      label: counts.diproses > 0 ? `Diproses (${counts.diproses})` : "Diproses",
    },
    {
      key: "hasil_dicatat",
      label:
        counts.hasil_dicatat > 0
          ? `Hasil dicatat (${counts.hasil_dicatat})`
          : "Hasil dicatat",
    },
  ];


  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Perintah produksi" variant="cycle" />
        <ErrorState judul="Data perintah produksi tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!spkList) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Perintah produksi" variant="cycle" />
        <LoadingState judul="Memuat perintah produksi..." variant="inline" />
      </div>
    );
  }
  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        description="Satu perintah produksi (SPK) untuk satu produk dan jadwal. Kebutuhan bahan dihitung dari data produksi."
        title="Perintah produksi"
        variant="cycle"
      />


      {/* Primary Action Button */}
      <div className="mt-5 flex items-center gap-3">
        {canCreate ? (
          <Link
            href="/produksi/perintah-produksi/tambah"
            className={submitButtonClassName()}
          >
            Tambah perintah produksi
          </Link>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--ink-200)] bg-[var(--bg-subtle)] px-[var(--space-4)] py-2 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
            <span>Pembuatan SPK dibatasi hanya untuk peran <strong>Produksi</strong> (Aktor saat ini: {activeRole})</span>
          </div>
        )}
      </div>

      {/* Card Daftar Perintah Produksi */}
      <section className="shadow-card mt-5 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)] transition-all duration-[var(--motion-fast)] ease-out hover:shadow-[var(--shadow-md)]">
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          Daftar perintah produksi
        </h2>

        <SegmentedTabs
          eased
          items={tabs}
          onValueChange={(key) => table.setFilterValue(key)}
          semantics="filter"
          value={table.filterValue}
        />

        <DataTable
          caption="Daftar perintah produksi"
          columns={columns}
          emptyMessage={table.emptyMessage}
          onPageChange={table.onPageChange}
          onSortChange={table.onSortChange}
          page={table.page}
          rowKey={(item) => item.id}
          rows={table.visibleRows}
          sort={table.sort}
          totalItems={table.totalItems}
          variant="compact"
        />
      </section>
    </div>
  );
}
