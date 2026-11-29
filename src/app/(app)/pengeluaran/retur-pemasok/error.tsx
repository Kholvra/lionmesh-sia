"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function ReturPemasokError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Retur pemasok gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat retur pemasok. Coba muat ulang halaman ini."
    />
  );
}
