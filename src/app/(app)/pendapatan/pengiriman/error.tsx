"use client";

import { ErrorState } from "@/components/ui";
import styles from "@/modules/pendapatan/pengiriman/pengiriman.module.css";

type PengirimanErrorProps = {
  reset: () => void;
};

export default function PengirimanError({ reset }: PengirimanErrorProps) {
  return (
    <main className={styles.page}>
      <ErrorState
        judul="Data pengiriman gagal dimuat"
        reset={reset}
        retryLabel="Coba lagi"
        teks="Terjadi kendala saat mengambil data pengiriman. Silakan coba lagi."
        variant="compact"
      />
    </main>
  );
}
