export type KategoriGudang = "BAHAN" | "JADI" | "UMUM";
export type KategoriPo = "BAHAN" | "JADI" | "CAMPURAN" | "TIDAK_DIKENAL";

export interface GudangKategori {
  id: string;
  nama: string;
  kategori: KategoriGudang;
}

export function kategoriDariTipeProduk(tipe: string): "BAHAN" | "JADI" | null {
  if (tipe === "barang_jadi") return "JADI";
  if (tipe === "bahan" || tipe === "barang_dalam_proses") return "BAHAN";
  return null;
}

export function klasifikasiPo(tipeList: readonly string[]): KategoriPo {
  const kategori = new Set<"BAHAN" | "JADI">();
  for (const tipe of tipeList) {
    const hasil = kategoriDariTipeProduk(tipe);
    if (!hasil) return "TIDAK_DIKENAL";
    kategori.add(hasil);
  }
  if (kategori.size === 0) return "TIDAK_DIKENAL";
  if (kategori.size > 1) return "CAMPURAN";
  return [...kategori][0]!;
}

/** UMUM may receive anything; BAHAN/JADI only its own category. */
export function gudangCocok(
  gudang: Pick<GudangKategori, "kategori">,
  kategoriPo: KategoriPo,
): boolean {
  if (kategoriPo === "CAMPURAN" || kategoriPo === "TIDAK_DIKENAL") return false;
  return gudang.kategori === "UMUM" || gudang.kategori === kategoriPo;
}

export function gudangUntukPo<T extends GudangKategori>(
  gudang: readonly T[],
  kategoriPo: KategoriPo,
): T[] {
  return gudang.filter((item) => gudangCocok(item, kategoriPo));
}
