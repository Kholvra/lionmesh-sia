"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { TableActionLink } from "@/components/ui/table-action-link";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { keluarkanBahanUntukSpk, ubahStatusSpk } from "@/modules/produksi/actions";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { hitungKebutuhanBahan } from "@/modules/produksi/kebutuhan-bahan";
import { muatSpkDetail } from "@/modules/produksi/queries";
import type { SpkDetailData, StatusSpkInti } from "./types";
import { langkahSpkDariStatus } from "@/modules/produksi/spk-status";

const BULAN_LENGKAP_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatJadwalLengkap(mulaiISO: string, selesaiISO: string, fallback: string): string {
  if (!mulaiISO || !selesaiISO) return fallback;
  const [y1, m1, d1] = mulaiISO.split("-").map(Number);
  const [y2, m2, d2] = selesaiISO.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return fallback;
  if (y1 === y2 && m1 === m2) {
    return `${d1}–${d2} ${BULAN_LENGKAP_ID[m1 - 1]} ${y1}`;
  }
  return `${d1} ${BULAN_LENGKAP_ID[m1 - 1]}–${d2} ${BULAN_LENGKAP_ID[m2 - 1]} ${y2}`;
}

type KebutuhanBahanBaris = {
  id: string;
  bahan: string;
  perLembar: string;
  total: string;
  tersedia: string;
};


