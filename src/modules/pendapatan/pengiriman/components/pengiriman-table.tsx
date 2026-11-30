"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Table, TableCard } from "@/components/ui";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_PENGIRIMAN } from "../constants";
import { formatTanggal } from "../format";
import styles from "../pengiriman.module.css";
import { STATUS_PENGIRIMAN_OPTIONS, type PengirimanRingkas } from "../types";

type PengirimanTableProps = {
  items: PengirimanRingkas[];
};

export function PengirimanTable({ items }: PengirimanTableProps) {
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
    <div className={styles.panelCard}>
      <div className={styles.filterBar}>
        <input
          aria-label="Cari nomor surat jalan, pesanan, atau pelanggan"
          className={`${styles.inputControl} ${styles.searchGrow}`}
          defaultValue={cari}
          onChange={(e) => updateFilter(e.target.value, statusFilter)}
          placeholder="Cari nomor SJ, nomor pesanan, atau pelanggan..."
          type="search"
        />

        <select
          aria-label="Filter status pengiriman"
          className={styles.selectControl}
          defaultValue={statusFilter}
          onChange={(e) => updateFilter(cari, e.target.value)}
        >
          <option value="SEMUA">Semua Status</option>
          {STATUS_PENGIRIMAN_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
        <Table aria-label="Daftar pengiriman dan surat jalan" size="sm">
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
              <Table.Row>
                <Table.Cell colSpan={6}>
                  <p className={styles.emptyState}>
                    {cari || statusFilter !== "SEMUA"
                      ? "Tidak ada pengiriman yang sesuai dengan filter."
                      : "Belum ada pengiriman / surat jalan tercatat."}
                  </p>
                </Table.Cell>
              </Table.Row>
            ) : (
              items.map((p) => (
                <Table.Row id={p.id} key={p.id}>
                  <Table.Cell className="font-semibold">{p.nomor}</Table.Cell>
                  <Table.Cell>{formatTanggal(p.tanggalPengiriman)}</Table.Cell>
                  <Table.Cell>{p.pesananNomor}</Table.Cell>
                  <Table.Cell>
                    <div>{p.pelangganNama}</div>
                    <div
                      style={{
                        color: "var(--text-muted)",
                        fontSize: "var(--font-size-caption)",
                      }}
                    >
                      {p.pelangganKode}
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PENGIRIMAN_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <Link
                      className={styles.secondaryButton}
                      href={`${PATH_PENGIRIMAN}/${encodeURIComponent(p.nomor)}`}
                    >
                      Detail
                    </Link>
                  </Table.Cell>
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
      </TableCard.Root>
    </div>
  );
}
