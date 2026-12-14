/**
 * Payment journals carry the bank transfer reference. Legacy rows fell back to
 * the transfer batch id (a UUID) when that reference was blank; the period
 * document number is already human-readable, so use it instead of inventing a
 * new numbering format.
 */
export function sumberNomorPembayaran(
  referensi: string | null | undefined,
  periodeNomor: string,
): string {
  return referensi?.trim() || periodeNomor;
}
