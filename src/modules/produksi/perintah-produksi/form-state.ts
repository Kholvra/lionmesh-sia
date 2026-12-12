import type { BomItem } from "@/modules/produksi/bom-produk/types";
import { hitungKebutuhanBahan, type KebutuhanBahan } from "../kebutuhan-bahan.ts";

export function parseLembar(val: string): number {
  const cleaned = val.replace(/lembar/gi, "").replace(/\./g, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? Math.floor(num) : NaN;
}

/**
 * The form only depends on an effective BOM. Material requirement is a
 * preview, so an empty or invalid quantity must not hide the quantity field
 * that the user needs to fill in.
 */
export function formSpkDapatDitampilkan(bomList: readonly Pick<BomItem, "id">[]): boolean {
  return bomList.length > 0;
}

export function hitungKebutuhanBahanPratinjau(
  jumlahInput: string,
  bom: BomItem | null,
  stokTersediaTon: number | null,
): KebutuhanBahan | null {
  if (!bom) return null;
  const qty = parseLembar(jumlahInput);
  const validQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
  return hitungKebutuhanBahan(validQty, bom, stokTersediaTon);
}
