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

  const data = await getPemasokPageData(pemasokId);

  const terpilih = data.terpilih;
  const tampilkanFormUbah = canManage && mode === "edit" && terpilih !== null;

  return (
    <section aria-label="Master pemasok" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Kelola master pemasok, termin pembayaran, dan toleransi pencocokan tiga dokumen. Perubahan master hanya berlaku untuk dokumen baru."
        title="Pemasok"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <section className="min-w-0 col-span-6" aria-labelledby="daftar-pemasok">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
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

        <section className="min-w-0 col-span-6" aria-label="Detail pemasok">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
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
