"use client";

import { useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Input, Select, Table, TableCard, TableEmptyState } from "@/components/ui";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { TableActionLink } from "@/modules/pendapatan/shared/table-action-link";
import { PATH_PENGIRIMAN } from "../constants";
import { formatTanggal } from "../format";
import { STATUS_PENGIRIMAN_OPTIONS, type PengirimanRingkas } from "../types";

type PengirimanTableProps = {
  items: PengirimanRingkas[];
  actions?: ReactNode;
};

export function PengirimanTable({ actions, items }: PengirimanTableProps) {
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
      router.push(qs ? `${PATH_PENGIRIMAN}?${qs}` : PATH_PENGIRIMAN);
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end gap-[var(--space-4)]">
          <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Cari surat jalan, pesanan, atau pelanggan
            <Input
              aria-label="Cari nomor surat jalan, pesanan, atau pelanggan"
              defaultValue={cari}
              onChange={(e) => updateFilter(e.target.value, statusFilter)}
              placeholder="Nomor SJ, pesanan, atau pelanggan..."
              size="sm"
              type="search"
            />
          </label>

          <label className="grid min-w-56 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Status
            <Select
              aria-label="Filter status pengiriman"
              items={[
                { id: "SEMUA", label: "Semua status" },
                ...STATUS_PENGIRIMAN_OPTIONS.map((opt) => ({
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
          badge={`${items.length} pengiriman`}
          description="Daftar surat jalan dan status konfirmasi pengiriman."
          title="Daftar pengiriman"
        />
        <Table aria-label="Daftar pengiriman dan surat jalan">
          <caption className="sr-only">Daftar pengiriman dan surat jalan</caption>
          <Table.Header>
            <Table.Head id="nomor" label="No. Surat Jalan" />
            <Table.Head id="tanggal" label="Tanggal" />
            <Table.Head id="pesanan" label="Pesanan Asal" />
            <Table.Head id="pelanggan" label="Pelanggan" />
            <Table.Head id="status" label="Status" />
            <Table.Head id="aksi" label="Aksi" />
          </Table.Header>
          <Table.Body>
            {items.length === 0 ? (
              <TableEmptyState
                colSpan={6}
                message={
                  cari || statusFilter !== "SEMUA"
                    ? "Tidak ada pengiriman yang sesuai dengan filter."
                    : "Belum ada pengiriman / surat jalan tercatat."
                }
              />
            ) : (
              items.map((p) => (
                <Table.Row id={p.id} key={p.id}>
                  <Table.Cell>
                    <Link
                      className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                      href={`${PATH_PENGIRIMAN}/${encodeURIComponent(p.nomor)}`}
                    >
                      {p.nomor}
                    </Link>
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {formatTanggal(p.tanggalPengiriman)}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    {p.pesananNomor}
                  </Table.Cell>
                  <Table.Cell>
                    <span className="grid gap-[var(--space-1)]">
                      <span>{p.pelangganNama}</span>
                      <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]">
                        {p.pelangganKode}
                      </span>
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PENGIRIMAN_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <TableActionLink
                      href={`${PATH_PENGIRIMAN}/${encodeURIComponent(p.nomor)}`}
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
