"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { MetricCardGrid } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ErrorState, LoadingState } from "@/components/ui/states";
import {
  STATUS_KATEGORI_PERSEDIAAAN,
  StatusBadge,
} from "@/components/ui/status-badge";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { tabLaporanProduksi } from "@/modules/produksi/auth/actor";
import { muatLaporan } from "@/modules/produksi/queries-pembelian-laporan";
import { formatRpCompact, formatRupiah } from "@/lib/format/money";
import type {
  LaporanData,
  LaporanProduksiRow,
  LaporanWipRow,
  RekapPersediaanRow,
} from "./types";

type LaporanTab = "produksi" | "wip" | "persediaan";
const rupiahCents = (rupiah: number) => BigInt(Math.round(rupiah)) * BigInt(100);

type BarisPersediaan = RekapPersediaanRow & { rowKey: string };

const KOLOM_PRODUKSI: DataTableColumn<LaporanProduksiRow>[] = [
  {
    id: "perintah",
    header: "Perintah",
    sortValue: (row) => row.nomorSpk,
    render: (row) => (
      <>
        <p className="font-semibold text-[color:var(--ink-900)]">
          {row.nomorSpk}
        </p>
        <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
          {row.tanggalSelesai}
        </p>
      </>
    ),
  },
  {
    id: "produk",
    header: "Produk",
    sortValue: (row) => row.produkNama,
    render: (row) => row.produkNama,
  },
  {
    id: "diproses",
    header: "Diproses",
    sortValue: (row) => row.jumlahDiproses,
    render: (row) => <span className="tabular-nums">{row.jumlahDiproses} lbr</span>,
  },
  {
    id: "lulus-qc",
    header: "Lolos QC",
    sortValue: (row) => row.lulusQc,
    render: (row) => (
      <span className="font-semibold text-[color:var(--status-success-text)] tabular-nums">
        {row.lulusQc} lbr
      </span>
    ),
  },
  {
    id: "rework",
    header: "Rework",
    sortValue: (row) => row.rework,
    render: (row) => (
      <span className="text-[color:var(--status-warning-text)] tabular-nums">
        {row.rework > 0 ? `${row.rework} lbr` : "—"}
      </span>
    ),
  },
  {
    id: "reject",
    header: "Reject",
    sortValue: (row) => row.reject,
    render: (row) => (
      <span className="text-[color:var(--status-danger-text)] tabular-nums">
        {row.reject > 0 ? `${row.reject} lbr` : "0"}
      </span>
    ),
  },
  {
    id: "yield",
    header: "Yield (%)",
    sortValue: (row) => row.yieldPersen,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {row.yieldPersen}%
      </span>
    ),
  },
  {
    id: "efisiensi",
    header: "Efisiensi Bahan",
    sortValue: (row) => row.efisiensiBahanPersen,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {row.efisiensiBahanPersen}%
      </span>
    ),
  },
  {
    id: "aksi",
    header: "Aksi",
    align: "right",
    render: (row) => (
      <TableActionLink
        href={`/produksi/perintah-produksi/${row.nomorSpk.toLowerCase()}`}
      >
        Lihat SPK
      </TableActionLink>
    ),
  },
];

