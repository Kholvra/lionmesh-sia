"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { EmptyState, FormField } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_FAKTUR } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import { STATUS_FAKTUR_OPTIONS, type FakturRingkas } from "../types";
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
    <section aria-label="Daftar faktur penjualan" className={PANEL_CLASS}>
      <div className={FILTER_BAR_CLASS}>
        <div className="min-w-0 flex-1">
          <FormField label="Cari faktur" name="q">
            <Input
              aria-label="Cari nomor faktur, surat jalan, faktur pajak, atau pelanggan"
              defaultValue={cari}
              onChange={(e) => updateFilter(e.target.value, statusFilter)}
              placeholder="Cari nomor faktur, surat jalan, faktur pajak, atau pelanggan..."
              type="search"
            />
          </FormField>
        </div>
        <div className="min-w-0">
          <FormField label="Status faktur" name="status">
            <Select
              items={[
                { id: "SEMUA", label: "Semua Status" },
                ...STATUS_FAKTUR_OPTIONS.map((opt) => ({
                  id: opt.value,
                  label: opt.label,
                })),
              ]}
              onSelectionChange={(key) => updateFilter(cari, String(key ?? "SEMUA"))}
              placeholder="Pilih status"
              selectedKey={statusFilter}
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          judul={
            cari || statusFilter !== "SEMUA"
              ? "Tidak ada faktur yang sesuai filter."
              : "Belum ada faktur penjualan tercatat."
          }
          variant="inline"
        />
      ) : (
        <div className={TABLE_VIEWPORT_CLASS}>
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TABLE_HEAD_CLASS}>No. Faktur</th>
                <th className={TABLE_HEAD_CLASS}>Tanggal</th>
                <th className={TABLE_HEAD_CLASS}>Jatuh Tempo</th>
                <th className={TABLE_HEAD_CLASS}>Surat Jalan</th>
                <th className={TABLE_HEAD_CLASS}>Pelanggan</th>
                <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Total</th>
                <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Sisa Piutang</th>
                <th className={TABLE_HEAD_CLASS}>Status</th>
                <th className={TABLE_HEAD_CLASS}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((f) => (
                <tr key={f.id}>
                  <td className={`${TABLE_CELL_CLASS} font-semibold`}>{f.nomor}</td>
                  <td className={TABLE_CELL_CLASS}>{formatTanggal(f.tanggalFaktur)}</td>
                  <td className={TABLE_CELL_CLASS}>{formatTanggal(f.jatuhTempo)}</td>
                  <td className={TABLE_CELL_CLASS}>{f.pengirimanNomor}</td>
                  <td className={TABLE_CELL_CLASS}>{f.pelangganNama}</td>
                  <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                    {formatRupiah(f.total)}
                  </td>
                  <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                    {formatRupiah(f.sisaPiutang)}
                  </td>
                  <td className={TABLE_CELL_CLASS}>
                    <StatusBadge status={f.status} statuses={STATUS_FAKTUR_OPTIONS} />
                  </td>
                  <td className={TABLE_CELL_CLASS}>
                    <Link
                      className={buttonVariants({ size: "sm", variant: "outline" })}
                      href={`${PATH_FAKTUR}/${encodeURIComponent(f.nomor)}`}
                    >
                      Rincian
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
