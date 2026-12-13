import { parseDecimal, type DecimalOptions } from "../ledger/money.ts";

const OPSI_QTY: DecimalOptions = {
  scale: 4,
  allowNegative: false,
  rejectExcessPrecision: true,
  trim: true,
};

export function qtyDesimal(value: string): bigint {
  return parseDecimal(value, OPSI_QTY) ?? BigInt(0);
}

export function formatQtyDesimal(value: bigint): string {
  const faktor = BigInt(10_000);
  const bulat = value / faktor;
  const pecahan = (value % faktor).toString().padStart(4, "0").replace(/0+$/, "");
  return pecahan ? `${bulat}.${pecahan}` : String(bulat);
}

/** Exact 4-decimal subtraction: 4.2 - (1.4 + 2.8) is zero, never 8.88e-16. */
export function sisaQtyDesimal(
  qtyPo: string,
  diterima: readonly string[],
): string {
  const sisa = diterima.reduce(
    (jumlah, value) => jumlah - qtyDesimal(value),
    qtyDesimal(qtyPo),
  );
  return sisa > BigInt(0) ? formatQtyDesimal(sisa) : "0";
}
