import Link from "next/link";

import styles from "./status-pages.module.css";

// This boundary is serialized into every route, so it must stay static:
// reading the session here would make static routes dynamic (ISSUE-002-F01).
export default function Forbidden() {
  return (
    <main className={styles.page} id="konten">
      <section
        aria-labelledby="err-title"
        className={styles.inner}
        role="alert"
      >
        <p className={styles.code}>403</p>
        <h1 className={styles.title} id="err-title">
          Akses ditolak
        </h1>
        <p className={styles.text}>
          Peran Anda tidak memiliki izin untuk halaman ini.
        </p>
        <Link className={styles.link} href="/">
          Kembali ke dashboard
        </Link>
      </section>
    </main>
  );
}
