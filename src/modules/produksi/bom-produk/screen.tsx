"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { useTableState } from "@/components/ui/use-table-state";
import { PAGE_CLASS } from "@/components/ui/page-classes";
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

type KolomBom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (item: BomItem) => string | number;
  render: (item: BomItem) => ReactNode;
};

function buatKolomBom(
  canEdit: boolean,
  activeRole: string | null,
): readonly KolomBom[] {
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
          <Button
            className="flex-col items-start text-left leading-tight"
            render={<Link href={`/produksi/bom-produk/versi-baru?kode=${encodeURIComponent(item.produkKode)}`} />}
            size="sm"
            variant="link"
          >
            <span>Buat versi</span>
            <span>baru</span>
            <ArrowRight aria-hidden="true" />
          </Button>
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
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const columnCount = columns.length;
  const showStateRow = table.visibleRows.length === 0;



  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Data produksi" variant="cycle" />
        <ErrorState judul="Data BOM tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!bomList) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Data produksi" variant="cycle" />
        <LoadingState judul="Memuat BOM..." variant="inline" />
      </div>
    );
  }
  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        description="Resep bahan per produk. Setiap perubahan dibuat sebagai versi baru; versi lama tetap tersimpan dan perintah produksi memakai versi yang dipilih saat dibuat."
        title="Data produksi"
        variant="cycle"
      />

      <TableCard.Root size="md">
        <TableCard.Header
          badge={`${table.totalItems} produk`}
          contentTrailing={
            <>
              <input
                type="text"
                value={table.filterText}
                onChange={(e) => table.setFilterText(e.target.value)}
                placeholder="Cari kode atau nama"
                className="w-full max-w-[calc(var(--space-16)*4+var(--space-8)+var(--space-3))] rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-input)] bg-[var(--bg-surface)] px-[var(--space-4)] py-2 text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)] placeholder:text-[color:var(--text-muted)] transition focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)] focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
              />
              <Link
                href="/produksi/bom-produk/versi-baru?mode=new"
                className={buttonVariants({ className: "px-4 py-[var(--space-2)]" })}
              >
                Buat BOM
              </Link>
            </>
          }
          level={2}
          title="BOM per produk"
        />
        <Table
          aria-label="Daftar BOM per produk"
          sortDescriptor={sortDescriptor}
          onSortChange={(next) =>
            table.onSortChange({
              columnId: String(next.column),
              direction: next.direction,
            })
          }
        >
          <caption className="sr-only">Daftar BOM per produk</caption>
          <Table.Header>
            {columns.map((column) => (
              <Table.Head
                align={column.align}
                allowsSorting={Boolean(column.sortValue)}
                id={column.id}
                key={column.id}
                label={column.header}
                sortLabel={`Urutkan ${column.header} ${table.sort?.columnId === column.id && table.sort.direction === "ascending" ? "menurun" : "menaik"}`}
              />
            ))}
          </Table.Header>
          <Table.Body>
            {showStateRow ? (
              <TableEmptyState colSpan={columnCount} message={emptyMessage} />
            ) : (
              table.visibleRows.map((item) => (
                <Table.Row id={item.id} key={item.id}>
                  {columns.map((column) => (
                    <Table.Cell align={column.align} key={column.id}>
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
            labels={{
              showing: (start, end, total) =>
                `Menampilkan ${start}–${end} dari ${total}`,
              previous: "Sebelumnya",
              next: "Berikutnya",
              previousAriaLabel: "Halaman sebelumnya",
              nextAriaLabel: "Halaman berikutnya",
              navAriaLabel: "Navigasi halaman",
            }}
            onPageChange={table.onPageChange}
            page={table.page}
            pageSize={table.pageSize}
            totalItems={table.totalItems}
            totalPages={table.totalPages}
          />
        ) : null}
      </TableCard.Root>
    </div>
  );
}
