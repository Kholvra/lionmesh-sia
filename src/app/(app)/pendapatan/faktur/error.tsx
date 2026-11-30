"use client";

import { ErrorState } from "@/components/ui";
import { PAGE_CLASS } from "@/modules/pendapatan/faktur/ui";

type FakturErrorProps = {
  reset: () => void;
};

export default function FakturError({ reset }: FakturErrorProps) {
  return (
    <main className={PAGE_CLASS}>
      <ErrorState
        judul="Data faktur gagal dimuat"
        teks="Terjadi kendala saat mengambil data faktur penjualan. Silakan coba lagi."
        onRetry={reset}
      />
    </main>
  );
}
