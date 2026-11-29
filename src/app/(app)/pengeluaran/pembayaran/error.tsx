"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PembayaranPemasokError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Pembayaran gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat pembayaran pemasok. Coba muat ulang."
    />
  );
}
