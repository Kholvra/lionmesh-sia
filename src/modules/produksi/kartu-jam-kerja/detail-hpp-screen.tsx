"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { MetricCardGrid } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  STATUS_POSTING_HPP,
  StatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { formatTanggal, formatTanggalWaktu } from "@/lib/format/date";
import { formatRpLedger, formatRupiah } from "@/lib/format/money";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { bebankanOverheadKeSpk, postingHppFinal } from "@/modules/produksi/actions";
import { muatHppDetail } from "@/modules/produksi/queries-lanjutan";
import type { HppSpkSummary } from "./types";

type KomponenRow = {
  id: string;
  komponen: string;
  rumus: string;
  dokumen: string;
  subtotalRp: number;
  total?: boolean;
  negatif?: boolean;
};

type JurnalRow = {
  id: string;
  akun: string;
  keterangan: string;
  debit: number;
  kredit: number;
};

const rupiahCents = (nilai: number) => BigInt(Math.round(nilai)) * BigInt(100);

/** Posted documents carry a date label; raw event timestamps are ISO datetimes. */
function formatWaktuServer(nilai?: string): string {
  if (!nilai) return "—";
  return /^\d{4}-\d{2}-\d{2}T/.test(nilai)
    ? formatTanggalWaktu(nilai)
    : formatTanggal(nilai);
}

const kolomKomponen: DataTableColumn<KomponenRow>[] = [
  {
    id: "komponen",
    header: "Komponen Biaya",
    sortValue: (row) => Number(row.id),
    render: (row) => (
      <span
        className={
          row.total
            ? "font-bold text-[color:var(--ink-900)]"
            : "font-medium text-[color:var(--ink-900)]"
        }
      >
        {row.komponen}
      </span>
    ),
  },
  {
    id: "rumus",
    header: "Rumus / Perhitungan",
    sortValue: (row) => row.rumus,
    render: (row) => (
      <span className="text-[color:var(--text-muted)]">{row.rumus}</span>
    ),
  },
  {
    id: "dokumen",
    header: "Dokumen Sumber",
    sortValue: (row) => row.dokumen,
    render: (row) => (
      <span
        className={
          row.negatif
            ? "font-medium text-[color:var(--text-muted)]"
            : "font-medium text-[color:var(--brand-700)]"
        }
      >
        {row.dokumen}
      </span>
    ),
  },
  {
    id: "subtotal",
    header: "Subtotal Biaya (Rp)",
    align: "right",
    sortValue: (row) => row.subtotalRp,
    render: (row) => {
      if (row.total) {
        return (
          <span className="font-bold text-[length:var(--font-size-title)] text-[color:var(--status-warning-text)] tabular-nums">
            {formatRupiah(rupiahCents(row.subtotalRp))}
          </span>
        );
      }
      if (row.negatif) {
        return (
          <span className="font-semibold text-[color:var(--status-success-text)] tabular-nums">
            {formatRpLedger(-rupiahCents(row.subtotalRp))}
          </span>
        );
      }
      return (
        <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
          {formatRupiah(rupiahCents(row.subtotalRp))}
        </span>
      );
    },
  },
];

const kolomJurnal: DataTableColumn<JurnalRow>[] = [
  {
    id: "akun",
    header: "Nama Akun (Simulasi)",
    sortValue: (row) => row.akun,
    render: (row) => (
      <span className="font-medium text-[color:var(--ink-900)]">{row.akun}</span>
    ),
  },
  {
    id: "keterangan",
    header: "Keterangan Transaksi",
    sortValue: (row) => row.keterangan,
    render: (row) => (
      <span className="text-[color:var(--text-muted)]">{row.keterangan}</span>
    ),
  },
  {
    id: "debit",
    header: "Debit Simulasi (Rp)",
    align: "right",
    sortValue: (row) => row.debit,
    render: (row) =>
      row.debit > 0 ? formatRupiah(rupiahCents(row.debit)) : "—",
  },
  {
    id: "kredit",
    header: "Kredit Simulasi (Rp)",
    align: "right",
    sortValue: (row) => row.kredit,
    render: (row) =>
      row.kredit > 0 ? formatRupiah(rupiahCents(row.kredit)) : "—",
  },
];

