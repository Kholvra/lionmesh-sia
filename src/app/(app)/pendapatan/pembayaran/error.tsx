"use client";

import { ErrorState } from "@/components/ui";
import { PAGE_CLASS } from "@/modules/pendapatan/pembayaran/ui";

type PembayaranErrorProps = {
  reset: () => void;
};

export default function PembayaranError({ reset }: PembayaranErrorProps) {
  return (
    <main className={PAGE_CLASS}>
      <ErrorState
        judul="Data pembayaran gagal dimuat"
        teks="Terjadi kendala saat mengambil data penerimaan pembayaran pelanggan. Silakan coba lagi."
        onRetry={reset}
      />
    </main>
  );
}
