export interface PemasokOpsi {
  id: string;
  nama: string;
}

export interface LaporanPembelianRow {
  invoiceId: string;
  tanggal: string;
  poId: string | null;
  nomorPo: string | null;
  penerimaanId: string;
  nomorPenerimaan: string | null;
  pemasok: string;
  item: string;
  qty: string;
  /** Cents, bigint text; formatting belongs to the screen. */
  totalCents: string;
}

export interface LaporanPembayaranRow {
  pembayaranId: string;
  tanggal: string;
  nomor: string;
  invoiceRef: string;
  /** Cents, bigint text. */
  nominalCents: string;
  rekening: string;
}

export interface LaporanUtangRow {
  invoiceId: string;
  nomorInvoice: string;
  jatuhTempo: string;
  /** Cents, bigint text. */
  totalCents: string;
  /** Cents, bigint text. */
  terbayarCents: string;
  /** Cents, bigint text, from `invoice_pemasok_sisa`. */
  sisaCents: string;
  umurHari: number;
  bucketLabel: string;
}

export interface RekonsiliasiUtang {
  totalSisaCents: string;
  saldoC009Cents: string;
  selisihCents: string;
}

export interface LaporanPembelianData {
  rows: LaporanPembelianRow[];
  pemasok: PemasokOpsi[];
}

export interface LaporanPembayaranData {
  rows: LaporanPembayaranRow[];
  pemasok: PemasokOpsi[];
}

export interface LaporanUtangData {
  rows: LaporanUtangRow[];
  pemasok: PemasokOpsi[];
  rekonsiliasi: RekonsiliasiUtang;
}