function DetailHppContent({ nomorSpk }: { nomorSpk: string }) {
  const router = useRouter();
  const [hppData, setHppData] = useState<HppSpkSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dimuat, setDimuat] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [pending, startTransition] = useTransition();
  const { can, activeRole } = useProduksiActor();
  const canPostHpp = can("post_final_hpp");
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [dlhInput, setDlhInput] = useState("");

  const bebankanOverhead = () => {
    if (!hppData || !dlhInput) return;
    const formData = new FormData();
    formData.set("wo_id", hppData.woId);
    formData.set("dlh", dlhInput);
    formData.set("tanggal", new Date().toISOString());
    startTransition(async () => {
      const hasil = await bebankanOverheadKeSpk(formData);
      if (!hasil.ok) {
        setNotification({ type: "error", message: hasil.message });
        return;
      }
      const diperbarui = await muatHppDetail(nomorSpk);
      if (diperbarui.ok && diperbarui.data) setHppData(diperbarui.data);
      setNotification({
        type: "success",
        message: `Overhead ${dlhInput} DLH dibebankan ke WIP ${hppData.nomorSpk}.`,
      });
    });
  };
  useEffect(() => {
    if (!nomorSpk) return;
    let aktif = true;
    muatHppDetail(nomorSpk).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) setError(hasil.message);
      else setHppData(hasil.data);
      setDimuat(true);
    });
    return () => {
      aktif = false;
    };
  }, [nomorSpk, retryCount]);
  const handleRetry = () => {
    setError(null);
    setHppData(null);
    setDimuat(false);
    setRetryCount((count) => count + 1);
    router.refresh();
  };

  const handleProyeksiHppFinal = () => {
    if (!hppData) return;
    if (hppData.statusWo !== "SELESAI") {
      setNotification({
        type: "error",
        message: `Proyeksi HPP final hanya dihitung saat perintah SELESAI (status saat ini: ${hppData.statusWo}). Pembebanan sementara tetap tercatat di akun WIP.`,
      });
      return;
    }

    const formData = new FormData();
    formData.set("wo_id", hppData.woId);
    startTransition(async () => {
      const hasil = await postingHppFinal(formData);
      if (!hasil.ok) {
        setNotification({ type: "error", message: hasil.message });
        return;
      }
      const diperbarui = await muatHppDetail(nomorSpk);
      if (diperbarui.ok && diperbarui.data) setHppData(diperbarui.data);
      setNotification({
        type: "success",
        message: `Proyeksi HPP final ${hppData.nomorSpk} sebesar ${formatRupiah(rupiahCents(hppData.totalHppRp))} berhasil dihitung. Tabel jurnal di bawah ini adalah simulasi, bukan catatan buku besar yang diposting oleh layar ini.`,
      });
    });
  };
  const hppAction = !hppData ? null : hppData.statusPostingHpp === "FINAL_DIPOSTING" ? (
      <div className="inline-flex items-center gap-2">
        <StatusBadge
          status={hppData.statusPostingHpp}
          statuses={STATUS_POSTING_HPP}
          variant="compact"
        />
        <span className="text-[length:var(--font-size-caption)] font-semibold text-[color:var(--status-success-text)]">
          ({formatWaktuServer(hppData.tanggalPosting)})
        </span>
      </div>
    ) : canPostHpp ? (
      <SubmitButton
        busy={pending}
        busyLabel="Menghitung..."
        onClick={handleProyeksiHppFinal}
        size="sm"
        type="button"
      >
        Hitung proyeksi HPP final
      </SubmitButton>
    ) : (
      <div
        className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--ink-200)] bg-[var(--bg-subtle)] px-[var(--space-4)] py-2 text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]"
        title={`Proyeksi HPP final: wewenang Accounting (Aktor: ${activeRole})`}
      >
        Proyeksi HPP: Wewenang Accounting (Aktor: {activeRole})
      </div>
    );

  const komponenRows = useMemo<KomponenRow[]>(() => {
    if (!hppData) return [];
    return [
      {
        id: "1",
        komponen: "1. Biaya Bahan Baku",
        rumus: "Bahan terpakai × Harga rata bergerak persediaan",
        dokumen: hppData.sumberBahanDoc,
        subtotalRp: hppData.biayaBahanRp,
      },
      {
        id: "2",
        komponen: "2. Tenaga Kerja Langsung (TKL)",
        rumus: "Σ (Jam kerja per karyawan × Tarif per jam)",
        dokumen: hppData.sumberTklDoc,
        subtotalRp: hppData.biayaTklRp,
      },
      {
        id: "3",
        komponen: "3. Biaya Overhead Pabrik",
        rumus: `${hppData.totalDlh} DLH × Tarif Predeterminasi (${formatRupiah(rupiahCents(hppData.tarifOverheadPerDlh))}/DLH)`,
        dokumen: hppData.sumberOverheadDoc,
        subtotalRp: hppData.biayaOverheadRp,
      },
      {
        id: "4",
        komponen: "4. Biaya Rework QC",
        rumus: "Bahan tambahan + Jam kerja rework mesin las",
        dokumen: "Catatan QC",
        subtotalRp: hppData.biayaReworkRp,
      },
      {
        id: "5",
        komponen: "5. Reject Abnormal (Pengurang)",
        rumus: "Kerugian produksi di atas batas toleransi",
        dokumen: "Dari keputusan QC",
        subtotalRp: hppData.rejectAbnormalRp,
        negatif: true,
      },
      {
        id: "6",
        komponen: "Total HPP (1 + 2 + 3 + 4 − 5)",
        rumus: "",
        dokumen: "",
        subtotalRp: hppData.totalHppRp,
        total: true,
      },
    ];
  }, [hppData]);

  const jurnalRows = useMemo<JurnalRow[]>(() => {
    if (!hppData) return [];
    return [
      {
        id: "tkl-debit",
        akun: "11400 · Barang Dalam Proses (WIP)",
        debit: hppData.biayaTklRp,
        kredit: 0,
        keterangan: "Pembebanan Tenaga Kerja Langsung",
      },
      {
        id: "tkl-kredit",
        akun: "51200 · Beban Tenaga Kerja Langsung",
        debit: 0,
        kredit: hppData.biayaTklRp,
        keterangan: "Alokasi jam kerja TKL",
      },
      {
        id: "overhead-debit",
        akun: "11400 · Barang Dalam Proses (WIP)",
        debit: hppData.biayaOverheadRp,
        kredit: 0,
        keterangan: "Pembebanan Overhead Pabrik",
      },
      {
        id: "overhead-kredit",
        akun: "51300 · Overhead Pabrik Dibebankan",
        debit: 0,
        kredit: hppData.biayaOverheadRp,
        keterangan: `${hppData.totalDlh} DLH × ${formatRupiah(rupiahCents(hppData.tarifOverheadPerDlh))}`,
      },
      {
        id: "hpp-debit",
        akun: "11300 · Persediaan Barang Jadi",
        debit: hppData.totalHppRp,
        kredit: 0,
        keterangan: `Penyelesaian ${hppData.jumlahLulus} lembar ${hppData.produkNama}`,
      },
      {
        id: "wip-kredit",
        akun: "11400 · Barang Dalam Proses (WIP)",
        debit: 0,
        kredit: hppData.totalHppRp,
        keterangan: "Penutupan WIP ke Barang Jadi",
      },
    ];
  }, [hppData]);

  const tabelKomponen = useTableState(komponenRows, {
    columns: kolomKomponen,
    emptyMessage: "Komponen biaya belum tersedia.",
  });
  const tabelJurnal = useTableState(jurnalRows, {
    columns: kolomJurnal,
    emptyMessage: "Proyeksi jurnal belum tersedia.",
  });

  if (error) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <ErrorState
          judul="Rincian HPP tidak dapat dimuat."
          teks={error}
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  if (!dimuat) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat rincian HPP..." variant="inline" />
      </div>
    );
  }

  if (!hppData) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <EmptyState
          judul="Rincian HPP untuk perintah ini tidak tersedia."
          variant="inline"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">

      {canPostHpp && (
        <section className="shadow-card mt-4 rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">Bebankan overhead ke WIP</h2>
          <p className="mt-1 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
            Tarif: {formatRupiah(rupiahCents(hppData.tarifOverheadPerDlh))} / DLH
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Input
              aria-label="Jumlah DLH"
              className="w-[calc(var(--space-10)*4+var(--space-5))]"
              min="0"
              onChange={(e) => setDlhInput(e.target.value)}
              placeholder="Jumlah DLH"
              step="0.0001"
              type="number"
              value={dlhInput}
            />
            <SubmitButton
              busy={pending}
              busyLabel="Membebankan..."
              onClick={bebankanOverhead}
              size="sm"
              type="button"
              variant="secondary"
            >
              Bebankan overhead
            </SubmitButton>
          </div>
        </section>
      )}
      <PageHeader
        actions={hppAction}
        description={`${hppData.produkNama} · ${hppData.jumlahLulus} lembar lulus QC · Jadwal ${hppData.jadwalText}`}
        title={`Rincian HPP ${hppData.nomorSpk}`}
        variant="cycle"
      />

      {notification && (
        <ActionStateNotice
          className="mt-4"
          judulGagal="Gagal"
          judulSukses="Berhasil"
          state={{
            message: notification.message,
            ok: notification.type === "success",
          }}
          variant="banner"
        />
      )}

      <MetricCardGrid
        className="mt-5"
        columns={3}
        items={[
          {
            hint: "Akumulasi 5 komponen biaya",
            label: "Total HPP Perintah",
            value: formatRupiah(rupiahCents(hppData.totalHppRp)),
          },
          {
            hint: `Total HPP ÷ ${hppData.jumlahLulus} lembar lulus`,
            label: "HPP per Lembar",
            tone: "warning",
            value: formatRupiah(rupiahCents(hppData.hppPerUnitRp)),
          },
          {
            hint:
              hppData.statusPostingHpp === "FINAL_DIPOSTING"
                ? "Status final dari data server"
                : "Pembebanan WIP berjalan",
            label: "Status Dokumen SPK",
            value: hppData.statusWo,
          },
        ]}
      />

      {/* Breakdown 5 Komponen Sesuai Rumus Mengikat */}
      <section className="shadow-card mt-5 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
        <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
          Rincian Komponen Biaya & Dokumen Sumber (Rumus Mengikat)
        </h2>

        <DataTable
          caption="Rincian komponen biaya dan dokumen sumber HPP"
          columns={kolomKomponen}
          emptyMessage="Komponen biaya belum tersedia."
          onPageChange={tabelKomponen.onPageChange}
          onSortChange={tabelKomponen.onSortChange}
          page={tabelKomponen.page}
          rowKey={(row) => row.id}
          rows={tabelKomponen.visibleRows}
          sort={tabelKomponen.sort}
          totalItems={tabelKomponen.totalItems}
          variant="compact"
        />
      </section>

      {/* Simulasi Jurnal Akuntansi */}
      <section className="shadow-card mt-5 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
        <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
          Simulasi Jurnal Akuntansi Biaya (Proyeksi)
        </h2>
        <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
          Tabel berikut adalah simulasi jurnal berimbang (Debit = Kredit) untuk
          proyeksi biaya, bukan catatan buku besar yang diposting oleh layar ini.
        </p>

        <DataTable
          caption="Simulasi jurnal akuntansi biaya (proyeksi)"
          columns={kolomJurnal}
          emptyMessage="Proyeksi jurnal belum tersedia."
          onPageChange={tabelJurnal.onPageChange}
          onSortChange={tabelJurnal.onSortChange}
          page={tabelJurnal.page}
          rowKey={(row) => row.id}
          rows={tabelJurnal.visibleRows}
          sort={tabelJurnal.sort}
          totalItems={tabelJurnal.totalItems}
          variant="compact"
        />
      </section>
    </div>
  );
}

export function DetailHppScreen({ nomorSpk }: { nomorSpk?: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat rincian HPP..." variant="inline" />}>
      <DetailHppContent nomorSpk={nomorSpk ?? ""} />
    </Suspense>
  );
}
