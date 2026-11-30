"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PelangganError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Data pelanggan gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat master pelanggan. Coba muat ulang halaman ini."
    />
  );
}
