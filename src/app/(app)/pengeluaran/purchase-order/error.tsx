"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PurchaseOrderError({ reset }: RouteErrorProps) {
  return (
    <ErrorState
      judul="Purchase order gagal dimuat"
      reset={reset}
      teks="Terjadi kesalahan saat memuat purchase order. Coba muat ulang halaman ini."
    />
  );
}
