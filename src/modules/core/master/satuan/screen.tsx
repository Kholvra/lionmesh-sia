import { PageHeader } from "@/components/ui/page-header";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatDesimal } from "@/lib/format/number";

import { KonversiSatuanForm } from "../components/konversi-satuan-form";
import { MasterDetailPanel, MiniTable } from "../components/master-detail-panel";
import { SatuanForm } from "../components/satuan-form";
import { PATH_MASTER_SATUAN } from "../constants";
import { getSatuanPageData } from "../queries";

type SatuanScreenProps = {
  profile: Profile;
  satuanId?: string;
  mode?: string;
};

export async function SatuanScreen({ mode, profile, satuanId }: SatuanScreenProps) {
  const canManage = cekIzin(profile.peran, "kelola_satuan");
  const data = await getSatuanPageData(satuanId);
  const terpilih = data.terpilih;

  const konversi = (
    <section className="mt-[var(--space-6)]" aria-label="Konversi satuan">
      <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
        <PageHeader
          description="Faktor menyatakan berapa satuan tujuan dalam satu satuan asal."
          title="Konversi satuan"
          variant="section"
        />

        {canManage ? <KonversiSatuanForm satuanAktif={data.satuanAktif} /> : null}

        <MiniTable
          caption="Daftar konversi satuan"
          columns={[
            { header: "Dari" },
            { header: "Ke" },
            { header: "Faktor", align: "right" },
          ]}
          empty="Belum ada konversi satuan."
          error={
            data.konversiError
              ? `Daftar konversi gagal dimuat: ${data.konversiError}`
              : undefined
          }
          rows={data.konversi.map((item) => ({
            id: item.id,
            cells: [
              item.satuan_dari_kode,
              item.satuan_ke_kode,
              formatDesimal(item.faktor, 6),
            ],
          }))}
        />
      </div>
    </section>
  );

  return (
    <MasterDetailPanel
      aksiKelola="kelola_satuan"
      daftar={data.daftar.map((satuan) => ({
        id: satuan.id,
        kode: satuan.kode,
        nama: satuan.nama,
        aktif: satuan.aktif,
      }))}
      daftarError={data.daftarError}
      deskripsi="Satuan dasar dan konversi antar satuan. Konversi hanya dicatat antara dua satuan aktif."
      deskripsiFormTambah="Kode dan nama wajib diisi."
      entitas="satuan"
      entitasStatus="satuan"
      formTambah={<SatuanForm />}
      formUbah={terpilih ? <SatuanForm key={terpilih.id} satuan={terpilih} /> : null}
      id={satuanId}
      judul="Satuan"
      kolom={[]}
      label="Satuan"
      mode={mode}
      path={PATH_MASTER_SATUAN}
      peran={profile.peran}
      pesanKosong="Belum ada satuan. Tambahkan satuan pertama."
      pesanTidakDitemukan="Satuan yang dipilih tidak tersedia."
      riwayat={data.riwayat}
      riwayatError={data.riwayatError}
      sectionsTambahan={konversi}
      terpilih={terpilih}
    />
  );
}
