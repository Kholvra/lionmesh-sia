import { formatRupiah } from "@/lib/format/money";

/** Angka laporan disimpan dalam rupiah desimal; tampilan dibulatkan ke rupiah utuh. */
export function formatUang(nilai: number): string {
  return formatRupiah(BigInt(Math.round(nilai)) * BigInt(100));
}

const LABEL_SUMBER: Readonly<Record<string, string>> = {
  PENGIRIMAN: "Pengiriman",
  FAKTUR: "Faktur",
  PENERIMAAN: "Penerimaan",
  RETUR: "Retur",
  PEMBALIKAN: "Pembalik",
};

const LABEL_JENIS: Readonly<Record<string, string>> = {
  FAKTUR: "Faktur",
  RETUR: "Retur",
};

const LABEL_STATUS: Readonly<Record<string, string>> = {
  DITERBITKAN: "Diterbitkan",
  SEBAGIAN_LUNAS: "Sebagian lunas",
  LUNAS: "Lunas",
  DIBATALKAN: "Dibatalkan",
  SELESAI: "Selesai",
};

/** Kode dokumen tetap dipakai sebagai data; hanya label tampilan yang diterjemahkan. */
export function labelSumber(tipe: string): string {
  return LABEL_SUMBER[tipe] ?? tipe;
}

export function labelJenisDokumen(jenis: string): string {
  return LABEL_JENIS[jenis] ?? jenis;
}

export function labelStatusDokumen(status: string): string {
  return LABEL_STATUS[status] ?? status;
}
