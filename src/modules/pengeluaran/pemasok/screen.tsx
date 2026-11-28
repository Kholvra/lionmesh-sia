import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { TableActionLink } from "@/components/ui/table-action-link";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PemasokDetail } from "./components/pemasok-detail";
import { PemasokForm } from "./components/pemasok-form";
import { PemasokTable } from "./components/pemasok-table";
import { PATH_PEMASOK } from "./constants";
import styles from "./pemasok.module.css";
import { getPemasokPageData } from "./queries";

type PemasokScreenProps = {
  profile: Profile;
  pemasokId?: string;
  mode?: string;
};

export async function PemasokScreen({
  mode,
  pemasokId,
  profile,
}: PemasokScreenProps) {
  // PG-001: Purchasing manages the master, Accounting reads PIC contact data.
  // Both come from the shared permission matrix rather than local role lists.
  const canManage = cekIzin(profile.peran, "buat_ubah_pemasok");
  const canReadPic =
    canManage || cekIzin(profile.peran, "verifikasi_pembayaran_pemasok");

  if (!canReadPic) {
    return (
      <section aria-label="Master pemasok" className={styles.page}>
        <NoPermissionState requiredRole="Purchasing atau Accounting" />
      </section>
    );
  }

  const data = await getPemasokPageData(pemasokId);

  const terpilih = data.terpilih;
  const tampilkanFormUbah = canManage && mode === "edit" && terpilih !== null;

  return (
    <section aria-label="Master pemasok" className={styles.page}>
      <PageHeader
        description="Kelola master pemasok, termin pembayaran, dan toleransi pencocokan tiga dokumen. Perubahan master hanya berlaku untuk dokumen baru."
        title="Pemasok"
      />

      <div className={styles.layout}>
        <section className={styles.listPanel} aria-labelledby="daftar-pemasok">
          <div className={styles.panelCard}>
            <PanelHeader
              action={
                canManage ? (
                  <TableActionLink href={PATH_PEMASOK}>
                    Tambah pemasok
                  </TableActionLink>
                ) : null
              }
              id="daftar-pemasok"
              meta={`${data.daftar.length} pemasok · Aktor: ${profile.peran ?? "—"}`}
              title="Daftar pemasok"
            />

            <PemasokTable
              errorMessage={data.daftarError ?? undefined}
              rows={data.daftar}
              selectedId={pemasokId}
            />
          </div>
        </section>

        <section className={styles.panel} aria-label="Detail pemasok">
          <div className={styles.panelCard}>
            {terpilih && tampilkanFormUbah ? (
              <>
                <PanelHeader meta={terpilih.nama} title="Ubah pemasok" />
                <PemasokForm key={terpilih.id} pemasok={terpilih} />
              </>
            ) : terpilih ? (
              <PemasokDetail
                canManage={canManage}
                canReadPic={canReadPic}
                pemasok={terpilih}
                riwayat={data.riwayat}
                riwayatError={data.riwayatError}
              />
            ) : data.terpilihError ? (
              <ErrorState
                judul="Detail pemasok gagal dimuat"
                teks={data.terpilihError}
                variant="compact"
              />
            ) : pemasokId ? (
              <EmptyState
                judul="Pemasok tidak ditemukan"
                teks="Pemasok yang dipilih tidak tersedia atau sudah tidak dapat diakses oleh peran Anda."
                variant="compact"
              />
            ) : canManage ? (
              <>
                <PanelHeader
                  meta="Termin wajib diisi; toleransi default 0."
                  title="Tambah pemasok"
                />
                <PemasokForm />
              </>
            ) : (
              <EmptyState
                judul="Belum ada pemasok dipilih"
                teks="Pilih pemasok dari daftar untuk melihat detail. Peran Anda tidak dapat mengubah master pemasok."
                variant="compact"
              />
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
