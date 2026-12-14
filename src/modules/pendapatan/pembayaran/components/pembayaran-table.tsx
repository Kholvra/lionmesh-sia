"use client";

import { useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Input, Select, Table, TableCard, TableEmptyState } from "@/components/ui";
import type { TableSortDescriptor } from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { TableActionLink } from "@/modules/pendapatan/shared/table-action-link";
import { PATH_PEMBAYARAN } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import { STATUS_PEMBAYARAN_OPTIONS, type PembayaranRingkas } from "../types";

type PembayaranTableProps = {
  items: PembayaranRingkas[];
  actions?: ReactNode;
};

export function PembayaranTable({ actions, items }: PembayaranTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const cari = searchParams.get("q") ?? "";
  const statusFilter = searchParams.get("status") ?? "SEMUA";

  const columns = [
    { id: "nomor", header: "No. BKM", sortValue: (p: PembayaranRingkas) => p.nomor },
    { id: "tanggal", header: "Tanggal", sortValue: (p: PembayaranRingkas) => p.tanggal },
    { id: "pelanggan", header: "Pelanggan", sortValue: (p: PembayaranRingkas) => p.pelangganNama },
    { id: "metode", header: "Metode", sortValue: (p: PembayaranRingkas) => p.metode },
    { id: "referensi", header: "No. Referensi", sortValue: (p: PembayaranRingkas) => p.nomorReferensi ?? "" },
    { id: "nominal", header: "Nominal", sortValue: (p: PembayaranRingkas) => p.nominal },
    { id: "status", header: "Status", sortValue: (p: PembayaranRingkas) => p.status },
  ];
  const table = useTableState(items, {
    columns,
    initialSort: { columnId: "tanggal", direction: "descending" },
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  function updateFilter(nextCari: string, nextStatus: string) {
    const params = new URLSearchParams();
    if (nextCari.trim()) params.set("q", nextCari.trim());
    if (nextStatus && nextStatus !== "SEMUA") params.set("status", nextStatus);

    startTransition(() => {
      const qs = params.toString();
      router.push(qs ? `${PATH_PEMBAYARAN}?${qs}` : PATH_PEMBAYARAN);
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end gap-[var(--space-4)]">
          <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Cari BKM, referensi, atau pelanggan
            <Input
              aria-label="Cari nomor bukti kas masuk, referensi, atau pelanggan"
              defaultValue={cari}
              onChange={(e) => updateFilter(e.target.value, statusFilter)}
              placeholder="Nomor BKM, referensi, atau pelanggan..."
              size="sm"
              type="search"
            />
          </label>

          <label className="grid min-w-56 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Status
            <Select
              aria-label="Filter status penerimaan"
              items={[
                { id: "SEMUA", label: "Semua status" },
                ...STATUS_PEMBAYARAN_OPTIONS.map((opt) => ({
                  id: opt.value,
                  label: opt.label,
                })),
              ]}
              onSelectionChange={(key) =>
                updateFilter(cari, key === null ? "SEMUA" : String(key))
              }
              placeholder="Semua status"
              selectedKey={statusFilter}
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </label>
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-[var(--space-3)]">
            {actions}
          </div>
        ) : null}
      </div>

      <TableCard.Root className="mt-[var(--space-4)]" size="sm">
        <TableCard.Header
          badge={`${items.length} pembayaran`}
          description="Daftar penerimaan pembayaran pelanggan dan status alokasi."
          title="Daftar penerimaan pembayaran"
        />
        <Table
          aria-label="Daftar penerimaan pembayaran"
          onSortChange={(next) =>
            table.setSort({
              columnId: String(next.column),
              direction: next.direction,
            })
          }
          sortDescriptor={sortDescriptor}
        >
          <caption className="sr-only">Daftar penerimaan pembayaran</caption>
          <Table.Header>
            {columns.map((column) => (
              <Table.Head
                allowsSorting
                id={column.id}
                key={column.id}
                label={column.header}
                sortLabel={`Urutkan ${column.header} ${
                  sortDescriptor?.column === column.id &&
                  sortDescriptor.direction === "ascending"
                    ? "menurun"
                    : "menaik"
                }`}
              />
            ))}
            <Table.Head id="aksi" label="Aksi" />
          </Table.Header>
          <Table.Body>
            {items.length === 0 ? (
              <TableEmptyState
                colSpan={8}
                message={
                  cari || statusFilter !== "SEMUA"
                    ? "Tidak ada penerimaan pembayaran yang sesuai filter."
                    : "Belum ada penerimaan pembayaran tercatat."
                }
              />
            ) : (
              table.sortedRows.map((p) => (
                <Table.Row id={p.id} key={p.id}>
                  <Table.Cell>
                    <Link
                      className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                      href={`${PATH_PEMBAYARAN}/${encodeURIComponent(p.nomor)}`}
                    >
                      {p.nomor}
                    </Link>
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {formatTanggal(p.tanggal)}
                  </Table.Cell>
                  <Table.Cell>{p.pelangganNama}</Table.Cell>
                  <Table.Cell className="whitespace-nowrap">{p.metode}</Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {p.nomorReferensi ?? "-"}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap tabular-nums">
                    {formatRupiah(p.nominal)}
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PEMBAYARAN_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <TableActionLink
                      href={`${PATH_PEMBAYARAN}/${encodeURIComponent(p.nomor)}`}
                    >
                      Lihat detail
                    </TableActionLink>
                  </Table.Cell>
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
      </TableCard.Root>
    </>
  );
}
