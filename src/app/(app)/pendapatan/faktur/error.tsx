"use client";

import { ErrorState } from "@/components/ui";
import styles from "@/modules/pendapatan/faktur/faktur.module.css";

type FakturErrorProps = {
  reset: () => void;
};

export default function FakturError({ reset }: FakturErrorProps) {
  return (
    <main className={styles.page}>
      <ErrorState
        judul="Data faktur gagal dimuat"
        reset={reset}
        retryLabel="Coba lagi"
        teks="Terjadi kendala saat mengambil data faktur penjualan. Silakan coba lagi."
        variant="compact"
      />
    </main>
  );
}
