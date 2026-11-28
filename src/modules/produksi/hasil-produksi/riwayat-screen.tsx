"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { muatRiwayatHasil } from "@/modules/produksi/queries";
import { langkahSpkDariStatus } from "@/modules/produksi/spk-status";
import type { RiwayatHasilData } from "./types";

type RiwayatRow = RiwayatHasilData["kejadian"][number];

const KOLOM_RIWAYAT: readonly DataTableColumn<RiwayatRow>[] = [
  {
    id: "waktu",
    header: "Waktu",
    render: (row) => (
      <span className="tabular-nums">{row.waktu}</span>
    ),
    sortValue: (row) => row.waktu,
  },
  {
    id: "kejadian",
    header: "Kejadian",
    render: (row) => row.kejadian,
    sortValue: (row) => row.kejadian,
  },
  {
    id: "oleh",
    header: "Oleh",
    render: (row) => row.oleh,
    sortValue: (row) => row.oleh,
  },
];

const EMPTY_MESSAGE =
  "Belum ada hasil produksi yang dicatat untuk perintah ini.";


function RiwayatHasilSpkContent({ initialNomorSpk }: { initialNomorSpk?: string }) {
  const [data, setData] = useState<RiwayatHasilData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dimuat, setDimuat] = useState(false);

  useEffect(() => {
    if (!initialNomorSpk) return;
    let aktif = true;
    muatRiwayatHasil(initialNomorSpk).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) setError(hasil.message);
      else setData(hasil.data);
      setDimuat(true);
    });
    return () => {
      aktif = false;
    };
  }, [initialNomorSpk]);

  const summary = data;

  const riwayatRows = useMemo(
    () => summary?.kejadian ?? [],
    [summary],
  );
  const tabel = useTableState(riwayatRows, { columns: KOLOM_RIWAYAT });


  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <ErrorState judul="Riwayat tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!dimuat) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat riwayat..." variant="inline" />
      </div>
    );
  }

  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        title={summary?.nomorSpk ?? initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"}
        variant="cycle"
      />

      {summary && (
        <Notice
          title={`Hasil ${summary.nomorSpk} tercatat`}
          tone="success"
          variant="card"
        >
          <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)]">
            {summary.jumlahJadi} lembar {summary.produkNama} menunggu
            pemeriksaan QC. Scrap {summary.scrapText} dicatat untuk
            perhitungan biaya.
          </p>
        </Notice>
      )}

      <SpkStepper activeStep={langkahSpkDariStatus("HASIL_DICATAT")} />

      {/* Card Riwayat */}
      <section className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          Riwayat
        </h2>

        <DataTable
          caption="Riwayat hasil produksi"
          columns={KOLOM_RIWAYAT}
          emptyMessage={EMPTY_MESSAGE}
          onPageChange={tabel.onPageChange}
          onSortChange={tabel.onSortChange}
          page={tabel.page}
          rowKey={(row) => `${row.waktu}|${row.kejadian}|${row.oleh}`}
          rows={tabel.visibleRows}
          sort={tabel.sort}
          totalItems={tabel.totalItems}
          variant="compact"
        />
      </section>
    </div>
  );
}

export function RiwayatHasilSpkScreen({ nomorSpk }: { nomorSpk?: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat riwayat..." variant="inline" />}>
      <RiwayatHasilSpkContent initialNomorSpk={nomorSpk} />
    </Suspense>
  );
}
