"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { EmptyState, PanelHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_PENGIRIMAN } from "../constants";
import { formatTanggal } from "../format";
import { STATUS_PENGIRIMAN_OPTIONS, type PengirimanRingkas } from "../types";
import {
  FILTER_BAR_CLASS,
  PANEL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
} from "../ui";

type PengirimanTableProps = {
  items: PengirimanRingkas[];
};

const STATUS_ITEM_OPTIONS = [
  { id: "SEMUA", label: "Semua Status" },
  ...STATUS_PENGIRIMAN_OPTIONS.map((option) => ({
    id: option.value,
    label: option.label,
  })),
];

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
    <div className={PANEL_CLASS}>
      <PanelHeader
        id="daftar-pengiriman"
        meta={`${items.length} dokumen`}
        title="Daftar Pengiriman"
      />

      <div className={FILTER_BAR_CLASS}>
        <Input
          aria-label="Cari nomor surat jalan, pesanan, atau pelanggan"
          defaultValue={cari}
          onChange={(event) => updateFilter(event.target.value, statusFilter)}
          placeholder="Cari nomor SJ, nomor pesanan, atau pelanggan..."
          type="search"
          wrapperClassName="min-w-0 grow"
        />

        <Select
          aria-label="Filter status pengiriman"
          items={STATUS_ITEM_OPTIONS}
          onSelectionChange={(key) =>
            updateFilter(cari, key == null ? "SEMUA" : String(key))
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
              <th className={TABLE_HEAD_CLASS} scope="col">
                No. Surat Jalan
              </th>
              <th className={TABLE_HEAD_CLASS} scope="col">
                Tanggal
              </th>
              <th className={TABLE_HEAD_CLASS} scope="col">
                Pesanan Asal
              </th>
              <th className={TABLE_HEAD_CLASS} scope="col">
                Pelanggan
              </th>
              <th className={TABLE_HEAD_CLASS} scope="col">
                Status
              </th>
              <th className={TABLE_HEAD_CLASS} scope="col">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td className={TABLE_CELL_CLASS} colSpan={6}>
                  <EmptyState
                    judul={
                      cari || statusFilter !== "SEMUA"
                        ? "Tidak ada pengiriman yang sesuai dengan filter."
                        : "Belum ada pengiriman atau surat jalan tercatat."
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
                  <td className={TABLE_CELL_CLASS}>
                    {formatTanggal(p.tanggalPengiriman)}
                  </td>
                  <td className={TABLE_CELL_CLASS}>{p.pesananNomor}</td>
                  <td className={TABLE_CELL_CLASS}>
                    <span className="block">{p.pelangganNama}</span>
                    <span className="block text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]">
                      {p.pelangganKode}
                    </span>
                  </td>
                  <td className={TABLE_CELL_CLASS}>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PENGIRIMAN_OPTIONS}
                    />
                  </td>
                  <td className={TABLE_CELL_CLASS}>
                    <Link
                      className={buttonVariants({
                        size: "sm",
                        variant: "outline",
                      })}
                      href={`${PATH_PENGIRIMAN}/${encodeURIComponent(p.nomor)}`}
                    >
                      Detail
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
