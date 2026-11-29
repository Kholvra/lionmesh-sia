"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function InvoicePemasokError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Invoice pemasok gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat invoice pemasok. Coba muat ulang."
    />
  );
}
