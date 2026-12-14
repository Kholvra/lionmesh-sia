/**
 * A journal source is shown by its document number. Legacy payroll journals
 * stored the transfer batch id (a UUID) when the bank reference was blank, so a
 * bare UUID is hidden instead of printed as if it were a document. The
 * correction suffix stays visible because a reversed row must remain readable.
 */
const POLA_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AKHIRAN_KOREKSI = "-KOREKSI";

/** Journal source vocabulary: codes become the Indonesian labels readers know. */
const LABEL_TIPE: Record<string, string> = {
  PERINTAH_PRODUKSI: "Perintah produksi",
  PENGIRIMAN: "Pengiriman",
  FAKTUR: "Faktur",
  PENERIMAAN: "Penerimaan",
  PENERIMAAN_BARANG_JADI: "Penerimaan barang jadi",
  PEMAKAIAN_BAHAN: "Pemakaian bahan",
  PENERIMAAN_BARANG: "Penerimaan barang",
  INVOICE_PEMASOK: "Invoice pemasok",
  PEMBAYARAN_GAJI: "Pembayaran gaji",
  PEMBAYARAN_PEMASOK: "Pembayaran pemasok",
  PAYROLL_GAJI: "Payroll gaji",
  RETUR: "Retur",
  SALDO_AWAL: "Saldo awal",
};

const LABEL_PEMICU: Record<string, string> = {
  HPP: "HPP",
  PENERBITAN: "Penerbitan",
  PEMBAYARAN: "Pembayaran",
  OVERHEAD: "Overhead",
  BAHAN: "Bahan",
  SELESAI: "Selesai",
  TKL: "TKL",
  KERUGIAN: "Kerugian",
  QC_LULUS: "QC lulus",
  SAHKAN: "Sahkan",
  BAYAR_GAJI: "Bayar gaji",
  POSTING: "Posting",
  AKRUAL: "Akrual",
  BAYAR: "Bayar",
  VERIFIKASI_PEMBAYARAN: "Verifikasi pembayaran",
  KREDIT_MEMO: "Kredit memo",
  TERBITKAN_FAKTUR: "Terbitkan faktur",
  KIRIM_PENGIRIMAN: "Kirim pengiriman",
  SETUJUI_PAYROLL: "Setujui payroll",
  SALDO_AWAL: "Saldo awal",
  RETUR_PEMASOK: "Retur pemasok",
};

/** Free-text triggers stay as written; unknown codes become a readable sentence. */
function rapikanKode(kode: string): string {
  if (kode.includes(" ")) return kode;
  const kata = kode.toLowerCase().replaceAll("_", " ");
  return kata.charAt(0).toUpperCase() + kata.slice(1);
}

export function labelTipeSumber(tipe: string): string {
  return LABEL_TIPE[tipe] ?? rapikanKode(tipe);
}

export function labelPemicu(pemicu: string): string {
  return LABEL_PEMICU[pemicu] ?? rapikanKode(pemicu);
}


export function nomorSumberTampil(
  _tipe: string,
  nomor: string,
): string | null {
  const koreksi = nomor.endsWith(AKHIRAN_KOREKSI);
  const dasar = koreksi ? nomor.slice(0, -AKHIRAN_KOREKSI.length) : nomor;
  if (!POLA_UUID.test(dasar)) return nomor;
  return koreksi ? "koreksi" : null;
}

export function labelSumberTampil(tipe: string, nomor: string): string {
  const tampil = nomorSumberTampil(tipe, nomor);
  const label = labelTipeSumber(tipe);
  return tampil ? `${label} · ${tampil}` : label;
}
