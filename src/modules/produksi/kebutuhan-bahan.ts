import type { BomItem } from "@/modules/produksi/bom-produk/types";

export interface KebutuhanBahan {
  perLembarKg: number;
  persenScrap: number;
  totalKg: number;
  totalTon: number;
  stokTersediaTon: number | null;
  kekuranganTon: number;
  isKurang: boolean;
  perLembarText: string;
  totalTonText: string;
  tersediaTonText: string;
  kebutuhanText: string;
  kekuranganText: string;
}

function formatTon(value: number): string {
  return `${value.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} ton`;
}

/** Tolerance is stored as a numeric string, but the UI may show it with `%`. */
export function parsePersenScrap(toleransiScrap: string): number {
  return Number(toleransiScrap.replace("%", "").replace(",", ".").trim());
}

export function hitungKebutuhanKg(
  jumlahLembar: number,
  qtyPerLembarKg: number,
  persenScrap: number,
): number | null {
  if (
    !Number.isFinite(jumlahLembar) ||
    jumlahLembar <= 0 ||
    !Number.isFinite(qtyPerLembarKg) ||
    qtyPerLembarKg <= 0 ||
    !Number.isFinite(persenScrap) ||
    persenScrap < 0 ||
    persenScrap >= 100
  ) {
    return null;
  }
  return jumlahLembar * qtyPerLembarKg * (1 + persenScrap / 100);
}

/**
 * Material requirement for one WO. Stock is supplied by the caller from the
 * inventory read model; no default or exemplar stock exists here.
 */
export function hitungKebutuhanBahan(
  jumlahLembar: number,
  bom: Pick<
    BomItem,
    "jumlahPerLembarKg" | "toleransiScrap" | "komponenKode"
  >,
  stokTersediaTon: number | null,
): KebutuhanBahan | null {
  const persenScrap = parsePersenScrap(bom.toleransiScrap);
  const totalKg = hitungKebutuhanKg(
    jumlahLembar,
    bom.jumlahPerLembarKg,
    persenScrap,
  );
  if (
    totalKg === null ||
    (stokTersediaTon !== null &&
      (!Number.isFinite(stokTersediaTon) || stokTersediaTon < 0))
  ) {
    return null;
  }

  const totalTon = totalKg / 1000;
  const stok = stokTersediaTon;
  const kekuranganTon = Math.max(0, totalTon - (stok ?? 0));

  return {
    perLembarKg: bom.jumlahPerLembarKg,
    persenScrap,
    totalKg,
    totalTon,
    stokTersediaTon: stok,
    kekuranganTon,
    isKurang: stok === null || totalTon > stok,
    perLembarText: `${bom.jumlahPerLembarKg.toLocaleString("id-ID", {
      minimumFractionDigits: 1,
    })} kg + scrap ${bom.toleransiScrap}`,
    totalTonText: formatTon(totalTon),
    tersediaTonText: stok === null ? "Stok belum tercatat" : formatTon(stok),
    kebutuhanText: formatTon(Number(totalTon.toFixed(1))),
    kekuranganText: formatTon(Number(kekuranganTon.toFixed(1))),
  };
}


export interface KebutuhanKomponenBahan extends KebutuhanBahan {
  produkId: string;
  komponenKode: string;
  komponenNama: string;
  satuanId: string;
  satuanKode: string;
}

export interface KomponenBomRingkas {
  produkId: string;
  kode: string;
  nama: string;
  qtyPerUnit: number;
  satuanId: string;
  satuanKode: string;
}

/** Every BOM component gets its own requirement; no component is ignored. */
export function hitungKebutuhanSemuaKomponen(
  jumlahLembar: number,
  bom: Pick<BomItem, "toleransiScrap" | "komponenKode"> & {
    komponenList?: readonly KomponenBomRingkas[];
    jumlahPerLembarKg?: number;
  },
  stokPerProduk: ReadonlyMap<string, number | null>,
): KebutuhanKomponenBahan[] {
  const daftar = bom.komponenList ?? [];
  if (daftar.length === 0) return [];
  return daftar
    .map((komponen) => {
      const hasil = hitungKebutuhanBahan(
        jumlahLembar,
        {
          jumlahPerLembarKg: komponen.qtyPerUnit,
          toleransiScrap: bom.toleransiScrap,
          komponenKode: komponen.kode,
        },
        stokPerProduk.get(komponen.produkId) ?? null,
      );
      return hasil ? {
        ...hasil,
        produkId: komponen.produkId,
        komponenKode: komponen.kode,
        komponenNama: komponen.nama,
        satuanId: komponen.satuanId,
        satuanKode: komponen.satuanKode,
      } : null;
    })
    .filter((item): item is KebutuhanKomponenBahan => item !== null);
}
