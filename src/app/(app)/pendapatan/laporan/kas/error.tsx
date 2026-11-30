"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function LaporanKasError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Laporan penerimaan kas gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat mutasi kas dan bank. Coba muat ulang halaman ini."
    />
  );
}
