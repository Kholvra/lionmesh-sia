"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_PEMBAYARAN } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import { STATUS_PEMBAYARAN_OPTIONS, type PembayaranRingkas } from "../types";
import {
  FILTER_BAR_CLASS,
  NUMERIC_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
} from "../ui";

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
    <div className={PANEL_CLASS}>
      <div className={FILTER_BAR_CLASS}>
        <Input
          aria-label="Cari nomor bukti kas masuk, referensi, atau pelanggan"
          className="grow"
          defaultValue={cari}
          onChange={(e) => updateFilter(e.target.value, statusFilter)}
          placeholder="Cari nomor BKM, referensi, atau pelanggan..."
          type="search"
        />

        <Select
          aria-label="Filter status penerimaan"
          className="max-w-[var(--dialog-form-width)]"
          items={[
            { id: "SEMUA", label: "Semua Status" },
            ...STATUS_PEMBAYARAN_OPTIONS.map((opt) => ({
              id: opt.value,
              label: opt.label,
            })),
          ]}
          onSelectionChange={(key) =>
            updateFilter(cari, key === null ? "SEMUA" : String(key))
          }
          placeholder="Semua Status"
          selectedKey={statusFilter}
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </div>

      <div className={TABLE_VIEWPORT_CLASS}>
        <table className={TABLE_CLASS}>
          <thead>
            <tr>
              <th className={TABLE_HEAD_CLASS}>No. BKM</th>
              <th className={TABLE_HEAD_CLASS}>Tanggal</th>
              <th className={TABLE_HEAD_CLASS}>Pelanggan</th>
              <th className={TABLE_HEAD_CLASS}>Metode</th>
              <th className={TABLE_HEAD_CLASS}>No. Referensi</th>
              <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Nominal</th>
              <th className={TABLE_HEAD_CLASS}>Status</th>
              <th className={TABLE_HEAD_CLASS}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td className={TABLE_CELL_CLASS} colSpan={8}>
                  <EmptyState
                    judul={
                      cari || statusFilter !== "SEMUA"
                        ? "Tidak ada hasil yang sesuai filter"
                        : "Belum ada penerimaan pembayaran"
                    }
                    teks={
                      cari || statusFilter !== "SEMUA"
                        ? "Ubah kata kunci atau filter status untuk mencari pembayaran lain."
                        : "Pembayaran yang dicatat akan tampil di sini."
                    }
                    variant="compact"
                  />
                </td>
              </tr>
            ) : (
              items.map((p) => (
                <tr key={p.id}>
                  <td className={`${TABLE_CELL_CLASS} font-semibold`}>
                    {p.nomor}
                  </td>
                  <td className={TABLE_CELL_CLASS}>{formatTanggal(p.tanggal)}</td>
                  <td className={TABLE_CELL_CLASS}>{p.pelangganNama}</td>
                  <td className={TABLE_CELL_CLASS}>{p.metode}</td>
                  <td className={TABLE_CELL_CLASS}>{p.nomorReferensi ?? "-"}</td>
                  <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                    {formatRupiah(p.nominal)}
                  </td>
                  <td className={TABLE_CELL_CLASS}>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PEMBAYARAN_OPTIONS}
                    />
                  </td>
                  <td className={TABLE_CELL_CLASS}>
                    <Link
                      className={buttonVariants({ variant: "outline" })}
                      href={`${PATH_PEMBAYARAN}/${encodeURIComponent(p.nomor)}`}
                    >
                      Lihat Detail
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
