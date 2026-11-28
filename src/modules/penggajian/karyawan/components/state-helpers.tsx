import { EmptyState, ErrorState } from "@/components/ui/states";

export type KaryawanStateProps = {
  judul?: string;
  teks?: string;
};

/**
 * The failing gate for karyawan mutations is `kelola_data_karyawan` (HR only),
 * not `baca_data_karyawan` (HR, Accounting and Finance). The copy below names
 * the role that is actually required.
 */
export function KaryawanAccessDenied({
  judul,
  teks,
}: KaryawanStateProps = {}) {
  return (
    <ErrorState
      judul={judul ?? "Anda tidak punya akses untuk mengubah data karyawan"}
      teks={
        teks ??
        "Hanya HR yang bisa mengubah data karyawan. Hubungi HR bila Anda membutuhkan perubahan."
      }
      variant="compact"
    />
  );
}

export function KaryawanNotFound({ judul, teks }: KaryawanStateProps = {}) {
  return (
    <EmptyState
      judul={judul ?? "Karyawan tidak ditemukan"}
      teks={teks ?? "Data mungkin sudah dipindahkan atau tautannya salah."}
      variant="compact"
    />
  );
}
