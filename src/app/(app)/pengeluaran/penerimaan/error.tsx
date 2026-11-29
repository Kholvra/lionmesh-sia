"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PenerimaanError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Penerimaan barang gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat penerimaan barang. Coba muat ulang halaman ini."
    />
  );
}
