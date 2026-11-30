"use client";

import { ErrorState } from "@/components/ui";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      judul="Halaman gagal dimuat"
      reset={reset}
      retryLabel="Coba lagi"
      teks={
        error.digest
          ? `Terjadi kesalahan saat memuat halaman ini. Kode kesalahan: ${error.digest}`
          : "Terjadi kesalahan saat memuat halaman ini. Coba muat ulang; bila tetap gagal, hubungi administrator sistem."
      }
      variant="compact"
    />
  );
}
