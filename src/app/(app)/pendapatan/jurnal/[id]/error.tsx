"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function DetailJurnalError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Detail jurnal gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat rincian jurnal. Coba muat ulang halaman ini."
    />
  );
}
