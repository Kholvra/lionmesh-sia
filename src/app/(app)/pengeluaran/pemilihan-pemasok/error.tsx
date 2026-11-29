"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PemilihanPemasokError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Pemilihan pemasok gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat pemilihan pemasok. Coba muat ulang."
    />
  );
}
