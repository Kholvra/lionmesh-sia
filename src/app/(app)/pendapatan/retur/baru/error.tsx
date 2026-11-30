"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function ReturBaruError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Formulir retur gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat menyiapkan pengajuan retur penjualan. Coba muat ulang halaman ini."
    />
  );
}
