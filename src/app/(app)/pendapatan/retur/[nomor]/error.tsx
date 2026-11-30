"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function ReturDetailError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Detail retur gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat dokumen retur penjualan. Coba muat ulang halaman ini."
    />
  );
}