const KOLOM_WIP: DataTableColumn<LaporanWipRow>[] = [
  {
    id: "perintah",
    header: "Perintah",
    sortValue: (row) => row.nomorSpk,
    render: (row) => (
      <>
        <p className="font-semibold text-[color:var(--ink-900)]">
          {row.nomorSpk}
        </p>
        <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
          Mulai {row.tanggalMulai}
        </p>
      </>
    ),
  },
  {
    id: "produk",
    header: "Produk",
    sortValue: (row) => row.produkNama,
    render: (row) => row.produkNama,
  },
  {
    id: "progress",
    header: "Progress",
    sortValue: (row) => row.selesaiLembar,
    render: (row) => (
      <span className="tabular-nums">
        {row.selesaiLembar} / {row.targetLembar} lbr
      </span>
    ),
  },
  {
    id: "bahan",
    header: "Bahan Terserap",
    sortValue: (row) => row.biayaBahanWipRp,
    render: (row) => (
      <span className="tabular-nums">
        {formatRupiah(rupiahCents(row.biayaBahanWipRp))}
      </span>
    ),
  },
  {
    id: "tkl",
    header: "TKL Terserap",
    sortValue: (row) => row.biayaTklWipRp,
    render: (row) => (
      <span className="tabular-nums">
        {formatRupiah(rupiahCents(row.biayaTklWipRp))}
      </span>
    ),
  },
  {
    id: "overhead",
    header: "Overhead",
    sortValue: (row) => row.biayaOverheadWipRp,
    render: (row) => (
      <span className="tabular-nums">
        {formatRupiah(rupiahCents(row.biayaOverheadWipRp))}
      </span>
    ),
  },
  {
    id: "total",
    header: "Total Nilai WIP (Rp)",
    align: "right",
    sortValue: (row) => row.totalSaldoWipRp,
    render: (row) => (
      <span className="font-semibold text-[color:var(--status-warning-text)] tabular-nums">
        {formatRupiah(rupiahCents(row.totalSaldoWipRp))}
      </span>
    ),
  },
];

const KOLOM_PERSEDIAAAN: DataTableColumn<BarisPersediaan>[] = [
  {
    id: "kategori",
    header: "Kategori",
    sortValue: (row) => row.kategori,
    render: (row) => (
      <StatusBadge
        status={row.kategori}
        statuses={STATUS_KATEGORI_PERSEDIAAAN}
        variant="compact"
      />
    ),
  },
  {
    id: "produk",
    header: "Kode & Nama Barang",
    sortValue: (row) => row.produkNama,
    render: (row) => (
      <>
        <p className="font-semibold text-[color:var(--ink-900)]">
          {row.produkNama}
        </p>
        <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
          {row.produkKode}
        </p>
      </>
    ),
  },
  {
    id: "kuantitas",
    header: "Kuantitas",
    sortValue: (row) => row.kuantitas,
    render: (row) => (
      <span className="font-medium tabular-nums">
        {row.kuantitas.toLocaleString("id-ID")} {row.satuan}
      </span>
    ),
  },
  {
    id: "harga",
    header: "Harga Rata-rata",
    sortValue: (row) => row.hargaRataRp,
    render: (row) => (
      <span className="text-[color:var(--text-muted)] tabular-nums">
        {formatRupiah(rupiahCents(row.hargaRataRp))}
      </span>
    ),
  },
  {
    id: "total",
    header: "Total Nilai Buku (Rp)",
    sortValue: (row) => row.totalNilaiRp,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {formatRupiah(rupiahCents(row.totalNilaiRp))}
      </span>
    ),
  },
  {
    id: "gudang",
    header: "Lokasi Gudang",
    sortValue: (row) => row.gudang,
    render: (row) => (
      <span className="text-[color:var(--text-muted)]">{row.gudang}</span>
    ),
  },
];

