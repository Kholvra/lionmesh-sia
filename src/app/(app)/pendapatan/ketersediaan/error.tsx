"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function KetersediaanError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Ketersediaan barang gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat antrean alokasi stok. Coba muat ulang halaman ini."
    />
  );
}
