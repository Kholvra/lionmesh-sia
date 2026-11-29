import Link from "next/link";

import styles from "./status-pages.module.css";

const PAGE_CLASS = "grid min-h-screen place-items-center bg-[var(--bg-app)] px-[var(--layout-page-gap)] py-[var(--space-8)] text-center";
const INNER_CLASS = "w-full max-w-[calc(var(--space-16)*10)]";
const CODE_CLASS = "m-0 font-bold leading-[var(--status-code-line)] text-[color:var(--brand-700)]";
const TITLE_CLASS = "mt-[var(--space-1)] font-bold leading-[var(--line-height-title)]";
const TEXT_CLASS = "mx-auto mt-[var(--space-3)] max-w-[calc(var(--space-16)*8)] text-[color:var(--text-secondary)] leading-[var(--line-height-body)]";
const LINK_CLASS = "mt-[var(--space-6)] inline-flex items-center justify-center font-semibold text-[color:var(--text-link)] no-underline hover:underline focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]";

// This boundary is serialized into every route, so it must stay static:
// reading the session here would make static routes dynamic (ISSUE-002-F01).
export default function Forbidden() {
  return (
    <main className={PAGE_CLASS} id="konten">
      <section
        aria-labelledby="err-title"
        className={`${styles.inner} ${INNER_CLASS}`}
        role="alert"
      >
        <p className={`${styles.code} ${CODE_CLASS}`}>403</p>
        <h1 className={`${styles.title} ${TITLE_CLASS}`} id="err-title">
          Akses ditolak
        </h1>
        <p className={`${styles.text} ${TEXT_CLASS}`}>
          Peran Anda tidak memiliki izin untuk halaman ini.
        </p>
        <Link className={`${styles.link} ${LINK_CLASS}`} href="/">
          Kembali ke dashboard
        </Link>
      </section>
    </main>
  );
}
