"use client";

import { useEffect } from "react";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export type StatusOption = {
  value: string;
  label: string;
  tone: StatusTone;
};

export type StatusBadgeProps = {
  status: string;
  statuses: readonly StatusOption[];
  className?: string;
  onInvalidStatus?: (status: string) => void;
  /** Kept for compatibility; both densities share one tokenized badge source. */
  variant?: "default" | "compact";
};

const BADGE_CLASS = [
  "inline-flex items-center px-[var(--space-2)] py-[var(--space-1)] rounded-[var(--radius-sm)]",
  "text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)] whitespace-nowrap",
  "data-[variant=success]:bg-[var(--status-success-bg)] data-[variant=success]:text-[color:var(--status-success-text)]",
  "data-[variant=warning]:bg-[var(--status-warning-bg)] data-[variant=warning]:text-[color:var(--status-warning-text)]",
  "data-[variant=danger]:bg-[var(--status-danger-bg)] data-[variant=danger]:text-[color:var(--status-danger-text)]",
  "data-[variant=info]:bg-[var(--status-info-bg)] data-[variant=info]:text-[color:var(--status-info-text)]",
  "data-[variant=neutral]:bg-[var(--status-neutral-bg)] data-[variant=neutral]:text-[color:var(--status-neutral-text)]",
].join(" ");

export const STATUS_PERINTAH_PRODUKSI: readonly StatusOption[] = [
  { value: "DIRENCANAKAN", label: "Direncanakan", tone: "neutral" },
  { value: "MENUNGGU_BAHAN", label: "Menunggu bahan", tone: "info" },
  { value: "DIPROSES", label: "Diproses", tone: "warning" },
  { value: "MENUNGGU_QC", label: "Menunggu QC", tone: "warning" },
  { value: "BARANG_JADI", label: "Barang jadi", tone: "success" },
];

export const STATUS_PERMINTAAN_BAHAN: readonly StatusOption[] = [
  { value: "DIPERIKSA_PURCHASING", label: "Diperiksa Purchasing", tone: "warning" },
  {
    value: "MENUNGGU_PEMBELIAN",
    label: "Menunggu pembelian · disetujui",
    tone: "warning",
  },
  { value: "DIKELUARKAN", label: "Dikeluarkan", tone: "success" },
];

export const STATUS_HASIL_PRODUKSI: readonly StatusOption[] = [
  { value: "DIPROSES", label: "Diproses", tone: "info" },
  { value: "REWORK", label: "Rework", tone: "warning" },
];

export const STATUS_KARTU_JAM_KERJA: readonly StatusOption[] = [
  { value: "TERCATAT", label: "Tercatat", tone: "warning" },
  { value: "DIBEBANKAN", label: "Dibebankan", tone: "success" },
];

export const STATUS_POSTING_HPP: readonly StatusOption[] = [
  { value: "BELUM_POSTING", label: "Belum diposting", tone: "warning" },
  { value: "DIBEBANKAN_SEMENTARA", label: "WIP dibebankan sementara", tone: "warning" },
  { value: "FINAL_DIPOSTING", label: "Final Diposting", tone: "success" },
];

export const STATUS_TUGAS_PRODUKSI: readonly StatusOption[] = [
  { value: "Menunggu cek bahan Gudang", label: "Menunggu cek bahan Gudang", tone: "warning" },
  { value: "Diperiksa Purchasing", label: "Diperiksa Purchasing", tone: "warning" },
  { value: "Hasil belum dicatat", label: "Hasil belum dicatat", tone: "warning" },
];

export const STATUS_KATEGORI_PERSEDIAAAN: readonly StatusOption[] = [
  { value: "Bahan Baku", label: "Bahan Baku", tone: "info" },
  {
    value: "Barang Dalam Proses (WIP)",
    label: "Barang Dalam Proses (WIP)",
    tone: "warning",
  },
  { value: "Barang Jadi", label: "Barang Jadi", tone: "success" },
];

export function StatusBadge({
  className,
  onInvalidStatus,
  status,
  statuses,
}: StatusBadgeProps) {
  const option = statuses.find((candidate) => candidate.value === status);
  const isValid = option !== undefined;

  useEffect(() => {
    if (isValid) return;

    if (onInvalidStatus) {
      onInvalidStatus(status);
    } else if (process.env.NODE_ENV !== "production") {
      console.error("StatusBadge received a status outside its provided list.", status);
    }
  }, [isValid, onInvalidStatus, status]);

  if (!option) return null;

  return (
    <span
      className={className ? `${BADGE_CLASS} ${className}` : BADGE_CLASS}
      data-variant={option.tone}
    >
      {option.label}
    </span>
  );
}
