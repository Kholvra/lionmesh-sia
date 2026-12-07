import type { AksiDomain } from "@/lib/auth/permissions";

export type NavIcon =
  | "dashboard"
  | "notifikasi"
  | "pendapatan"
  | "pengeluaran"
  | "produksi"
  | "penggajian"
  | "laporan"
  | "periode"
  | "pengaturan";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIcon;
  /** False keeps a planned route from becoming a dead link. */
  tersedia: boolean;
  /** When set, only roles holding any listed action see the item. */
  aksi?: AksiDomain | readonly AksiDomain[];
};

export type NavCycle = NavItem & {
  /** Stable accordion key; the cycle row itself never navigates. */
  id: string;
  children: readonly NavItem[];
};

/**
 * Cycle rows are accordion headers, so a cycle href is a route prefix used
 * for active-state matching — not a navigable landing entry (D-69).
 */
export const NAV_CYCLES: readonly NavCycle[] = [
  {
    id: "pendapatan",
    label: "Pendapatan",
    href: "/pendapatan",
    icon: "pendapatan",
    tersedia: true,
    children: [
      {
        label: "Pelanggan",
        href: "/pendapatan/pelanggan",
        icon: "pendapatan",
        tersedia: true,
        aksi: "lihat_master_pelanggan",
      },
      {
        label: "Pesanan",
        href: "/pendapatan/pesanan",
        icon: "pendapatan",
        tersedia: true,
        aksi: "lihat_pesanan_penjualan",
      },
      {
        label: "Ketersediaan barang",
        href: "/pendapatan/ketersediaan",
        icon: "pendapatan",
        tersedia: true,
        aksi: "lihat_ketersediaan_barang",
      },
      {
        label: "Pengiriman",
        href: "/pendapatan/pengiriman",
        icon: "pendapatan",
        tersedia: true,
        aksi: "lihat_pengiriman",
      },
      {
        label: "Faktur penjualan",
        href: "/pendapatan/faktur",
        icon: "pendapatan",
        tersedia: true,
        aksi: ["terbitkan_faktur", "lihat_piutang"],
      },
      {
        label: "Piutang",
        href: "/pendapatan/piutang",
        icon: "pendapatan",
        tersedia: true,
        aksi: "lihat_piutang",
      },
      {
        label: "Pembayaran",
        href: "/pendapatan/pembayaran",
        icon: "pendapatan",
        tersedia: true,
        aksi: [
          "catat_pembayaran_piutang",
          "verifikasi_pembayaran_piutang",
          "lihat_piutang",
        ],
      },
      {
        label: "Retur penjualan",
        href: "/pendapatan/retur",
        icon: "pendapatan",
        tersedia: true,
        aksi: [
          "buat_pesanan",
          "buat_pengiriman",
          "setujui_retur_penjualan",
          "periksa_qc_barang_retur",
          "lihat_piutang",
        ],
      },
      {
        label: "Jurnal penjualan",
        href: "/pendapatan/jurnal",
        icon: "pendapatan",
        tersedia: true,
        aksi: ["lihat_piutang", "lihat_laporan_kas", "terbitkan_faktur"],
      },
      {
        label: "Laporan pendapatan",
        href: "/pendapatan/laporan",
        icon: "laporan",
        tersedia: true,
        aksi: ["lihat_laporan_penjualan", "lihat_piutang", "lihat_laporan_kas"],
      },
    ],
  },
  {
    id: "pengeluaran",
    label: "Pengeluaran",
    href: "/pengeluaran",
    icon: "pengeluaran",
    tersedia: true,
    children: [
      {
        label: "Pemasok",
        href: "/pengeluaran/pemasok",
        icon: "pengeluaran",
        tersedia: true,
        aksi: ["buat_ubah_pemasok", "verifikasi_pembayaran_pemasok"],
      },
      {
        label: "Permintaan pembelian",
        href: "/pengeluaran/permintaan",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_permintaan_pembelian",
      },
      {
        label: "Pemilihan pemasok",
        href: "/pengeluaran/pemilihan-pemasok",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_laporan_pembelian",
      },
      {
        label: "Purchase Order (PO)",
        href: "/pengeluaran/purchase-order",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_laporan_pembelian",
      },
      {
        label: "Penerimaan barang",
        href: "/pengeluaran/penerimaan",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_penerimaan_barang",
      },
      {
        label: "Faktur pemasok",
        href: "/pengeluaran/invoice-pemasok",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_invoice_pemasok",
      },
      {
        label: "QC bahan",
        href: "/pengeluaran/qc",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_hasil_qc",
      },
      {
        label: "Pembayaran pemasok",
        href: "/pengeluaran/pembayaran",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_pembayaran_pemasok",
      },
      {
        label: "Rekonsiliasi bank",
        href: "/pengeluaran/rekonsiliasi-bank",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "rekonsiliasi_bank",
      },
      {
        label: "Retur pemasok",
        href: "/pengeluaran/retur-pemasok",
        icon: "pengeluaran",
        tersedia: true,
        aksi: "lihat_hasil_qc",
      },
      {
        label: "Daftar Pembelian",
        href: "/pengeluaran/laporan/pembelian",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_pembelian",
      },
      {
        label: "Pembayaran Pemasok",
        href: "/pengeluaran/laporan/pembayaran",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_kas",
      },
      {
        label: "Sisa Utang per Invoice",
        href: "/pengeluaran/laporan/sisa-utang",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_invoice_pemasok",
      },
      {
        label: "Jurnal pengeluaran",
        href: "/pengeluaran/jurnal",
        icon: "laporan",
        tersedia: true,
        aksi: [
          "lihat_laporan_pembelian",
          "lihat_laporan_kas",
          "lihat_invoice_pemasok",
          "lihat_laporan_keuangan",
        ],
      },
    ],
  },
  {
    id: "produksi",
    label: "Produksi",
    href: "/produksi",
    icon: "produksi",
    tersedia: true,
    children: [
      {
        label: "BOM produk",
        href: "/produksi/bom-produk",
        icon: "produksi",
        tersedia: true,
        aksi: "lihat_bom",
      },
      {
        label: "Perintah produksi",
        href: "/produksi/perintah-produksi",
        icon: "produksi",
        tersedia: true,
        aksi: "lihat_perintah_produksi",
      },
      {
        label: "Pembelian bahan",
        href: "/produksi/pembelian-bahan/daftar",
        icon: "produksi",
        tersedia: true,
        aksi: ["verifikasi_permintaan_bahan", "setujui_pembelian_bahan", "ajukan_permintaan_bahan"],
      },
      {
        label: "Hasil produksi",
        href: "/produksi/hasil-produksi",
        icon: "produksi",
        tersedia: true,
        aksi: "lihat_perintah_produksi",
      },
      {
        label: "Kartu jam kerja & HPP",
        href: "/produksi/kartu-jam-kerja",
        icon: "produksi",
        tersedia: true,
        aksi: "lihat_kartu_jam_kerja",
      },
      {
        label: "Laporan & efisiensi",
        href: "/produksi/laporan",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_produksi",
      },
    ],
  },
  {
    id: "penggajian",
    label: "MSDM & Penggajian",
    href: "/penggajian",
    icon: "penggajian",
    tersedia: true,
    children: [
      {
        label: "Karyawan",
        href: "/penggajian/karyawan",
        icon: "penggajian",
        tersedia: true,
        aksi: "baca_data_karyawan",
      },
      {
        label: "Presensi",
        href: "/penggajian/presensi",
        icon: "penggajian",
        tersedia: true,
        aksi: "catat_presensi_mandiri",
      },
      {
        label: "Lembur",
        href: "/penggajian/lembur",
        icon: "penggajian",
        tersedia: true,
        aksi: ["catat_presensi_mandiri", "rekap_presensi"],
      },
      {
        label: "Rekap presensi",
        href: "/penggajian/rekap",
        icon: "periode",
        tersedia: true,
        aksi: ["rekap_presensi", "validasi_presensi"],
      },
      {
        label: "Periode gaji",
        href: "/penggajian/periode",
        icon: "periode",
        tersedia: true,
        aksi: ["rekap_presensi", "otorisasi_koreksi_periode"],
      },
      {
        label: "Hitung gaji",
        href: "/penggajian/payroll",
        icon: "penggajian",
        tersedia: true,
        aksi: ["baca_data_karyawan", "lihat_laporan_payroll"],
      },
      {
        label: "Pembayaran gaji",
        href: "/penggajian/pembayaran",
        icon: "penggajian",
        tersedia: true,
        aksi: ["bayar_gaji", "baca_data_karyawan", "lihat_laporan_payroll"],
      },
      {
        label: "Slip gaji",
        href: "/penggajian/slip",
        icon: "penggajian",
        tersedia: true,
        aksi: "terbitkan_slip",
      },
      {
        label: "Impor presensi",
        href: "/penggajian/impor",
        icon: "penggajian",
        tersedia: true,
        aksi: "baca_impor_presensi",
      },
      {
        label: "Jurnal payroll",
        href: "/penggajian/jurnal",
        icon: "laporan",
        tersedia: true,
        aksi: "jurnal_payroll",
      },
      {
        label: "Laporan penggajian",
        href: "/penggajian/laporan",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_payroll",
      },
    ],
  },
  {
    id: "laporan",
    label: "Laporan",
    href: "/laporan",
    icon: "laporan",
    tersedia: true,
    aksi: "lihat_laporan_keuangan",
    children: [
      {
        label: "Semua laporan",
        href: "/laporan",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Buku besar",
        href: "/laporan/buku-besar",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Neraca saldo",
        href: "/laporan/neraca-saldo",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Laba rugi",
        href: "/laporan/laba-rugi",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Neraca",
        href: "/laporan/neraca",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Daftar jurnal",
        href: "/laporan/daftar-jurnal",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Arus kas",
        href: "/laporan/arus-kas",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
      {
        label: "Kartu persediaan",
        href: "/laporan/kartu-persediaan",
        icon: "laporan",
        tersedia: true,
        aksi: "lihat_laporan_keuangan",
      },
    ],
  },
];

export const NAV_LEAVES: readonly NavItem[] = [
  { label: "Dashboard", href: "/", icon: "dashboard", tersedia: true },
  {
    label: "Periode akuntansi",
    href: "/laporan/periode",
    icon: "periode",
    tersedia: true,
    aksi: "tutup_periode",
  },
];

export const NAV_UTILITY: readonly NavItem[] = [
  { label: "Notifikasi", href: "/notifikasi", icon: "notifikasi", tersedia: true },
  { label: "Pengaturan", href: "/pengaturan", icon: "pengaturan", tersedia: true },
];

/** Alternate route prefixes that activate a child whose list href differs. */
export const NAV_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "/produksi/pembelian-bahan/daftar": ["/produksi/pembelian-bahan"],
  "/produksi/kartu-jam-kerja": ["/produksi/biaya-hpp"],
};

export function cocokRute(pathname: string, href: string): boolean {
  const bersih =
    pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (href === "/") return bersih === "/";
  return bersih === href || bersih.startsWith(`${href}/`);
}

/** Longest match wins: exact child href, then alias prefix, then cycle prefix. */
export function bobotCocokRute(pathname: string, href: string): number {
  if (cocokRute(pathname, href)) return href.length;
  const alias = NAV_ALIASES[href]?.find((prefiks) => cocokRute(pathname, prefiks));
  return alias ? alias.length : 0;
}
