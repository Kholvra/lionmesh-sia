import type { StatusOption } from "../../../components/ui/index.ts";
import {
  formatTanggal as formatTanggalLib,
  formatTanggalWaktu,
} from "../../../lib/format/date.ts";

export const STATUS_PERMINTAAN: readonly StatusOption[] = [
  { value: "DIAJUKAN", label: "Diajukan", tone: "info" },
  { value: "REVISI", label: "Revisi", tone: "warning" },
  { value: "MENUNGGU_PERSETUJUAN", label: "Menunggu persetujuan", tone: "warning" },
  { value: "DISETUJUI", label: "Disetujui", tone: "success" },
  { value: "PEMASOK_DITETAPKAN", label: "Pemasok ditetapkan", tone: "success" },
  { value: "DITERBITKAN", label: "PO terbit", tone: "info" },
  { value: "DITOLAK", label: "Ditolak", tone: "danger" },
  { value: "DIBATALKAN", label: "Dibatalkan", tone: "neutral" },
];

/** Timestamp → shared Asia/Jakarta date and time (`.` punctuation). */
export function formatTanggal(value: string): string {
  return formatTanggalWaktu(value);
}

/** Calendar date → shared Asia/Jakarta date, without a time component. */
export function formatTanggalSingkat(value: string): string {
  return formatTanggalLib(value);
}

const QTY_FORMATTER = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 });

export function formatQty(value: string): string {
  return QTY_FORMATTER.format(Number(value));
}

const LABEL_AKSI: Record<string, string> = {
  BUAT: "Permintaan dibuat",
  PERIKSA: "Diperiksa Purchasing",
  SETUJUI: "Disetujui",
  TOLAK: "Ditolak",
  REVISI: "Dikembalikan untuk revisi",
  REVISI_SELESAI: "Revisi selesai",
  AJUKAN: "Diajukan",
  BATAL: "Dibatalkan",
  PILIH_PEMASOK: "Pemasok ditetapkan",
  TERBITKAN: "PO diterbitkan",
};

export function labelAksi(aksi: string): string {
  return LABEL_AKSI[aksi] ?? aksi;
}
