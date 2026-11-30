"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PiutangError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Daftar piutang gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat daftar piutang dan umur faktur. Coba muat ulang halaman ini."
    />
  );
}
