import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { requireSesi } from "@/lib/auth/server";
import { cekIzin } from "@/lib/auth/permissions";
import {
  PATH_MASTER_GUDANG,
  PATH_MASTER_MATA_UANG,
  PATH_MASTER_PRODUK,
  PATH_MASTER_SATUAN,
} from "@/modules/core/master/constants";

import styles from "./page.module.css";

export const instant = false;

export const metadata: Metadata = {
  title: "Pengaturan — Lionmesh SIA",
};

const MASTER = [
  {
    href: PATH_MASTER_PRODUK,
    judul: "Produk",
    meta: "Kode, nama, tipe, satuan dasar, dan kategori. Dikelola Produksi.",
    aksi: "kelola_data_produk",
  },
  {
    href: PATH_MASTER_SATUAN,
    judul: "Satuan dan konversi",
    meta: "Satuan dasar lintas siklus dan faktor konversinya. Dikelola Produksi.",
    aksi: "kelola_satuan",
  },
  {
    href: PATH_MASTER_GUDANG,
    judul: "Gudang",
    meta: "Gudang bahan dan barang jadi. Dikelola Gudang.",
    aksi: "kelola_gudang",
  },
  {
    href: PATH_MASTER_MATA_UANG,
    judul: "Mata uang dan kurs",
    meta: "Master mata uang dan kurs; transaksi tetap IDR. Dikelola Accounting.",
    aksi: "kelola_mata_uang",
  },
] as const;

export default async function PengaturanPage() {
  const { user, profile } = await requireSesi();

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={["Pengaturan"]}
        description="Informasi akun dan peran yang digunakan untuk mengakses SIA."
        title="Pengaturan"
      />

      <section aria-label="Informasi akun" className={styles.card}>
        <PageHeader title="Informasi akun" variant="section" />
        <dl className={styles.details}>
          <div>
            <dt className={styles.detailLabel}>Email akun</dt>
            <dd>{user.email ?? "Email tidak tersedia"}</dd>
          </div>
          <div>
            <dt className={styles.detailLabel}>Peran</dt>
            <dd>{profile.peran ?? "Belum memiliki peran"}</dd>
          </div>
          <div>
            <dt className={styles.detailLabel}>Status akun</dt>
            <dd>Aktif</dd>
          </div>
        </dl>
      </section>

      <section aria-label="Master data" className={styles.card}>
        <PageHeader title="Master data" variant="section" />
        <ul className={styles.masterGrid}>
          {MASTER.map((item) => (
            <li key={item.href}>
              <Link className={styles.masterLink} href={item.href}>
                <span className={styles.masterLinkTitle}>{item.judul}</span>
                <span className={styles.masterLinkMeta}>{item.meta}</span>
                <span className={styles.masterLinkMeta}>
                  {cekIzin(profile.peran, item.aksi)
                    ? "Anda dapat mengubah master ini"
                    : "Hanya baca"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