function DetailSpkContent({ initialNomorSpk }: { initialNomorSpk?: string }) {
  const searchParams = useSearchParams();
  const isJustSaved = searchParams.get("saved") === "1";
  const [data, setData] = useState<SpkDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { can } = useProduksiActor();
  const [notifikasi, setNotifikasi] = useState<string | null>(null);
  const [qtyIssue, setQtyIssue] = useState("");
  const [pending, startTransition] = useTransition();

  const transisi: Partial<Record<StatusSpkInti, { tujuan: StatusSpkInti; aksi: string; label: string }>> = {
    DIRENCANAKAN: { tujuan: "CEK_BAHAN", aksi: "CEK_BAHAN", label: "Ajukan cek bahan" },
    CEK_BAHAN: { tujuan: "BAHAN_CUKUP", aksi: "CEK_BAHAN", label: "Tandai bahan cukup" },
    BAHAN_CUKUP: { tujuan: "BERJALAN", aksi: "MULAI", label: "Mulai produksi" },
    BAHAN_SIAP: { tujuan: "BERJALAN", aksi: "MULAI", label: "Mulai produksi" },
  };

  const kirimStatus = () => {
    if (!currentSpk || !statusLanjutan) return;
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("versi", String(currentSpk.versiDokumen));
    formData.set("status_tujuan", statusLanjutan.tujuan);
    formData.set("aksi", statusLanjutan.aksi);
    startTransition(async () => {
      const hasil = await ubahStatusSpk(formData);
      setNotifikasi(hasil.ok ? `Status diperbarui menjadi ${statusLanjutan.tujuan}.` : hasil.message);
    });
  };

  const kirimIssue = () => {
    if (!currentSpk || !relatedBom || !qtyIssue) return;
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("produk_id", relatedBom.komponenProdukId);
    formData.set("satuan_id", relatedBom.satuanId);
    formData.set("gudang_id", currentSpk.gudangId);
    formData.set("qty_keluar", qtyIssue);
    formData.set("tanggal", new Date().toISOString());
    startTransition(async () => {
      const hasil = await keluarkanBahanUntukSpk(formData);
      setNotifikasi(hasil.ok ? "Pengeluaran bahan tercatat." : hasil.message);
    });
  };

  useEffect(() => {
    if (!initialNomorSpk) return;
    let aktif = true;
    muatSpkDetail(initialNomorSpk).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setData(hasil.data);
      else setError(hasil.message);
    });
    return () => {
      aktif = false;
    };
  }, [initialNomorSpk]);

  const currentSpk = data?.spk ?? null;
  const statusLanjutan = transisi[currentSpk?.statusInti as StatusSpkInti];
  const relatedBom = data?.bom ?? null;

  const kebutuhanBahan = useMemo(
    () =>
      currentSpk && relatedBom
        ? hitungKebutuhanBahan(currentSpk.jumlahLembar, relatedBom, data?.stokTon ?? null)
        : null,
    [currentSpk, relatedBom, data?.stokTon],
  );

  const activeStep = langkahSpkDariStatus(currentSpk?.status);
  const jadwalLengkap = currentSpk
    ? formatJadwalLengkap(
        currentSpk.tanggalMulaiISO,
        currentSpk.tanggalSelesaiISO,
        currentSpk.jadwalText,
      )
    : "";
  const versiBomKeterangan = currentSpk
    ? `${currentSpk.versiBom} · ${currentSpk.sumberInfo}`
    : "";

  const kebutuhanBahanRows = useMemo<KebutuhanBahanBaris[]>(
    () =>
      relatedBom && kebutuhanBahan
        ? [
            {
              id: relatedBom.komponenProdukId,
              bahan: `${relatedBom.komponenNama} · ${relatedBom.komponenKode}`,
              perLembar: kebutuhanBahan.perLembarText,
              total: kebutuhanBahan.totalTonText,
              tersedia: kebutuhanBahan.tersediaTonText,
            },
          ]
        : [],
    [kebutuhanBahan, relatedBom],
  );

  const columns = useMemo<DataTableColumn<KebutuhanBahanBaris>[]>(
    () => [
      {
        id: "bahan",
        header: "Bahan",
        sortValue: (row) => row.bahan,
        render: (row) => row.bahan,
      },
      {
        id: "per_lembar",
        header: "Per lembar",
        align: "right",
        sortValue: (row) => row.perLembar,
        render: (row) => row.perLembar,
      },
      {
        id: "total",
        header: "Total",
        align: "right",
        sortValue: (row) => row.total,
        render: (row) => <span className="font-medium">{row.total}</span>,
      },
      {
        id: "tersedia",
        header: "Tersedia",
        align: "right",
        sortValue: (row) => row.tersedia,
        render: (row) => row.tersedia,
      },
    ],
    [],
  );

  const table = useTableState(kebutuhanBahanRows, {
    columns,
    emptyMessage: "Belum ada kebutuhan bahan yang dapat dihitung.",
  });

  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <ErrorState judul="Data SPK tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat data SPK..." variant="inline" />
      </div>
    );
  }

  if (!currentSpk || !relatedBom || !kebutuhanBahan) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <EmptyState
          judul="Perintah produksi atau versi BOM terkait tidak ditemukan."
          variant="inline"
        />
      </div>
    );
  }

  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      {notifikasi && <Notice className="mt-3" tone="info" variant="card">{notifikasi}</Notice>}
      <PageHeader
        title={currentSpk.nomorSpk}
        variant="cycle"
      />

      {isJustSaved && (
        <Notice
          title={`${currentSpk.nomorSpk} tersimpan`}
          tone="success"
          variant="card"
        >
          <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)]">
            Status Direncanakan. SPK masuk daftar Gudang untuk dicek bahannya.
          </p>
        </Notice>
      )}

      <SpkStepper
        activeStep={activeStep}
        completedMarker="number"
        connectorTone="neutral"
        hoverable
      />

      {/* Card 1: Perintah produksi */}
      <section className="shadow-card mt-4 rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-5">
        <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
          Perintah produksi
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <p className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Produk</p>
            <p className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
              {currentSpk.produkNama} ·{" "}
              {currentSpk.jumlahLembar.toLocaleString("id-ID")} lembar
            </p>
          </div>

          <div>
            <p className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Jadwal</p>
            <p className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
              {jadwalLengkap} · Mesin ditentukan saat pelaksanaan
            </p>
          </div>

          <div>
            <p className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Versi BOM</p>
            <p className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
              {versiBomKeterangan}
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Kebutuhan bahan (otomatis) */}
      <section className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-5">
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          Kebutuhan bahan (otomatis)
        </h2>

        <DataTable
          caption={`Kebutuhan bahan otomatis untuk ${currentSpk.nomorSpk}`}
          columns={columns}
          emptyMessage={table.emptyMessage}
          onPageChange={table.onPageChange}
          onSortChange={table.onSortChange}
          page={table.page}
          rowKey={(row) => row.id}
          rows={table.visibleRows}
          sort={table.sort}
          totalItems={table.totalItems}
          variant="compact"
        />
      </section>

      {/* Navigational link: only true actions stay primary. */}
      <div className="mt-5">
        <TableActionLink
          href={`/produksi/pembelian-bahan?spk=${currentSpk.nomorSpk.toLowerCase()}`}
        >
          Lihat status bahan
        </TableActionLink>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {statusLanjutan && can("check_stok_bahan") && (
          <SubmitButton
            type="button"
            variant="secondary"
            busy={pending}
            busyLabel="Memproses status..."
            onClick={kirimStatus}
          >
            {statusLanjutan.label}
          </SubmitButton>
        )}
        {can("issue_bahan_gudang") && (
          <>
            <input type="number" min="0" step="0.0001" value={qtyIssue} onChange={(e) => setQtyIssue(e.target.value)} placeholder="Qty keluar (ton)" className="w-[calc(var(--space-10)*4+var(--space-5))] rounded-[var(--radius-md)] border border-[color:var(--border-subtle)] px-3 py-2 text-[length:var(--font-size-body-sm)]" />
            <SubmitButton
              type="button"
              busy={pending}
              busyLabel="Mencatat bahan..."
              onClick={kirimIssue}
            >
              Keluarkan bahan
            </SubmitButton>
          </>
        )}
      </div>
    </div>
  );
}

export function DetailSpkScreen({ nomorSpk }: { nomorSpk?: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat data SPK..." variant="inline" />}>
      <DetailSpkContent initialNomorSpk={nomorSpk} />
    </Suspense>
  );
}
