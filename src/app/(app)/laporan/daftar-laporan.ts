export const DAFTAR_LAPORAN = [
  {
    slug: "buku-besar",
    judul: "Buku besar",
    deskripsi:
      "Setiap baris jurnal yang memengaruhi satu akun, dengan saldo berjalan.",
  },
  {
    slug: "neraca-saldo",
    judul: "Neraca saldo",
    deskripsi:
      "Saldo debit dan kredit setiap akun sampai akhir periode, beserta selisihnya.",
  },
  {
    slug: "laba-rugi",
    judul: "Laba rugi",
    deskripsi:
      "Pendapatan, beban, dan laba bersih periode dari akun peran pendapatan dan beban.",
  },
  {
    slug: "neraca",
    judul: "Neraca",
    deskripsi:
      "Aktiva, kewajiban, dan ekuitas sampai akhir periode, termasuk laba tahun berjalan.",
  },
  {
    slug: "daftar-jurnal",
    judul: "Daftar jurnal",
    deskripsi: "Seluruh jurnal dan barisnya pada periode terpilih.",
  },
  {
    slug: "arus-kas",
    judul: "Arus kas",
    deskripsi: "Mutasi kas dan bank pada periode terpilih, dengan saldo berjalan.",
  },
  {
    slug: "kartu-persediaan",
    judul: "Kartu persediaan",
    deskripsi:
      "Mutasi dan saldo per produk dan per gudang pada periode terpilih.",
  },
  {
    slug: "rekonsiliasi-stok",
    judul: "Rekonsiliasi stok",
    deskripsi:
      "Perbandingan stok fisik hasil opname, mutasi, saldo, dan jurnal persediaan per produk serta gudang.",
  },
] as const;

export type LaporanSlug = (typeof DAFTAR_LAPORAN)[number]["slug"];
const DASAR_RUTE = "/laporan";
const RUTE_PERIODE = `${DASAR_RUTE}/periode`;

/** Single source of truth for report and period routes. */
export const RUTE = {
  dasar: DASAR_RUTE,
  periode: RUTE_PERIODE,
  laporan: Object.fromEntries(
    DAFTAR_LAPORAN.map(({ slug }) => [slug, `${DASAR_RUTE}/${slug}`]),
  ) as Record<LaporanSlug, string>,
  tutupPeriode: (kunci: string) => `${RUTE_PERIODE}/${kunci}/tutup`,
  periodeBerhasil: (kunci: string) =>
    `${RUTE_PERIODE}?berhasil=${encodeURIComponent(kunci)}`,
} as const;

export function isLaporanSlug(value: string): value is LaporanSlug {
  return DAFTAR_LAPORAN.some((laporan) => laporan.slug === value);
}

export function cariLaporan(slug: LaporanSlug) {
  const laporan = DAFTAR_LAPORAN.find((item) => item.slug === slug);
  if (!laporan) {
    throw new Error(`Laporan tidak dikenal: ${slug}`);
  }
  return laporan;
}
