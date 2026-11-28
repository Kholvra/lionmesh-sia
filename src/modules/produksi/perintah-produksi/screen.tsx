"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import {
  STATUS_PERINTAH_PRODUKSI,
  StatusBadge,
} from "@/components/ui/status-badge";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { muatSpkList } from "@/modules/produksi/queries";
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

  const table = useTableState(spkList ?? [], {
    getFilterValue: (item: SpkItem) => item.filterCategory,
    initialFilterValue: "semua",
    matchAllFilterValue: "semua",
    pageSize: spkList?.length || 1,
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
            className="inline-flex items-center justify-center rounded-[8px] bg-[var(--brand-500)] px-4 py-2.5 text-[13px] font-semibold text-[color:var(--text-on-brand)] shadow-2xs transition-all duration-150 ease-out hover:bg-[var(--brand-600)] hover:text-[color:var(--text-on-brand-pressed)] active:scale-[0.98]"
          >
            Tambah perintah produksi
          </Link>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-[8px] border border-slate-200 bg-slate-100 px-3.5 py-2 text-[12px] text-slate-500">
            <span>Pembuatan SPK dibatasi hanya untuk peran <strong>Produksi</strong> (Aktor saat ini: {activeRole})</span>
          </div>
        )}
      </div>

      {/* Card Daftar Perintah Produksi */}
      <section className="shadow-card mt-5 flex flex-col gap-[14px] rounded-[10px] border border-transparent bg-white p-[20px] transition-all duration-150 ease-out hover:shadow-md">
        <h2 className="text-[15px] leading-none font-semibold text-[color:var(--ink-900)]">
          Daftar perintah produksi
        </h2>

        <SegmentedTabs
          eased
          items={tabs}
          onValueChange={(key) => table.setFilterValue(key)}
          value={table.filterValue}
        />

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[var(--bg-subtle)] text-[12px] font-semibold text-[color:var(--text-muted)]">
                <th className="rounded-l-[6px] px-[12px] py-2.5">Perintah</th>
                <th className="px-[12px] py-2.5">Produk</th>
                <th className="px-[12px] py-2.5">Jumlah</th>
                <th className="px-[12px] py-2.5">Jadwal</th>
                <th className="px-[12px] py-2.5">Status</th>
                <th className="rounded-r-[6px] px-[12px] py-2.5 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border-subtle)]/80">
              {table.visibleRows.map((item) => (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-[12px] py-4">
                    <p className="text-[13px] font-semibold text-[color:var(--ink-900)]">
                      {item.nomorSpk}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[color:var(--text-muted)]">
                      {item.sumberInfo}
                    </p>
                  </td>
                  <td className="px-[12px] py-4 text-[13px] text-[color:var(--ink-900)]">
                    {item.produkNama}
                  </td>
                  <td className="px-[12px] py-4 text-[13px] text-[color:var(--ink-900)] tabular-nums">
                    {item.jumlahLembar.toLocaleString("id-ID")} lembar
                  </td>
                  <td className="px-[12px] py-4 text-[13px] text-[color:var(--ink-900)] tabular-nums">
                    {item.jadwalText}
                  </td>
                  <td className="px-[12px] py-4">
                    <StatusBadge
                      status={item.status}
                      statuses={STATUS_PERINTAH_PRODUKSI}
                      variant="compact"
                    />
                  </td>
                  <td className="px-[12px] py-4 text-right">
                    <TableActionLink
                      href={`/produksi/perintah-produksi/${item.nomorSpk.toLowerCase()}`}
                    >
                      Lihat
                    </TableActionLink>
                  </td>
                </tr>
              ))}

              {table.isEmpty && (
                <tr>
                  <td colSpan={6}>
                  <div className="py-8 text-center">
                    <EmptyState
                      judul="Belum ada perintah produksi pada kategori ini."
                      variant="inline"
                    />
                  </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
