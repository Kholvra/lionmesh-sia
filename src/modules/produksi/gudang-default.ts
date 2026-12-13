export interface GudangPilihan {
  id: string;
  kode: string;
  nama: string;
}

export interface SaldoGudang {
  gudang_id: string;
  qtyTon: number;
}

/** Finished goods are compared in their own base unit, never converted to tons. */
export interface SaldoGudangKasar {
  gudang_id: string;
  qty: number;
}

function urutNamaId(a: GudangPilihan, b: GudangPilihan): number {
  return a.nama.localeCompare(b.nama, "id") || a.id.localeCompare(b.id);
}

function stokPositif(
  gudang: readonly GudangPilihan[],
  saldo: readonly SaldoGudang[],
): GudangPilihan[] {
  const qty = new Map<string, number>();
  for (const row of saldo) {
    const nilai = row.qtyTon;
    if (Number.isFinite(nilai) && nilai > 0) qty.set(row.gudang_id, nilai);
  }
  return gudang.filter((item) => qty.has(item.id));
}

function qtyGudang(id: string, saldo: readonly SaldoGudang[]): number {
  const row = saldo.find((item) => item.gudang_id === id);
  const nilai = row?.qtyTon ?? 0;
  return Number.isFinite(nilai) ? nilai : 0;
}

function stokPositifKasar(
  gudang: readonly GudangPilihan[],
  saldo: readonly SaldoGudangKasar[],
): GudangPilihan[] {
  const qty = new Map<string, number>();
  for (const row of saldo) {
    if (Number.isFinite(row.qty) && row.qty > 0) qty.set(row.gudang_id, row.qty);
  }
  return gudang.filter((item) => qty.has(item.id));
}

function qtyGudangKasar(
  id: string,
  saldo: readonly SaldoGudangKasar[],
): number {
  const row = saldo.find((item) => item.gudang_id === id);
  const nilai = row?.qty ?? 0;
  return Number.isFinite(nilai) ? nilai : 0;
}

/**
 * Source warehouse is chosen by the system, never by the user in Tambah SPK.
 *
 * Order: a warehouse whose balance covers the requirement, then the largest
 * balance, then an active warehouse named like a material warehouse, then the
 * first active warehouse. Name/id sorting makes every tie deterministic even
 * when the caller does not preserve a specific order.
 */
export function pilihGudangSumberBahan(
  gudang: readonly GudangPilihan[],
  saldo: readonly SaldoGudang[],
  kebutuhanTon: number | null,
): string | null {
  if (gudang.length === 0) return null;

  const berStok = stokPositif(gudang, saldo);
  if (berStok.length > 0) {
    const cukup = kebutuhanTon !== null && kebutuhanTon > 0
      ? berStok.filter((item) => qtyGudang(item.id, saldo) >= kebutuhanTon)
      : [];
    const kandidat = cukup.length > 0
      ? [...cukup].sort(urutNamaId)
      : [...berStok].sort((a, b) =>
          qtyGudang(b.id, saldo) - qtyGudang(a.id, saldo) || urutNamaId(a, b));
    return kandidat[0]?.id ?? null;
  }

  const bahan = gudang
    .filter((item) => item.nama.toLowerCase().includes("bahan"))
    .sort(urutNamaId);
  return (bahan[0] ?? [...gudang].sort(urutNamaId)[0])?.id ?? null;
}

/**
 * Finished-goods destination defaults to a warehouse already holding that
 * product. Without a balance it falls back to a warehouse named like finished
 * goods, and otherwise leaves the choice to the user at receive time.
 */
export function pilihGudangTujuanBarangJadi(
  gudang: readonly GudangPilihan[],
  saldo: readonly SaldoGudangKasar[],
): string | null {
  const berStok = stokPositifKasar(gudang, saldo);
  if (berStok.length > 0) {
    return [...berStok].sort((a, b) =>
      qtyGudangKasar(b.id, saldo) - qtyGudangKasar(a.id, saldo) || urutNamaId(a, b))[0]?.id ?? null;
  }
  const jadi = gudang
    .filter((item) => item.nama.toLowerCase().includes("barang jadi"))
    .sort(urutNamaId);
  return jadi[0]?.id ?? null;
}
