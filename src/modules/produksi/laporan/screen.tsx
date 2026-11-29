"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState, type TableState } from "@/components/ui/use-table-state";
import { STATUS_KATEGORI_PERSEDIAAAN } from "@/modules/produksi/status";
import { MetricCardGrid } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { CARD_COLUMN_CLASS, CENTERED_PAGE_CLASS } from "@/components/ui/page-classes";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { tabLaporanProduksi } from "@/modules/produksi/auth/actor";
import { muatLaporan } from "@/modules/produksi/queries-pembelian-laporan";
import { formatRpCompact, formatRupiah } from "@/lib/format/money";
import { teksIndikator, validasiRentangPeriode } from "@/modules/produksi/laporan/validasi";
import type {
  LaporanData,
  LaporanProduksiRow,
  LaporanWipRow,
  RekapPersediaanRow,
} from "./types";

type LaporanTab = "produksi" | "wip" | "persediaan";
const rupiahCents = (rupiah: number) => BigInt(Math.round(rupiah)) * BigInt(100);

type BarisPersediaan = RekapPersediaanRow & { rowKey: string };

type Kolom<Row> = {
  id: string;
  header: string;
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
};

const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

/** Compound-table renderer shared by the three laporan tabs; state stays in `useTableState`. */
function TabelLaporan<Row>({
  caption,
  columns,
  emptyMessage,
  rowKey,
  state,
}: {
  caption: string;
  columns: readonly Kolom<Row>[];
  emptyMessage: string;
  rowKey: (row: Row) => string;
  state: TableState<Row>;
}) {
  const sortDescriptor: TableSortDescriptor | null = state.sort
    ? { column: state.sort.columnId, direction: state.sort.direction }
    : null;
  const showStateRow = state.visibleRows.length === 0;

  return (
    <>
      <Table
        aria-label={caption}
        onSortChange={(next) =>
          state.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        size="sm"
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">{caption}</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={`Urutkan ${column.header} ${
                state.sort?.columnId === column.id &&
                state.sort.direction === "ascending"
                  ? "menurun"
                  : "menaik"
              }`}
            />
          ))}
        </Table.Header>
        <Table.Body>
          {showStateRow ? (
            <TableEmptyState
              colSpan={columns.length}
              message={emptyMessage}
            />
          ) : (
            state.visibleRows.map((row) => (
              <Table.Row id={rowKey(row)} key={String(rowKey(row))}>
                {columns.map((column) => (
                  <Table.Cell align={column.align} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {!showStateRow && state.totalItems > 0 ? (
        <TablePagination
          labels={PAGINATION_LABELS}
          onPageChange={state.onPageChange}
          page={state.page}
          pageSize={state.pageSize}
          totalItems={state.totalItems}
        />
      ) : null}
    </>
  );
}

const KOLOM_PRODUKSI: Kolom<LaporanProduksiRow>[] = [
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
    sortValue: (row) => row.yieldPersen ?? -1,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {teksIndikator(row.yieldPersen)}
      </span>
    ),
  },
  {
    id: "efisiensi",
    header: "Efisiensi Bahan",
    sortValue: (row) => row.efisiensiBahanPersen ?? -1,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {teksIndikator(row.efisiensiBahanPersen)}
      </span>
    ),
  },
  {
    id: "aksi",
    header: "Aksi",
    align: "right",
    render: (row) => (
      <Button
        render={
          <Link
            href={`/produksi/perintah-produksi/${row.nomorSpk.toLowerCase()}`}
          />
        }
        size="sm"
        variant="link"
      >
        <span>Lihat SPK</span>
        <ArrowRight aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
      </Button>
    ),
  },
];

const KOLOM_WIP: Kolom<LaporanWipRow>[] = [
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

const KOLOM_PERSEDIAAAN: Kolom<BarisPersediaan>[] = [
  {
    id: "kategori",
    header: "Kategori",
    sortValue: (row) => row.kategori,
    render: (row) => {
      const option = STATUS_KATEGORI_PERSEDIAAAN.find(
        (item) => item.value === row.kategori,
      );
      return option ? (
        <Badge color={option.tone} size="sm" type="color">
          {option.label}
        </Badge>
      ) : null;
    },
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
  const [periodeAwal, setPeriodeAwal] = useState("semua");
  const [periodeAkhir, setPeriodeAkhir] = useState("semua");
  const [gudangId, setGudangId] = useState<string | null>(null);
  const [laporan, setLaporan] = useState<LaporanData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState<LaporanTab>("produksi");
  const { can, activeRole } = useProduksiActor();

  const canViewProduksi = can("view_report_produksi");
  const canViewWip = can("view_report_wip");
  const canViewPersediaan = can("view_report_persediaan");

  // The page gate guarantees at least one report permission, so this is never null.
  const effectiveActiveTab = useMemo(
    () => tabLaporanProduksi(activeRole, activeTab)!,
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

  // Range validation is derived during render; the effect must not set state
  // synchronously. A reversed range simply skips the loader until corrected.
  const pesanRentang = validasiRentangPeriode(periodeAwal, periodeAkhir);
  const pesanError = error ?? pesanRentang;
  useEffect(() => {
    if (pesanRentang) return;
    let aktif = true;
    muatLaporan(periodeAwal, activeTab, { akhir: periodeAkhir, gudangId }).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setLaporan(hasil.data);
      else setError(hasil.message);
    });
    return () => {
      aktif = false;
    };
  }, [periodeAwal, periodeAkhir, gudangId, activeTab, retryCount, pesanRentang]);

  const handleRetry = () => {
    setError(null);
    setLaporan(null);
    setRetryCount((count) => count + 1);
    router.refresh();
  };
  if (pesanError) {
    return (
      <div className={CENTERED_PAGE_CLASS}>
        <ErrorState
          judul="Laporan tidak dapat dimuat."
          teks={pesanError}
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  if (!laporan) {
    return (
      <div className={CENTERED_PAGE_CLASS}>
        <LoadingState judul="Memuat laporan..." variant="inline" />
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
      : null;

  const nilaiEfisiensi = dataProduksi.flatMap((baris) =>
    baris.efisiensiBahanPersen === null ? [] : [baris.efisiensiBahanPersen],
  );
  const avgEfisiensiBahan = nilaiEfisiensi.length > 0
    ? Number((nilaiEfisiensi.reduce((acc, nilai) => acc + nilai, 0) / nilaiEfisiensi.length).toFixed(1))
    : null;

  const totalNilaiWip = dataWip.reduce((acc, c) => acc + c.totalSaldoWipRp, 0);
  const totalNilaiPersediaan = dataPersediaan.reduce(
    (acc, c) => acc + c.totalNilaiRp,
    0
  );

  return (
    <div className={CENTERED_PAGE_CLASS}>
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
              Periode awal
              <select
                className="ml-2 rounded-[var(--radius-md)] border border-[color:var(--border-input)] bg-[var(--bg-surface)] px-3 py-[var(--space-2)] text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--ink-900)]"
                onChange={(event) => setPeriodeAwal(event.target.value)}
                value={periodeAwal}
              >
                {laporan.periodeOptions.map((opsi) => (
                  <option key={opsi.value} value={opsi.value}>{opsi.label}</option>
                ))}
              </select>
            </label>
            <label className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
              Periode akhir
              <select
                className="ml-2 rounded-[var(--radius-md)] border border-[color:var(--border-input)] bg-[var(--bg-surface)] px-3 py-[var(--space-2)] text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--ink-900)]"
                onChange={(event) => setPeriodeAkhir(event.target.value)}
                value={periodeAkhir}
              >
                {laporan.periodeOptions.map((opsi) => (
                  <option key={opsi.value} value={opsi.value}>{opsi.label}</option>
                ))}
              </select>
            </label>
            {laporan.gudangOptions.length > 1 && (
              <label className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
                Gudang
                <select
                  className="ml-2 rounded-[var(--radius-md)] border border-[color:var(--border-input)] bg-[var(--bg-surface)] px-3 py-[var(--space-2)] text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--ink-900)]"
                  onChange={(event) => setGudangId(event.target.value === "semua" ? null : event.target.value)}
                  value={gudangId ?? "semua"}
                >
                  <option value="semua">Semua gudang</option>
                  {laporan.gudangOptions.map((opsi) => (
                    <option key={opsi.id} value={opsi.id}>{opsi.nama}</option>
                  ))}
                </select>
              </label>
            )}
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
            value: teksIndikator(avgYield),
          },
          {
            hint: "Standar BOM ÷ Bahan aktual",
            hover: "lift",
            label: "Efisiensi Bahan",
            tone: "warning",
            value: teksIndikator(avgEfisiensiBahan),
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
          className={CARD_COLUMN_CLASS}
          hidden={effectiveActiveTab !== "produksi"}
          id="laporan-panel-produksi"
          role="tabpanel"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Hasil Perintah Produksi Periode {periodeAwal === "semua" && periodeAkhir === "semua" ? "Semua" : `${periodeAwal} s.d. ${periodeAkhir}`}
            </h2>
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              Rework: {totalRework} lbr · Reject: {totalReject} lbr
            </span>
          </div>

          <TabelLaporan
            caption="Hasil perintah produksi periode terpilih"
            columns={KOLOM_PRODUKSI}
            emptyMessage="Belum ada hasil produksi pada periode ini."
            rowKey={(row) => row.nomorSpk}
            state={tabelProduksi}
          />
        </section>

      {/* TAB 2: LAPORAN WIP */}
        <section
          aria-labelledby="laporan-tab-wip"
          className={CARD_COLUMN_CLASS}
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

          <TabelLaporan
            caption="Posisi saldo barang dalam proses"
            columns={KOLOM_WIP}
            emptyMessage="Belum ada saldo WIP pada periode ini."
            rowKey={(row) => row.nomorSpk}
            state={tabelWip}
          />
        </section>

      {/* TAB 3: REKAP PERSEDIAAN */}
        <section
          aria-labelledby="laporan-tab-persediaan"
          className={CARD_COLUMN_CLASS}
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

          <TabelLaporan
            caption="Rekapitulasi persediaan pabrik"
            columns={KOLOM_PERSEDIAAAN}
            emptyMessage="Belum ada rekap persediaan pada periode ini."
            rowKey={(row) => row.rowKey}
            state={tabelPersediaan}
          />
        </section>
    </div>
  );
}
