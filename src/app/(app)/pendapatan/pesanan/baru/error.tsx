"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PesananBaruError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Formulir pesanan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat menyiapkan formulir pesanan penjualan. Coba muat ulang halaman ini."
    />
  );
}
