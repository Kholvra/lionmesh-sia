"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function PurchaseOrderError({ error, reset }: RouteErrorProps) {
  // Temporary diagnostic: the boundary used to hide the cause, which made the
  // failure impossible to fix from a screenshot. Remove after the PO route is
  // stable again.
  const detail =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  return (
    <ErrorState
      judul="Purchase order gagal dimuat"
      reset={reset}
      teks={
        detail
          ? `Terjadi kesalahan saat memuat purchase order. Detail: ${detail}`
          : "Terjadi kesalahan saat memuat purchase order. Coba muat ulang halaman ini."
      }
    />
  );
}
