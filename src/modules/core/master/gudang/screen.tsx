import type { Profile } from "@/lib/auth/types";

import { GudangForm } from "../components/gudang-form";
import { MasterDetailPanel } from "../components/master-detail-panel";
import { PATH_MASTER_GUDANG } from "../constants";
import { getGudangPageData } from "../queries";

type GudangScreenProps = {
  profile: Profile;
  gudangId?: string;
  mode?: string;
};

export async function GudangScreen({ gudangId, mode, profile }: GudangScreenProps) {
  const data = await getGudangPageData(gudangId);
  const terpilih = data.terpilih;

  return (
    <MasterDetailPanel
      aksiKelola="kelola_gudang"
      daftar={data.daftar.map((gudang) => ({
        id: gudang.id,
        kode: gudang.kode,
        nama: gudang.nama,
        aktif: gudang.aktif,
      }))}
      daftarError={data.daftarError}
      deskripsi="Daftar gudang yang dipakai lintas siklus. Gudang nonaktif tidak bisa dipilih untuk dokumen baru, tetapi dokumen lama tetap terbaca."
      deskripsiFormTambah="Kode dan nama wajib diisi."
      entitas="gudang"
      entitasStatus="gudang"
      formTambah={<GudangForm />}
      formUbah={terpilih ? <GudangForm gudang={terpilih} key={terpilih.id} /> : null}
      id={gudangId}
      judul="Gudang"
      kolom={[]}
      label="Gudang"
      mode={mode}
      path={PATH_MASTER_GUDANG}
      peran={profile.peran}
      pesanKosong="Belum ada gudang. Tambahkan gudang pertama."
      pesanTidakDitemukan="Gudang yang dipilih tidak tersedia."
      riwayat={data.riwayat}
      riwayatError={data.riwayatError}
      terpilih={terpilih}
    />
  );
}
