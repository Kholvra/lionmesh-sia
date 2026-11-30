"use client";

import { ErrorState } from "@/components/ui";
import { PAGE_CLASS } from "@/modules/pendapatan/pengiriman/ui";

type PengirimanErrorProps = {
  reset: () => void;
};

export default function PengirimanError({ reset }: PengirimanErrorProps) {
  return (
    <main className={PAGE_CLASS}>
      <ErrorState
        judul="Data pengiriman gagal dimuat"
        teks="Terjadi kendala saat mengambil data pengiriman. Silakan coba lagi."
        onRetry={reset}
      />
    </main>
  );
}
