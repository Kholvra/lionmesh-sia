"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import {
  Table,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Button, buttonVariants } from "@/components/ui-adopt/button";
import { Badge } from "@/components/ui-adopt/badge/badge";
import { STATUS_PERINTAH_PRODUKSI } from "@/modules/produksi/status";
import { useTableState } from "@/components/ui/use-table-state";
import { CARD_MT5_CLASS, PAGE_CLASS } from "@/components/ui/page-classes";
import { muatSpkList } from "@/modules/produksi/queries";
import { labelStatusSpk } from "@/modules/produksi/spk-status";
import { useProduksiActor } from "../context/actor-context";
import type { SpkFilterTab, SpkItem } from "./types";

type SpkKolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: SpkItem) => string | number;
  render: (row: SpkItem) => ReactNode;
};

const PAGINASI = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};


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

  const columns = useMemo<SpkKolom[]>(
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
        render: (item) => {
          const option = STATUS_PERINTAH_PRODUKSI.find(
            (candidate) => candidate.value === item.status,
          );
          return option ? (
            <Badge color={option.tone} size="sm" type="color">
              {option.label}
            </Badge>
          ) : (
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
              {labelStatusSpk(item.status, STATUS_PERINTAH_PRODUKSI)}
            </span>
          );
        },
      },
      {
        id: "aksi",
        header: "Aksi",
        align: "right",
        render: (item) => (
          <Button
            render={
              <Link href={`/produksi/perintah-produksi/${item.nomorSpk.toLowerCase()}`} />
            }
            size="sm"
            variant="link"
          >
            <span>Lihat</span>
            <ArrowRight aria-hidden="true" />
          </Button>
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
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const columnCount = columns.length;
  const showStateRow = table.visibleRows.length === 0;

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
      <div className={PAGE_CLASS}>
        <PageHeader title="Perintah produksi" variant="cycle" />
        <ErrorState judul="Data perintah produksi tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!spkList) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Perintah produksi" variant="cycle" />
        <LoadingState judul="Memuat perintah produksi..." variant="inline" />
      </div>
    );
  }
  return (
    <div className={PAGE_CLASS}>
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
            className={buttonVariants()}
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
      <section className={`${CARD_MT5_CLASS} transition-all duration-[var(--motion-fast)] ease-out hover:shadow-[var(--shadow-md)]`}>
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

        <>
          <Table
            aria-label="Daftar perintah produksi"
            size="sm"
            sortDescriptor={sortDescriptor}
            onSortChange={(next) =>
              table.setSort({ columnId: String(next.column), direction: next.direction })
            }
          >
            <caption className="sr-only">Daftar perintah produksi</caption>
            <Table.Header>
              {columns.map((column) => (
                <Table.Head
                  key={column.id}
                  id={column.id}
                  label={column.header}
                  allowsSorting={Boolean(column.sortValue)}
                  align={column.align}
                  sortLabel={`Urutkan ${column.header} ${
                    table.sort?.columnId === column.id && table.sort.direction === "ascending"
                      ? "menurun"
                      : "menaik"
                  }`}
                />
              ))}
            </Table.Header>
            <Table.Body>
              {showStateRow ? (
                <TableEmptyState colSpan={columnCount} message={table.emptyMessage} />
              ) : (
                table.visibleRows.map((item) => (
                  <Table.Row key={item.id} id={item.id}>
                    {columns.map((column) => (
                      <Table.Cell key={column.id} align={column.align}>
                        {column.render(item)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
          {!showStateRow && table.totalItems > 0 ? (
            <TablePagination
              labels={PAGINASI}
              onPageChange={table.onPageChange}
              page={table.page}
              pageSize={table.pageSize}
              totalItems={table.totalItems}
            />
          ) : null}
        </>
      </section>
    </div>
  );
}
