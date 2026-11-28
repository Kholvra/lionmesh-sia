import Link from "next/link";

import styles from "./status-pages.module.css";

export default function NotFound() {
  return (
    <main className={styles.page} id="konten">
      <section aria-labelledby="err-title" className={styles.inner}>
        <p className={styles.code}>404</p>
        <h1 className={styles.title} id="err-title">
          Halaman tidak ditemukan
        </h1>
        <p className={styles.text}>
          Alamat ini tidak ditemukan. Periksa URL atau kembali ke dashboard.
        </p>
        <Link className={styles.link} href="/">
          Kembali ke dashboard
        </Link>
      </section>
    </main>
  );
}
