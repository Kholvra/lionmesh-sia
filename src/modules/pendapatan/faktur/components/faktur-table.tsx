"use client";

import { useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Input, Select, Table, TableCard, TableEmptyState } from "@/components/ui";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { TableActionLink } from "@/modules/pendapatan/shared/table-action-link";
import { PATH_FAKTUR } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import { STATUS_FAKTUR_OPTIONS, type FakturRingkas } from "../types";

type FakturTableProps = {
  items: FakturRingkas[];
  actions?: ReactNode;
};

export function FakturTable({ actions, items }: FakturTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const cari = searchParams.get("q") ?? "";
  const statusFilter = searchParams.get("status") ?? "SEMUA";

  function updateFilter(nextCari: string, nextStatus: string) {
    const params = new URLSearchParams();
    if (nextCari.trim()) params.set("q", nextCari.trim());
    if (nextStatus && nextStatus !== "SEMUA") params.set("status", nextStatus);

    startTransition(() => {
      const qs = params.toString();
      router.push(qs ? `${PATH_FAKTUR}?${qs}` : PATH_FAKTUR);
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end gap-[var(--space-4)]">
          <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Cari faktur, SJ, atau pelanggan
            <Input
              aria-label="Cari nomor faktur, SJ, faktur pajak, atau pelanggan"
              defaultValue={cari}
              onChange={(e) => updateFilter(e.target.value, statusFilter)}
              placeholder="Nomor faktur, SJ, pajak, atau pelanggan..."
              size="sm"
              type="search"
            />
          </label>

          <label className="grid min-w-56 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Status
            <Select
              aria-label="Filter status faktur"
              items={[
                { id: "SEMUA", label: "Semua status" },
                ...STATUS_FAKTUR_OPTIONS.map((opt) => ({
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
          badge={`${items.length} faktur`}
          description="Daftar faktur penjualan dan posisi sisa piutang."
          title="Daftar faktur"
        />
        <Table aria-label="Daftar faktur penjualan">
          <caption className="sr-only">Daftar faktur penjualan</caption>
          <Table.Header>
            <Table.Head id="nomor" label="No. Faktur" />
            <Table.Head id="tanggal" label="Tanggal" />
            <Table.Head id="jatuhTempo" label="Jatuh Tempo" />
            <Table.Head id="suratJalan" label="Surat Jalan" />
            <Table.Head id="pelanggan" label="Pelanggan" />
            <Table.Head id="total" label="Total" />
            <Table.Head id="sisaPiutang" label="Sisa Piutang" />
            <Table.Head id="status" label="Status" />
            <Table.Head id="aksi" label="Aksi" />
          </Table.Header>
          <Table.Body>
            {items.length === 0 ? (
              <TableEmptyState
                colSpan={9}
                message={
                  cari || statusFilter !== "SEMUA"
                    ? "Tidak ada faktur yang sesuai filter."
                    : "Belum ada faktur penjualan tercatat."
                }
              />
            ) : (
              items.map((f) => (
                <Table.Row id={f.id} key={f.id}>
                  <Table.Cell>
                    <Link
                      className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                      href={`${PATH_FAKTUR}/${encodeURIComponent(f.nomor)}`}
                    >
                      {f.nomor}
                    </Link>
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {formatTanggal(f.tanggalFaktur)}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {formatTanggal(f.jatuhTempo)}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {f.pengirimanNomor}
                  </Table.Cell>
                  <Table.Cell>{f.pelangganNama}</Table.Cell>
                  <Table.Cell className="whitespace-nowrap tabular-nums">
                    {formatRupiah(f.total)}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap tabular-nums">
                    {formatRupiah(f.sisaPiutang)}
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={f.status}
                      statuses={STATUS_FAKTUR_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <TableActionLink
                      href={`${PATH_FAKTUR}/${encodeURIComponent(f.nomor)}`}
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
