export const MAKS_BUKTI_BYTE = 5 * 1024 * 1024;
export const PESAN_BUKTI_UKURAN = "Bukti transfer maksimal 5 MB.";
export const PESAN_BUKTI_TIPE = "Bukti transfer harus PDF, JPG, atau PNG.";

const TIPE_BUKTI = new Set(["application/pdf", "image/jpeg", "image/png"]);

export function validasiBerkasBukti(berkas: {
  size: number;
  type: string;
}): string | null {
  if (!TIPE_BUKTI.has(berkas.type)) return PESAN_BUKTI_TIPE;
  if (berkas.size > MAKS_BUKTI_BYTE) return PESAN_BUKTI_UKURAN;
  return null;
}

/** Keep a storage detail for diagnosis but strip control characters/newlines. */
export function pesanGagalUnggah(detail: string | null | undefined): string {
  const bersih = (detail ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  return bersih
    ? `Gagal mengunggah bukti transfer: ${bersih}`
    : "Gagal mengunggah bukti transfer.";
}
