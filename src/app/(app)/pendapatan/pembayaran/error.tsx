"use client";

import { ErrorState } from "@/components/ui";
import styles from "@/modules/pendapatan/pembayaran/pembayaran.module.css";

type PembayaranErrorProps = {
  reset: () => void;
};

export default function PembayaranError({ reset }: PembayaranErrorProps) {
  return (
    <main className={styles.page}>
      <ErrorState
        judul="Data pembayaran gagal dimuat"
        reset={reset}
        retryLabel="Coba lagi"
        teks="Terjadi kendala saat mengambil data penerimaan pembayaran pelanggan. Silakan coba lagi."
        variant="compact"
      />
    </main>
  );
}
