"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function JurnalError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Jurnal penjualan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat daftar jurnal. Coba muat ulang halaman ini."
    />
  );
}
