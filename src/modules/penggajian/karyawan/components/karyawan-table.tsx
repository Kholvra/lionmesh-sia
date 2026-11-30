"use client";

import { useMemo } from "react";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableLoadingRows,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import { PATH_KARYAWAN_TAMBAH, pathKaryawanDetail } from "@/modules/penggajian/karyawan/constants";
import { samarkanRekening } from "@/modules/penggajian/karyawan/format";
import type { BarisKaryawan } from "@/modules/penggajian/karyawan/queries";
import { STATUS_KARYAWAN } from "@/modules/penggajian/karyawan/status";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { TableActionLink } from "@/modules/penggajian/shared/table-action-link";
import { ui } from "@/modules/penggajian/ui/kelas";

type FilterStatus = "AKTIF" | "NONAKTIF" | "SEMUA";

type KaryawanTableProps = {
  rows: readonly BarisKaryawan[];
  tampilIdentitas: boolean;
  tampilRekening: boolean;
  bolehMenambah: boolean;
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  render: (row: BarisKaryawan) => React.ReactNode;
  urut?: boolean;
};

function getFilterValues(row: BarisKaryawan): readonly string[] {
  return [row.nama, row.nik ?? ""];
}

function getFilterValue(row: BarisKaryawan): string {
  return row.status;
}

function buildColumns(
  tampilIdentitas: boolean,
  tampilRekening: boolean,
): Kolom[] {
  const columns: Kolom[] = [];
  if (tampilIdentitas) {
    columns.push({
      id: "nik",
      header: "NIK",
      render: (row) => <span className={ui.numeric}>{row.nik}</span>,
      urut: true,
    });
  }
  columns.push({ id: "nama", header: "Nama", render: (row) => row.nama, urut: true });
  if (tampilIdentitas) {
    columns.push(
      { id: "jabatan", header: "Jabatan", render: (row) => row.jabatan },
      {
        id: "departemen",
        header: "Departemen",
        render: (row) => row.departemen,
        urut: true,
      },
      { id: "tipe", header: "Tipe", render: (row) => row.tipe },
    );
  }
  if (tampilRekening) {
    columns.push({
      id: "rekening",
      header: "Rekening",
      render: (row) =>
        row.rekening ? `${row.rekening.namaBank} · ${samarkanRekening(row.rekening.nomor)}` : "—",
    });
  }
  columns.push(
    {
      id: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} statuses={STATUS_KARYAWAN} />,
    },
    {
      id: "aksi",
      header: "Aksi",
      align: "right",
      render: (row) => (
        <TableActionLink href={pathKaryawanDetail(row.id)} spacing="tight">
          Lihat
        </TableActionLink>
      ),
    },
  );
  return columns;
}

const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function KaryawanTable({ rows, tampilIdentitas, tampilRekening, bolehMenambah }: KaryawanTableProps) {
  const columns = useMemo(
    () => buildColumns(tampilIdentitas, tampilRekening),
    [tampilIdentitas, tampilRekening],
  );
  const sortable = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        sortValue: column.urut
          ? (row: BarisKaryawan) => {
              const value = (row as unknown as Record<string, unknown>)[column.id];
              return typeof value === "number" || typeof value === "string" ? value : "";
            }
          : undefined,
      })),
    [columns],
  );
  const table = useTableState<BarisKaryawan>(rows, {
    columns: sortable,
    getFilterValue,
    getFilterValues,
    initialFilterValue: "AKTIF",
    initialSort: null,
    matchAllFilterValue: "SEMUA",
    resetPageOnSort: false,
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  const jumlahStatus = useMemo(
    () => ({
      AKTIF: rows.filter((row) => row.status === "AKTIF").length,
      NONAKTIF: rows.filter((row) => row.status === "NONAKTIF").length,
      SEMUA: rows.length,
    }),
    [rows],
  );

  return (
    <>
      <div className={ui.toolbar}>
        <label className={ui.toolbarField}>
          {tampilIdentitas ? "Cari nama atau NIK" : "Cari nama"}
          <Input size="sm"
            onChange={(event) => {
              table.setFilterText(event.target.value);
            }}
            placeholder={tampilIdentitas ? "Nama atau NIK" : "Nama"}
            type="search"
            value={table.filterText}
          />
        </label>
        <label className={ui.toolbarField}>
          Status
          <Select
            items={[
              { id: "AKTIF", label: `Aktif (${jumlahStatus.AKTIF})` },
              { id: "NONAKTIF", label: `Nonaktif (${jumlahStatus.NONAKTIF})` },
              { id: "SEMUA", label: `Semua (${jumlahStatus.SEMUA})` },
            ]}
            onSelectionChange={(key) => table.setFilterValue((key == null ? "" : String(key)) as FilterStatus)}
            placeholder="Pilih status"
            selectedKey={table.filterValue}
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </label>
        {bolehMenambah ? (
          <div className="ml-auto">
            <Link className={buttonVariants()} href={PATH_KARYAWAN_TAMBAH}>
              Tambah karyawan
            </Link>
          </div>
        ) : null}
      </div>
      <TableCard.Root className="mt-[var(--space-4)]">
        <TableCard.Header badge={`${table.filteredRows.length} karyawan`} title="Direktori karyawan" />
        <Table
          aria-label="Direktori karyawan"
          onSortChange={(next) => table.setSort({ columnId: String(next.column), direction: next.direction })}
          sortDescriptor={sortDescriptor}
        >
          <caption className="sr-only">Direktori karyawan</caption>
          <Table.Header>
            {columns.map((column) => (
              <Table.Head
                align={column.align}
                allowsSorting={Boolean(column.urut)}
                id={column.id}
                key={column.id}
                label={column.header}
                sortLabel={
                  column.urut
                    ? `Urutkan ${column.header} ${
                        table.sort?.columnId === column.id && table.sort.direction === "ascending"
                          ? "menurun"
                          : "menaik"
                      }`
                    : undefined
                }
              />
            ))}
          </Table.Header>
          <Table.Body>
            {table.visibleRows.length === 0 ? (
              <TableEmptyState
                colSpan={columns.length}
                message="Tidak ada karyawan yang cocok dengan pencarian atau status ini."
              />
            ) : (
              table.visibleRows.map((row) => (
                <Table.Row id={row.id} key={row.id}>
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
        {table.visibleRows.length > 0 && table.totalItems > 0 ? (
          <TablePagination
            labels={PAGINASI}
            onPageChange={table.setPage}
            page={table.page}
            pageSize={table.pageSize}
            totalItems={table.totalItems}
          />
        ) : null}
      </TableCard.Root>
    </>
  );
}

/** Suspense fallback: five skeleton rows instead of a spinner. */
export function KaryawanTableLoading() {
  const columns = buildColumns(true, false);
  return (
    <TableCard.Root>
      <Table aria-label="Direktori karyawan">
        <caption className="sr-only">Direktori karyawan</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.urut)}
              id={column.id}
              key={column.id}
              label={column.header}
            />
          ))}
        </Table.Header>
        <Table.Body>
          <TableLoadingRows columnCount={columns.length} rows={5} />
        </Table.Body>
      </Table>
    </TableCard.Root>
  );
}
