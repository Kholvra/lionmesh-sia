"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function LaporanPenjualanError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Laporan penjualan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat penjualan dan retur. Coba muat ulang halaman ini."
    />
  );
}
