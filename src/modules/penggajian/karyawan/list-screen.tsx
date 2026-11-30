import { Suspense } from "react";

import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { LoadingState } from "@/components/ui/states";
import { KaryawanTable } from "@/modules/penggajian/karyawan/components/karyawan-table";
import { listKaryawan } from "@/modules/penggajian/karyawan/queries";
import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";

const JUDUL = "Data karyawan";
const DESKRIPSI = "Kelola identitas, informasi penggajian, dan status hubungan kerja.";

async function DaftarKaryawan() {
  const akses = await aksesSesi();

  const rows = await listKaryawan(akses);
  return (
    <>
      <PageHeader description={DESKRIPSI} title={JUDUL} variant="page" />
      <section aria-label="Direktori karyawan">
        <KaryawanTable bolehMenambah={akses.bolehMengubah} rows={rows} tampilIdentitas={akses.identitas} tampilRekening={akses.rekening} />
      </section>
    </>
  );
}

export function KaryawanListScreen() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader description={DESKRIPSI} title={JUDUL} variant="page" />
          <LoadingState judul="Memuat data karyawan" variant="compact" />
        </>
      }
    >
      <DaftarKaryawan />
    </Suspense>
  );
}
