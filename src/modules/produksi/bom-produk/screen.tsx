"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { useTableState } from "@/components/ui/use-table-state";
import { PAGE_CLASS } from "@/components/ui/page-classes";
import { muatBomProduk } from "@/modules/produksi/queries";
import { useProduksiActor } from "../context/actor-context";
import type { BomItem } from "./types";
function formatKomponenPerLembar(item: BomItem): string {
  const daftar = item.komponenList ?? [];
  if (daftar.length === 0) {
    return `${item.jumlahPerLembarKg.toLocaleString("id-ID", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} ${item.satuanKode} ${item.komponenNama.toLowerCase()}`;
  }
  return daftar
    .map((komponen) => {
      const qty = komponen.qtyPerUnit.toLocaleString("id-ID", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      });
      return `${qty} ${komponen.satuanKode} ${komponen.nama.toLowerCase()}`;
    })
    .join(" · ");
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
      render: (item) =>
        canEdit ? (
          <Button
            className="px-0"
            render={<Link href={`/produksi/bom-produk/versi-baru?kode=${encodeURIComponent(item.produkKode)}`} />}
            size="sm"
            variant="link"
          >
            <span>Buat versi baru</span>
            <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <span className="text-[color:var(--text-muted)]">—</span>
        ),
    },
  ];
}


export function BomProdukScreen() {
  const [bomList, setBomList] = useState<BomItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { can } = useProduksiActor();
  const canEdit = can("create_bom_version");

  useEffect(() => {
    let aktif = true;
    denganBatasMuat(muatBomProduk()).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setBomList(hasil.data);
      else setError(hasil.message);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, []);

  const columns = useMemo(
    () => buatKolomBom(canEdit),
    [canEdit],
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
        <PageHeader title="Data produksi" variant="page" />
        <ErrorState judul="Data BOM tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!bomList) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Data produksi" variant="page" />
        <LoadingState judul="Memuat BOM..." variant="inline" />
      </div>
    );
  }
  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        description="Resep bahan per produk. Setiap perubahan dibuat sebagai versi baru; versi lama tetap tersimpan dan perintah produksi memakai versi yang dipilih saat dibuat."
        title="Data produksi"
        variant="page"
      />

      <div className="mb-[var(--space-4)] flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
          Cari produk atau bahan
          <Input
            aria-label="Cari kode atau nama produk"
            icon={Search}
            onChange={(e) => table.setFilterText(e.target.value)}
            placeholder="Cari kode atau nama..."
            size="sm"
            trailingAdornment={
              table.filterText ? (
                <button
                  aria-label="Hapus pencarian"
                  className="mr-2 flex cursor-pointer items-center justify-center rounded-sm p-0.5 text-[color:var(--text-muted)] transition-colors hover:text-[color:var(--text-primary)]"
                  onClick={() => table.setFilterText("")}
                  type="button"
                >
                  <X aria-hidden="true" className="size-3.5 stroke-[2.25px]" />
                </button>
              ) : undefined
            }
            type="search"
            value={table.filterText}
          />
        </label>
        <Link
          href="/produksi/bom-produk/versi-baru?mode=new"
          className={buttonVariants()}
        >
          Buat BOM
        </Link>
      </div>

      <TableCard.Root size="sm">
        <TableCard.Header
          badge={`${table.totalItems} produk`}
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
              <TableEmptyState
                colSpan={columnCount}
                description={
                  table.filterText
                    ? "Coba kata kunci lain atau kosongkan kolom pencarian."
                    : canEdit
                      ? "Klik 'Buat BOM' di kanan atas untuk menambahkan resep produk pertama."
                      : undefined
                }
                message={emptyMessage}
              />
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
