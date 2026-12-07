import { PageHeader } from "@/components/ui/page-header";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal, hariIniJakarta } from "@/lib/format/date";
import { formatDesimal } from "@/lib/format/number";

import { KursForm } from "../components/kurs-form";
import { MasterDetailPanel, MiniTable } from "../components/master-detail-panel";
import { MataUangForm } from "../components/mata-uang-form";
import { PATH_MASTER_MATA_UANG } from "../constants";
import { getMataUangPageData } from "../queries";

type MataUangScreenProps = {
  profile: Profile;
  mataUangId?: string;
  mode?: string;
};

export async function MataUangScreen({
  mataUangId,
  mode,
  profile,
}: MataUangScreenProps) {
  const canManage = cekIzin(profile.peran, "kelola_mata_uang");
  const data = await getMataUangPageData(mataUangId);
  const terpilih = data.terpilih;

  const kurs = (
    <section className="mt-[var(--space-6)]" aria-label="Kurs">
      <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
        <PageHeader
          description="Satu kurs per mata uang per tanggal. Hanya mata uang aktif yang bisa dipilih."
          title="Kurs"
          variant="section"
        />

        {canManage ? (
          <KursForm
            hariIni={hariIniJakarta()}
            mataUangAktif={data.mataUangAktif}
            mataUangTerpilih={terpilih?.id}
          />
        ) : null}

        <MiniTable
          caption="Daftar kurs"
          columns={[
            { header: "Tanggal" },
            { header: "Mata uang" },
            { header: "Nilai (IDR)" },
          ]}
          empty="Belum ada kurs."
          error={
            data.kursError ? `Daftar kurs gagal dimuat: ${data.kursError}` : undefined
          }
          rows={data.kurs.map((item) => ({
            id: item.id,
            cells: [
              formatTanggal(item.tanggal),
              item.mata_uang_kode,
              formatDesimal(item.nilai, 6),
            ],
          }))}
        />
      </div>
    </section>
  );

  return (
    <MasterDetailPanel
      aksiKelola="kelola_mata_uang"
      daftar={data.daftar.map((mataUang) => ({
        id: mataUang.id,
        kode: mataUang.kode,
        nama: mataUang.nama,
        aktif: mataUang.aktif,
        simbol: mataUang.simbol ?? "—",
      }))}
      daftarError={data.daftarError}
      deskripsi="Mata uang dan kurs disimpan sebagai master. Dokumen dan jurnal baru tetap dalam IDR."
      deskripsiFormTambah="Kode tiga huruf dan nama wajib diisi."
      entitas="mata uang"
      entitasStatus="mata_uang"
      formTambah={<MataUangForm />}
      formUbah={
        terpilih ? <MataUangForm key={terpilih.id} mataUang={terpilih} /> : null
      }
      id={mataUangId}
      judul="Mata uang dan kurs"
      kolom={[{ id: "simbol", header: "Simbol" }]}
      label="Mata uang"
      mode={mode}
      path={PATH_MASTER_MATA_UANG}
      peran={profile.peran}
      pesanKosong="Belum ada mata uang. Tambahkan mata uang pertama."
      pesanTidakDitemukan="Mata uang yang dipilih tidak tersedia."
      riwayat={data.riwayat}
      riwayatError={data.riwayatError}
      sectionsTambahan={kurs}
      terpilih={
        terpilih
          ? {
              ...terpilih,
              subtitle: `${terpilih.kode}${terpilih.simbol ? ` · ${terpilih.simbol}` : ""}`,
            }
          : null
      }
    />
  );
}
