"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PesananError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Pesanan penjualan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat daftar pesanan penjualan. Coba muat ulang halaman ini."
    />
  );
}
