export const SUMBER_JURNAL_PENGELUARAN = [
  "PENERIMAAN_BARANG",
  "INVOICE_PEMASOK",
  "PEMBAYARAN_PEMASOK",
  "PEMBALIKAN",
] as const;

export type SumberJurnalPengeluaran = (typeof SUMBER_JURNAL_PENGELUARAN)[number];

export interface JurnalPengeluaranRingkas {
  id: string;
  tanggal: string;
  sumberTipe: string;
  sumberId: string;
  sumberNomor: string;
  sumberPemicu: string;
  totalDebit: number;
  totalKredit: number;
  jurnalAsalId: string | null;
  createdAt: string;
}

export interface JurnalPengeluaranBaris {
  id: string;
  akunNomor: string;
  akunNama: string;
  akunPeran: string;
  debit: number;
  kredit: number;
}

export interface JurnalPengeluaranDetail extends JurnalPengeluaranRingkas {
  baris: JurnalPengeluaranBaris[];
}
