/**
 * Domain status option lists for produksi screens.
 *
 * Kept as plain data so screens can render the adopted Badge directly:
 *   <Badge color={option.tone} size="sm" type="color">{option.label}</Badge>
 * An unknown status renders nothing, as with the previous StatusBadge.
 */

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export type StatusOption = {
  value: string;
  label: string;
  tone: StatusTone;
};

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
