import { EmptyState } from "@/components/ui/states";

export type KaryawanStateProps = {
  judul?: string;
  teks?: string;
};

export function KaryawanNotFound({ judul, teks }: KaryawanStateProps = {}) {
  return (
    <EmptyState
      judul={judul ?? "Karyawan tidak ditemukan"}
      teks={teks ?? "Data mungkin sudah dipindahkan atau tautannya salah."}
      variant="compact"
    />
  );
}
