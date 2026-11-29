/** Shared SPK status vocabulary; the six stages mirror `SPK_STEPS` in spk-stepper.tsx. */
const STATUS_LANGKAH: Readonly<Record<string, number>> = {
  DIRENCANAKAN: 1,
  MENUNGGU_BAHAN: 2,
  CEK_BAHAN: 2,
  BAHAN_CUKUP: 2,
  BAHAN_KURANG: 2,
  MENUNGGU_PEMBELIAN: 2,
  BAHAN_SIAP: 2,
  DIPROSES: 3,
  BERJALAN: 3,
  HASIL_DICATAT: 4,
  MENUNGGU_QC: 4,
  REWORK: 4,
  REJECTED: 4,
  QC_PASSED: 5,
  BARANG_JADI: 5,
  SELESAI: 6,
};

const STATUS_TIDAK_DIKETAHUI = "Status tidak dikenal";

/** One mapping for every SpkStepper caller, including `statusInti`-based screens. */
export function langkahSpkDariStatus(status: string | null | undefined): number {
  return (status && STATUS_LANGKAH[status]) || 1;
}

/** Unknown statuses get an explicit label instead of an empty status cell. */
export function labelStatusSpk(
  status: string,
  statuses: readonly { value: string; label: string }[],
): string {
  return statuses.find((option) => option.value === status)?.label ?? STATUS_TIDAK_DIKETAHUI;
}
