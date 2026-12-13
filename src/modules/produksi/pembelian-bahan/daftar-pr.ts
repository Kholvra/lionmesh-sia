import type { PurchaseRequestItem } from "./types";
import { konversiStokTeksKeTon } from "../satuan-stok.ts";

/**
 * Cancelled and rejected requests are not active work. Other terminal states
 * still belong to the "dikeluarkan" history tab.
 */
export function statusTabPr(
  status: string,
): PurchaseRequestItem["status"] | null {
  if (status === "DIBATALKAN" || status === "DITOLAK") return null;
  if (status === "SELESAI" || status === "TERKIRIM") return "DIKELUARKAN";
  if (status === "DISETUJUI") return "MENUNGGU_PEMBELIAN";
  return "DIPERIKSA_PURCHASING";
}

/** Qty lines live in their own units; the list always shows the ton total. */
export function jumlahTonBarisPr(
  baris: readonly { qty: string; satuan_id: string }[],
  satuanKode: ReadonlyMap<string, string>,
): number | null {
  let total = 0;
  for (const item of baris) {
    const ton = konversiStokTeksKeTon(
      item.qty,
      satuanKode.get(item.satuan_id) ?? "",
    );
    if (ton === null) return null;
    total += ton;
  }
  return total;
}
