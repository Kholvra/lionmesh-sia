"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import { Suspense, useEffect, useMemo, useState } from "react";
import {
  Table,
  TableEmptyState,
  TablePagination,
  TableCard,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { Notice } from "@/components/ui/alert/notice";
import type { ProduksiColumn } from "@/modules/produksi/table-column";
import { PageHeader } from "@/components/ui/page-header";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { PAGE_CLASS } from "@/components/ui/page-classes";
import { muatRiwayatHasil } from "@/modules/produksi/queries";
import { langkahSpkDariStatus } from "@/modules/produksi/spk-status";
import type { RiwayatHasilData } from "./types";

type RiwayatRow = RiwayatHasilData["kejadian"][number];

const KOLOM_RIWAYAT: readonly ProduksiColumn<RiwayatRow>[] = [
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
const PAGINASI_RIWAYAT = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};


function RiwayatHasilSpkContent({ initialNomorSpk }: { initialNomorSpk?: string }) {
  const [data, setData] = useState<RiwayatHasilData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dimuat, setDimuat] = useState(false);

  useEffect(() => {
    if (!initialNomorSpk) return;
    let aktif = true;
    denganBatasMuat(muatRiwayatHasil(initialNomorSpk)).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) setError(hasil.message);
      else setData(hasil.data);
      setDimuat(true);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); setDimuat(true); }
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
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;
  const showStateRow = tabel.visibleRows.length === 0;


  if (error) {
    return (
      <div className={PAGE_CLASS}>
      <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"]} title={initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"} variant="page" />
        <ErrorState judul="Riwayat tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!dimuat) {
    return (
      <div className={PAGE_CLASS}>
      <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"]} title={initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"} variant="page" />
        <LoadingState judul="Memuat riwayat..." variant="inline" />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        breadcrumb={[{ label: "Siklus Produksi", accent: true }, summary?.nomorSpk ?? initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"]}
        title={summary?.nomorSpk ?? initialNomorSpk?.toUpperCase() ?? "Riwayat hasil"}
        variant="page"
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
      <TableCard.Root className="mt-4" size="sm">
        <TableCard.Header title="Riwayat" />

        <Table
          aria-label="Riwayat hasil produksi"
          onSortChange={(next) =>
            tabel.setSort({
              columnId: String(next.column),
              direction: next.direction,
            })
          }
          size="sm"
          sortDescriptor={sortDescriptor}
        >
          <caption className="sr-only">Riwayat hasil produksi</caption>
          <Table.Header selectAllLabel="Pilih semua baris pada halaman ini">
            {KOLOM_RIWAYAT.map((column) => (
              <Table.Head
                align={column.align}
                allowsSorting={Boolean(column.sortValue)}
                id={column.id}
                key={column.id}
                label={column.header}
                sortLabel={`Urutkan ${column.header} ${tabel.sort?.columnId === column.id && tabel.sort.direction === "ascending" ? "menurun" : "menaik"}`}
              />
            ))}
          </Table.Header>
          <Table.Body>
            {showStateRow ? (
              <TableEmptyState
                colSpan={KOLOM_RIWAYAT.length}
                message={EMPTY_MESSAGE}
              />
            ) : (
              tabel.visibleRows.map((row) => (
                <Table.Row
                  id={`${row.waktu}|${row.kejadian}|${row.oleh}`}
                  key={`${row.waktu}|${row.kejadian}|${row.oleh}`}
                >
                  {KOLOM_RIWAYAT.map((column) => (
                    <Table.Cell align={column.align} key={column.id}>
                      {column.render(row)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
        {!showStateRow && tabel.totalItems > 0 ? (
          <TablePagination
            labels={PAGINASI_RIWAYAT}
            onPageChange={tabel.onPageChange}
            page={tabel.page}
            pageSize={tabel.pageSize}
            totalItems={tabel.totalItems}
            totalPages={tabel.totalPages}
          />
        ) : null}
      </TableCard.Root>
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
