/**
 * A journal source is shown by its document number. Legacy payroll journals
 * stored the transfer batch id (a UUID) when the bank reference was blank, so a
 * bare UUID is hidden instead of printed as if it were a document. The
 * correction suffix stays visible because a reversed row must remain readable.
 */
const POLA_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AKHIRAN_KOREKSI = "-KOREKSI";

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
  return tampil ? `${tipe} · ${tampil}` : tipe;
}
