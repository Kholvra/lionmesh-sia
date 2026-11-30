"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function LaporanPiutangError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Laporan piutang gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat piutang dan aging. Coba muat ulang halaman ini."
    />
  );
}
