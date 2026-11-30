"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PesananDetailError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Detail pesanan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat dokumen pesanan penjualan. Coba muat ulang halaman ini."
    />
  );
}
