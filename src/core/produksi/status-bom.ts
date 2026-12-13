import type { StatusVersiBom } from "./types";

export interface VersiBomStatusInput {
  id: string;
  produk_id: string;
  versi: number;
  berlaku_dari: string;
}

type VersiMenang = Pick<VersiBomStatusInput, "id" | "berlaku_dari" | "versi">;

function lebihBaru(kandidat: VersiMenang, aktif: VersiMenang): boolean {
  if (kandidat.berlaku_dari !== aktif.berlaku_dari) {
    return kandidat.berlaku_dari > aktif.berlaku_dari;
  }
  if (kandidat.versi !== aktif.versi) return kandidat.versi > aktif.versi;
  return kandidat.id > aktif.id;
}

/**
 * Effective (BERLAKU) is the newest version whose `berlaku_dari` is not in the
 * future. Future versions are scheduled (TERJADWAL) and must never demote the
 * version that is active today.
 *
 * `berlaku_dari` is unique per product in the schema, so the same-date
 * tie-breaker is a deterministic fallback: higher `versi` wins, then `id`.
 */
export function tentukanStatusVersiBom(
  daftar: readonly VersiBomStatusInput[],
  hariIni: string,
): Map<string, StatusVersiBom> {
  const menang = new Map<string, VersiMenang>();
  for (const versi of daftar) {
    if (versi.berlaku_dari > hariIni) continue;
    const aktif = menang.get(versi.produk_id);
    if (!aktif || lebihBaru(versi, aktif)) menang.set(versi.produk_id, versi);
  }

  const status = new Map<string, StatusVersiBom>();
  for (const versi of daftar) {
    const berlaku = versi.berlaku_dari <= hariIni
      && menang.get(versi.produk_id)?.id === versi.id;
    status.set(versi.id, versi.berlaku_dari > hariIni
      ? "TERJADWAL"
      : berlaku ? "BERLAKU" : "DIGANTIKAN");
  }
  return status;
}
