import type { TipeKaryawan } from "@/modules/penggajian/karyawan/types";

/**
 * Account roles come from FND-006; only the ledger resolves them to numbers.
 * `selisih_pembulatan` is the D-77 cross-cycle account 603 after migration 0044.
 */
export const PERAN_AKUN = {
  tenagaKerjaLangsung: "tenaga_kerja_langsung",
  bebanGajiAdmin: "beban_gaji_admin",
  utangGaji: "utang_gaji",
  utangBpjs: "utang_bpjs",
  utangPph21: "utang_pph21",
  utangBpjsPemberiKerja: "utang_bpjs_pemberi_kerja",
  bebanBpjsPemberiKerja: "beban_bpjs_pemberi_kerja",
  kasBank: "kas_bank",
  selisihPembulatan: "selisih_pembulatan",
} as const;

/** Registered by migration 0045; `post_journal` rejects any other code. */
export const SUMBER_JURNAL = {
  akrual: "PAYROLL_GAJI",
  pembayaran: "PEMBAYARAN_GAJI",
  pembalikan: "PEMBALIKAN",
} as const;

export const PICU_JURNAL = {

  setujui: "SETUJUI_PAYROLL",
  bayar: "BAYAR_GAJI",
  ulang: "ULANG_TRANSFER_GAJI",
  koreksi: "KOREKSI_PAYROLL",
  posting: "SELESAI_PEMBAYARAN_GAJI",
} as const;

export const TIPE_BEBAN: Record<TipeKaryawan, string> = {
  PRODUKSI: PERAN_AKUN.tenagaKerjaLangsung,
  NON_PRODUKSI: PERAN_AKUN.bebanGajiAdmin,
};

export const KOMPONEN_PENDAPAT = [
  "GAJI_POKOK",
  "TUNJANGAN_TETAP",
  "TUNJANGAN_KEHADIRAN",
  "LEMBUR",
  "POTONGAN_KETIDAKHADIRAN",
] as const;

export const KOMPONEN_BPJS = ["BPJS_JHT", "BPJS_JP", "BPJS_KESEHATAN"] as const;
export const KOMPONEN_PPH21 = "PPH21";
export const KOMPONEN_PEMBERI_KERJA = [
  "BPJS_JHT_PEMBERI_KERJA",
  "BPJS_JP_PEMBERI_KERJA",
  "BPJS_KESEHATAN_PEMBERI_KERJA",
  "BPJS_JKK",
  "BPJS_JKM",
] as const;

/** All calculation codes are recognized; BPJS/PPh 21 are employee liabilities in the accrual. */
export const KODE_KOMPONEN_DIKNOWN = [
  ...KOMPONEN_PENDAPAT,
  ...KOMPONEN_BPJS,
  KOMPONEN_PPH21,
  ...KOMPONEN_PEMBERI_KERJA,
] as const;

export const LABEL_PERAN: Record<string, string> = {
  [PERAN_AKUN.tenagaKerjaLangsung]: "Tenaga kerja langsung",
  [PERAN_AKUN.bebanGajiAdmin]: "Beban gaji administrasi",
  [PERAN_AKUN.utangGaji]: "Utang gaji",
  [PERAN_AKUN.utangBpjs]: "Utang BPJS",
  [PERAN_AKUN.utangPph21]: "Utang PPh 21",
  [PERAN_AKUN.utangBpjsPemberiKerja]: "Utang BPJS pemberi kerja",
  [PERAN_AKUN.bebanBpjsPemberiKerja]: "Beban BPJS pemberi kerja",
  [PERAN_AKUN.kasBank]: "Kas bank",
  [PERAN_AKUN.selisihPembulatan]: "Selisih pembulatan",
};

export const LABEL_KOMPONEN: Record<string, string> = {
  GAJI_POKOK: "Gaji pokok",
  TUNJANGAN_TETAP: "Tunjangan tetap",
  TUNJANGAN_KEHADIRAN: "Tunjangan kehadiran",
  LEMBUR: "Lembur",
  POTONGAN_KETIDAKHADIRAN: "Potongan ketidakhadiran",
  BPJS_JHT: "BPJS ketenagakerjaan (JHT)",
  BPJS_JP: "BPJS ketenagakerjaan (JP)",
  BPJS_KESEHATAN: "BPJS kesehatan",
  PPH21: "PPh 21",
  BPJS_JHT_PEMBERI_KERJA: "BPJS JHT pemberi kerja",
  BPJS_JP_PEMBERI_KERJA: "BPJS JP pemberi kerja",
  BPJS_KESEHATAN_PEMBERI_KERJA: "BPJS Kesehatan pemberi kerja",
  BPJS_JKK: "BPJS JKK",
  BPJS_JKM: "BPJS JKM",
};

export const LABEL_TIPE: Record<TipeKaryawan, string> = {
  PRODUKSI: "Produksi",
  NON_PRODUKSI: "Non-Produksi",
};
