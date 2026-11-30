"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Table, TableCard } from "@/components/ui";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_PEMBAYARAN } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import styles from "../pembayaran.module.css";
import { STATUS_PEMBAYARAN_OPTIONS, type PembayaranRingkas } from "../types";

type PembayaranTableProps = {
  items: PembayaranRingkas[];
};

export function PembayaranTable({ items }: PembayaranTableProps) {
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
      router.push(qs ? `${PATH_PEMBAYARAN}?${qs}` : PATH_PEMBAYARAN);
    });
  }

  return (
    <div className={styles.panelCard}>
      <div className={styles.filterBar}>
        <input
          aria-label="Cari nomor bukti kas masuk, referensi, atau pelanggan"
          className={`${styles.inputControl} ${styles.searchGrow}`}
          defaultValue={cari}
          onChange={(e) => updateFilter(e.target.value, statusFilter)}
          placeholder="Cari nomor BKM, referensi, atau pelanggan..."
          type="search"
        />

        <select
          aria-label="Filter status penerimaan"
          className={styles.selectControl}
          defaultValue={statusFilter}
          onChange={(e) => updateFilter(cari, e.target.value)}
        >
          <option value="SEMUA">Semua Status</option>
          {STATUS_PEMBAYARAN_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
        <Table aria-label="Daftar penerimaan pembayaran" size="sm">
          <Table.Header>
            <Table.Head id="nomor" label="No. BKM" />
            <Table.Head id="tanggal" label="Tanggal" />
            <Table.Head id="pelanggan" label="Pelanggan" />
            <Table.Head id="metode" label="Metode" />
            <Table.Head id="referensi" label="No. Referensi" />
            <Table.Head align="right" id="nominal" label="Nominal" />
            <Table.Head id="status" label="Status" />
            <Table.Head id="aksi" label="Aksi" />
          </Table.Header>
          <Table.Body>
            {items.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={8}>
                  <p className={styles.emptyState}>
                    {cari || statusFilter !== "SEMUA"
                      ? "Tidak ada penerimaan pembayaran yang sesuai filter."
                      : "Belum ada penerimaan pembayaran tercatat."}
                  </p>
                </Table.Cell>
              </Table.Row>
            ) : (
              items.map((p) => (
                <Table.Row id={p.id} key={p.id}>
                  <Table.Cell className="font-semibold">{p.nomor}</Table.Cell>
                  <Table.Cell>{formatTanggal(p.tanggal)}</Table.Cell>
                  <Table.Cell>{p.pelangganNama}</Table.Cell>
                  <Table.Cell>{p.metode}</Table.Cell>
                  <Table.Cell>{p.nomorReferensi ?? "-"}</Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(p.nominal)}
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PEMBAYARAN_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <Link
                      className={styles.secondaryButton}
                      href={`${PATH_PEMBAYARAN}/${encodeURIComponent(p.nomor)}`}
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