export function LaporanProduksiScreen() {
  const router = useRouter();
  const [periode, setPeriode] = useState("semua");
  const [laporan, setLaporan] = useState<LaporanData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState<LaporanTab>("produksi");
  const { can, activeRole } = useProduksiActor();

  const canViewProduksi = can("view_report_produksi");
  const canViewWip = can("view_report_wip");
  const canViewPersediaan = can("view_report_persediaan");

  const effectiveActiveTab: LaporanTab | null = useMemo(
    () => tabLaporanProduksi(activeRole, activeTab),
    [activeRole, activeTab],
  );

  const dataProduksi = laporan?.produksi ?? [];
  const dataWip = laporan?.wip ?? [];
  const dataPersediaan = laporan?.persediaan ?? [];
  const persediaanRows = useMemo<BarisPersediaan[]>(
    () => dataPersediaan.map((row, index) => ({ ...row, rowKey: String(index) })),
    [dataPersediaan],
  );
  const tabelProduksi = useTableState(dataProduksi, {
    columns: KOLOM_PRODUKSI,
    emptyMessage: "Belum ada hasil produksi pada periode ini.",
  });
  const tabelWip = useTableState(dataWip, {
    columns: KOLOM_WIP,
    emptyMessage: "Belum ada saldo WIP pada periode ini.",
  });
  const tabelPersediaan = useTableState(persediaanRows, {
    columns: KOLOM_PERSEDIAAAN,
    emptyMessage: "Belum ada rekap persediaan pada periode ini.",
  });

  useEffect(() => {
    let aktif = true;
    muatLaporan(periode, activeTab).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setLaporan(hasil.data);
      else setError(hasil.message);
    });
    return () => {
      aktif = false;
    };
  }, [periode, activeTab, retryCount]);

  const handleRetry = () => {
    setError(null);
    setLaporan(null);
    setRetryCount((count) => count + 1);
    router.refresh();
  };

  if (error) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <ErrorState
          judul="Laporan tidak dapat dimuat."
          teks={error}
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  if (!laporan) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat laporan..." variant="inline" />
      </div>
    );
  }

  if (effectiveActiveTab === null) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <ErrorState
          judul="Akses ditolak"
          teks="Peran Anda tidak memiliki akses ke laporan produksi. Hubungi administrator bila akses ini dibutuhkan."
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  // Perhitungan agregasi metrik
  const totalDiproses = dataProduksi.reduce((acc, c) => acc + c.jumlahDiproses, 0);
  const totalLulusQc = dataProduksi.reduce((acc, c) => acc + c.lulusQc, 0);
  const totalRework = dataProduksi.reduce((acc, c) => acc + c.rework, 0);
  const totalReject = dataProduksi.reduce((acc, c) => acc + c.reject, 0);

  const avgYield =
    totalDiproses > 0
      ? Number(((totalLulusQc / totalDiproses) * 100).toFixed(1))
      : 0;

  const avgEfisiensiBahan =
    dataProduksi.length > 0
      ? Number(
          (
            dataProduksi.reduce((acc, c) => acc + c.efisiensiBahanPersen, 0) /
            dataProduksi.length
          ).toFixed(1)
        )
      : 0;

  const totalNilaiWip = dataWip.reduce((acc, c) => acc + c.totalSaldoWipRp, 0);
  const totalNilaiPersediaan = dataPersediaan.reduce(
    (acc, c) => acc + c.totalNilaiRp,
    0
  );

  return (
    <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        actions={
          <div className="flex items-center gap-2">
            <label className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Periode:</label>
            <select
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              className="rounded-[var(--radius-md)] border border-[color:var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-[var(--space-2)] text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--ink-900)] shadow-[var(--shadow-sm)] focus:border-[color:var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
            >
              {(laporan.periodeOptions.length > 0
                ? laporan.periodeOptions
                : [{ value: "semua", label: "Semua periode" }]
              ).map((opsi) => (
                <option key={opsi.value} value={opsi.value}>
                  {opsi.label}
                </option>
              ))}
            </select>
          </div>
        }
        description="Ringkasan hasil pabrik, analisis yield dan efisiensi bahan standar BOM, posisi WIP, serta rekapitulasi persediaan."
        title="Laporan produksi & efisiensi"
        variant="cycle"
      />

      <MetricCardGrid
        className="mt-5"
        columns={4}
        items={[
          {
            hint: `Dari ${totalDiproses} lembar diproses`,
            hover: "lift",
            label: "Total Output Lulus",
            unit: "lembar",
            value: totalLulusQc.toLocaleString("id-ID"),
          },
          {
            hint: "Lolos QC ÷ Jumlah diproses",
            hover: "lift",
            label: "Rata-rata Yield",
            tone: "success",
            value: `${avgYield}%`,
          },
          {
            hint: "Standar BOM ÷ Bahan aktual",
            hover: "lift",
            label: "Efisiensi Bahan",
            tone: "warning",
            value: `${avgEfisiensiBahan}%`,
          },
          {
            hint: `${dataWip.length} perintah dalam proses`,
            hover: "lift",
            label: "Total Saldo WIP",
            value: formatRpCompact(rupiahCents(totalNilaiWip)),
          },
        ]}
      />

      <SegmentedTabs
        getPanelId={(key) => `laporan-panel-${key}`}
        getTabId={(key) => `laporan-tab-${key}`}
        items={[
          {
            hidden: !canViewProduksi,
            key: "produksi",
            label: `Laporan Produksi & Efisiensi (${dataProduksi.length})`,
          },
          {
            hidden: !canViewWip,
            key: "wip",
            label: `Posisi Saldo WIP (${dataWip.length})`,
          },
          {
            hidden: !canViewPersediaan,
            key: "persediaan",
            label: `Persediaan Jadi & Mutasi (${dataPersediaan.length})`,
          },
        ]}
        label="Tampilan laporan"
        onValueChange={(key) => setActiveTab(key as LaporanTab)}
        spacing="wide"
        value={effectiveActiveTab}
      />

      {/* TAB 1: LAPORAN PRODUKSI */}
        <section
          aria-labelledby="laporan-tab-produksi"
          className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]"
          hidden={effectiveActiveTab !== "produksi"}
          id="laporan-panel-produksi"
          role="tabpanel"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Hasil Perintah Produksi Periode {periode}
            </h2>
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              Rework: {totalRework} lbr · Reject: {totalReject} lbr
            </span>
          </div>

          <DataTable
            caption="Hasil perintah produksi periode terpilih"
            columns={KOLOM_PRODUKSI}
            emptyMessage="Belum ada hasil produksi pada periode ini."
            onPageChange={tabelProduksi.onPageChange}
            onSortChange={tabelProduksi.onSortChange}
            page={tabelProduksi.page}
            rowKey={(row) => row.nomorSpk}
            rows={tabelProduksi.visibleRows}
            sort={tabelProduksi.sort}
            totalItems={tabelProduksi.totalItems}
            variant="compact"
          />
        </section>

      {/* TAB 2: LAPORAN WIP */}
        <section
          aria-labelledby="laporan-tab-wip"
          className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]"
          hidden={effectiveActiveTab !== "wip"}
          id="laporan-panel-wip"
          role="tabpanel"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Posisi Barang Dalam Proses (Akun 11400 WIP)
            </h2>
            <div className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              Total Saldo Akun WIP:{" "}
              <span className="font-semibold text-[color:var(--ink-900)]">
                {formatRupiah(rupiahCents(totalNilaiWip))}
              </span>
            </div>
          </div>

          <DataTable
            caption="Posisi saldo barang dalam proses"
            columns={KOLOM_WIP}
            emptyMessage="Belum ada saldo WIP pada periode ini."
            onPageChange={tabelWip.onPageChange}
            onSortChange={tabelWip.onSortChange}
            page={tabelWip.page}
            rowKey={(row) => row.nomorSpk}
            rows={tabelWip.visibleRows}
            sort={tabelWip.sort}
            totalItems={tabelWip.totalItems}
            variant="compact"
          />
        </section>

      {/* TAB 3: REKAP PERSEDIAAN */}
        <section
          aria-labelledby="laporan-tab-persediaan"
          className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]"
          hidden={effectiveActiveTab !== "persediaan"}
          id="laporan-panel-persediaan"
          role="tabpanel"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Rekapitulasi Persediaan Pabrik (Bahan, WIP, Barang Jadi)
            </h2>
            <div className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              Total Nilai Buku Persediaan:{" "}
              <span className="font-semibold text-[color:var(--ink-900)]">
                {formatRupiah(rupiahCents(totalNilaiPersediaan))}
              </span>
            </div>
          </div>

          <DataTable
            caption="Rekapitulasi persediaan pabrik"
            columns={KOLOM_PERSEDIAAAN}
            emptyMessage="Belum ada rekap persediaan pada periode ini."
            onPageChange={tabelPersediaan.onPageChange}
            onSortChange={tabelPersediaan.onSortChange}
            page={tabelPersediaan.page}
            rowKey={(row) => row.rowKey}
            rows={tabelPersediaan.visibleRows}
            sort={tabelPersediaan.sort}
            totalItems={tabelPersediaan.totalItems}
            variant="compact"
          />
        </section>
    </div>
  );
}
