"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function ReturError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Data retur gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat daftar retur penjualan. Coba muat ulang halaman ini."
    />
  );
}
