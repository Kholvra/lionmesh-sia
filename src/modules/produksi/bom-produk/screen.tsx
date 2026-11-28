"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { submitButtonClassName } from "@/components/ui/submit-button";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { muatBomProduk } from "@/modules/produksi/queries";
import { useProduksiActor } from "../context/actor-context";
import type { BomItem } from "./types";
function formatKomponenPerLembar(item: BomItem): string {
  const formattedKg = item.jumlahPerLembarKg.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  return `${formattedKg} kg ${item.komponenNama.toLowerCase()}`;
}

function buatKolomBom(
  canEdit: boolean,
  activeRole: string | null,
): readonly DataTableColumn<BomItem>[] {
  return [
    {
      id: "produk",
      header: "Produk",
      render: (item) => (
        <>
          <p className="text-[length:var(--font-size-body-sm)] leading-none font-semibold text-[color:var(--ink-900)]">
            {item.produkNama}
          </p>
          <p className="mt-[var(--space-2)] text-[length:var(--font-size-caption)] leading-none font-normal text-[color:var(--text-muted)]">
            {item.produkKode}
          </p>
        </>
      ),
      sortValue: (item) => item.produkNama,
    },
    {
      id: "versi",
      header: "Versi berlaku",
      render: (item) => `v${item.versiNumber}`,
      sortValue: (item) => item.versiNumber,
    },
    {
      id: "berlaku",
      header: "Berlaku dari",
      render: (item) => item.berlakuDari,
      sortValue: (item) => item.berlakuDariISO,
    },
    {
      id: "toleransi",
      header: "Toleransi scrap · reject",
      render: (item) => (
        <span className="inline-grid grid-cols-3 items-center tabular-nums">
          <span>{item.toleransiScrap}</span>
          <span className="text-center text-[color:var(--text-muted)]">·</span>
          <span>{item.toleransiReject}</span>
        </span>
      ),
      sortValue: (item) => item.toleransiScrap,
    },
    {
      id: "komponen",
      header: "Komponen per lembar",
      render: (item) => formatKomponenPerLembar(item),
      sortValue: (item) => formatKomponenPerLembar(item),
    },
    {
      id: "aksi",
      header: "Aksi",
      align: "right",
      render: (item) =>
        canEdit ? (
          <TableActionLink
            className="flex-col items-start text-left leading-tight"
            href={`/produksi/bom-produk/versi-baru?kode=${encodeURIComponent(item.produkKode)}`}
          >
            <span>Buat versi</span>
            <span>baru</span>
          </TableActionLink>
        ) : (
          <span
            className="inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] px-2 py-1 text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]"
            title="Hanya peran Produksi yang dapat membuat versi baru. Peran Anda saat ini hanya memiliki hak baca."
          >
            Hanya baca ({activeRole})
          </span>
        ),
    },
  ];
}


export function BomProdukScreen() {
  const [bomList, setBomList] = useState<BomItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { can, activeRole } = useProduksiActor();
  const canEdit = can("create_bom_version");

  useEffect(() => {
    let aktif = true;
    muatBomProduk().then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setBomList(hasil.data);
      else setError(hasil.message);
    });
    return () => {
      aktif = false;
    };
  }, []);

  const columns = useMemo(
    () => buatKolomBom(canEdit, activeRole),
    [canEdit, activeRole],
  );
  const table = useTableState(bomList ?? [], {
    columns,
    getFilterValues: (item: BomItem) => [
      item.produkNama,
      item.produkKode,
      item.komponenNama,
    ],
  });
  const emptyMessage = `Tidak ada produk BOM yang cocok dengan pencarian “${table.filterText}”.`;



  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Data produksi" variant="cycle" />
        <ErrorState judul="Data BOM tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!bomList) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Data produksi" variant="cycle" />
        <LoadingState judul="Memuat BOM..." variant="inline" />
      </div>
    );
  }
  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        description="Resep bahan per produk. Setiap perubahan dibuat sebagai versi baru; versi lama tetap tersimpan dan perintah produksi memakai versi yang dipilih saat dibuat."
        title="Data produksi"
        variant="cycle"
      />

      {/* Primary Action Button */}
      <div className="mt-5">
        <Link
          href="/produksi/bom-produk/versi-baru?mode=new"
          className={submitButtonClassName({ className: "px-4 py-[var(--space-2)]" })}
        >
          Buat BOM
        </Link>
      </div>

      {/* Main Table Card */}
      <section className="shadow-card mt-5 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)] transition-all duration-[var(--motion-fast)] ease-out hover:shadow-[var(--shadow-md)]">
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          BOM per produk
        </h2>

        {/* Search Input */}
        <div>
          <input
            type="text"
            value={table.filterText}
            onChange={(e) => table.setFilterText(e.target.value)}
            placeholder="Cari kode atau nama"
            className="w-full max-w-[calc(var(--space-16)*4+var(--space-8)+var(--space-3))] rounded-[var(--radius-md)] border border-[color:var(--border-subtle)] bg-[var(--bg-surface)] px-[var(--space-4)] py-2 text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)] placeholder:text-[color:var(--text-muted)] transition focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)] focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
          />
        </div>

        {/* Table */}
        <DataTable
          caption="Daftar BOM per produk"
          columns={columns}
          emptyMessage={emptyMessage}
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
