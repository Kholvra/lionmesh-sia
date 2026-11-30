"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Table, TableCard } from "@/components/ui";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_FAKTUR } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import styles from "../faktur.module.css";
import { STATUS_FAKTUR_OPTIONS, type FakturRingkas } from "../types";

type FakturTableProps = {
  items: FakturRingkas[];
};

export function FakturTable({ items }: FakturTableProps) {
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
    <div className={styles.panelCard}>
      <div className={styles.filterBar}>
        <input
          aria-label="Cari nomor faktur, SJ, faktur pajak, atau pelanggan"
          className={`${styles.inputControl} ${styles.searchGrow}`}
          defaultValue={cari}
          onChange={(e) => updateFilter(e.target.value, statusFilter)}
          placeholder="Cari nomor faktur, surat jalan, faktur pajak, atau pelanggan..."
          type="search"
        />

        <select
          aria-label="Filter status faktur"
          className={styles.selectControl}
          defaultValue={statusFilter}
          onChange={(e) => updateFilter(cari, e.target.value)}
        >
          <option value="SEMUA">Semua Status</option>
          {STATUS_FAKTUR_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
        <Table aria-label="Daftar faktur penjualan" size="sm">
          <Table.Header>
            <Table.Head id="nomor" label="No. Faktur" />
            <Table.Head id="tanggal" label="Tanggal" />
            <Table.Head id="jatuhTempo" label="Jatuh Tempo" />
            <Table.Head id="suratJalan" label="Surat Jalan" />
            <Table.Head id="pelanggan" label="Pelanggan" />
            <Table.Head align="right" id="total" label="Total" />
            <Table.Head align="right" id="sisaPiutang" label="Sisa Piutang" />
            <Table.Head id="status" label="Status" />
            <Table.Head id="aksi" label="Aksi" />
          </Table.Header>
          <Table.Body>
            {items.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={9}>
                  <p className={styles.emptyState}>
                    {cari || statusFilter !== "SEMUA"
                      ? "Tidak ada faktur yang sesuai filter."
                      : "Belum ada faktur penjualan tercatat."}
                  </p>
                </Table.Cell>
              </Table.Row>
            ) : (
              items.map((f) => (
                <Table.Row id={f.id} key={f.id}>
                  <Table.Cell className="font-semibold">{f.nomor}</Table.Cell>
                  <Table.Cell>{formatTanggal(f.tanggalFaktur)}</Table.Cell>
                  <Table.Cell>{formatTanggal(f.jatuhTempo)}</Table.Cell>
                  <Table.Cell>{f.pengirimanNomor}</Table.Cell>
                  <Table.Cell>{f.pelangganNama}</Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(f.total)}
                  </Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(f.sisaPiutang)}
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={f.status}
                      statuses={STATUS_FAKTUR_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <Link
                      className={styles.secondaryButton}
                      href={`${PATH_FAKTUR}/${encodeURIComponent(f.nomor)}`}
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
