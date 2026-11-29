"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function RekonsiliasiBankError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Rekonsiliasi gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat rekonsiliasi bank. Coba muat ulang."
    />
  );
}
