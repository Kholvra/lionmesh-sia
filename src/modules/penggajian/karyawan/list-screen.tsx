import { Suspense } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/states";
import { TableActionLink } from "@/components/ui/table-action-link";
import { KaryawanAccessDenied } from "@/modules/penggajian/karyawan/components/state-helpers";
import { KaryawanTable, KaryawanTableLoading } from "@/modules/penggajian/karyawan/components/karyawan-table";
import { PATH_KARYAWAN_TAMBAH } from "@/modules/penggajian/karyawan/constants";
import { listKaryawan } from "@/modules/penggajian/karyawan/queries";
import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";
import { ui } from "@/modules/penggajian/ui/kelas";

const JUDUL = "Data karyawan";
const DESKRIPSI = "Kelola identitas, informasi penggajian, dan status hubungan kerja.";

async function DaftarKaryawan() {
  const akses = await aksesSesi();
  if (!akses.bolehMembaca) {
    return (
      <>
        <PageHeader title={JUDUL} />
        <KaryawanAccessDenied
          judul="Anda tidak punya akses ke data karyawan"
          teks="Data karyawan hanya bisa dibuka oleh HR, Accounting, dan Finance. Hubungi HR bila Anda membutuhkannya."
        />
      </>
    );
  }

  const rows = await listKaryawan(akses);
  return (
    <>
      <PageHeader
        actions={
          akses.bolehMengubah ? (
            <TableActionLink href={PATH_KARYAWAN_TAMBAH}>
              Tambah karyawan
            </TableActionLink>
          ) : null
        }
        description={DESKRIPSI}
        title={JUDUL}
      />
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Direktori karyawan</h2>
        {rows.length === 0 ? (
          <EmptyState
            actionHref={PATH_KARYAWAN_TAMBAH}
            actionLabel={akses.bolehMengubah ? "Tambah karyawan" : undefined}
            judul="Belum ada data karyawan"
            teks="Tambahkan karyawan pertama agar presensi dan penggajian bisa dicatat."
            variant="compact"
          />
        ) : (
          <KaryawanTable rows={rows} tampilIdentitas={akses.identitas} tampilRekening={akses.rekening} />
        )}
      </section>
    </>
  );
}

export function KaryawanListScreen() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader description={DESKRIPSI} title={JUDUL} />
          <section aria-busy="true" className={ui.card}>
            <h2 className={ui.cardTitle}>Direktori karyawan</h2>
            <KaryawanTableLoading />
          </section>
        </>
      }
    >
      <DaftarKaryawan />
    </Suspense>
  );
}
