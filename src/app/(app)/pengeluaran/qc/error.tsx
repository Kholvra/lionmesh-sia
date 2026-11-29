"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function QcError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="QC bahan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat QC bahan. Coba muat ulang halaman ini."
    />
  );
}
