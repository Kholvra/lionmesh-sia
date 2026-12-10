import { Suspense } from "react";

import { LoadingState } from "@/components/ui/states";
import { formatTanggal } from "@/lib/format/date";
import { fixPresensi } from "@/modules/penggajian/presensi/actions";
import { getPresensiForFix, getPresensiKaryawanIdentity } from "@/modules/penggajian/presensi/queries";
import { canFixPresensi, PRESENSI_FIX_UNAVAILABLE } from "@/modules/penggajian/presensi/rules";
import { LABEL_KEHADIRAN } from "@/modules/penggajian/presensi/status";
import { KEHADIRAN } from "@/modules/penggajian/presensi/types";
import { KartuBaca } from "@/modules/penggajian/shared/bidang-baca";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { Keadaan } from "@/modules/penggajian/shared/states";

const LIST = "/penggajian/presensi";
const PILIHAN_KEHADIRAN = KEHADIRAN.map((kehadiran) => ({ value: kehadiran, label: LABEL_KEHADIRAN[kehadiran] }));

function Judul({ kembali = LIST }: { kembali?: string }) {
  return (
    <PageHeader
      back={{ href: kembali, label: "Daftar presensi" }}
      breadcrumb={[{ label: "Siklus Penggajian", accent: true }, "Mencatat presensi dan lembur"]}
      title="Perbaiki presensi"
      variant="page"
    />
  );
}

async function Konten({ id }: { id: string }) {
  const presensi = await getPresensiForFix(id);
  const kembali = presensi?.periode ? `${LIST}?periode=${presensi.periode.id}` : LIST;
  const karyawan = presensi ? await getPresensiKaryawanIdentity(presensi.karyawanId) : null;
  if (!presensi || !karyawan) {
    return (
      <>
        <Judul kembali={kembali} />
        <Keadaan judul="Presensi tidak ditemukan" pesan="Periksa tautan atau pilih presensi dari daftar." />
      </>
    );
  }
  if (!canFixPresensi(presensi.status, presensi.periode?.status)) {
    return (
      <>
        <Judul kembali={kembali} />
        <Keadaan judul="Presensi tidak bisa diperbaiki" pesan={PRESENSI_FIX_UNAVAILABLE} />
      </>
    );
  }

  return (
    <>
      <Judul kembali={kembali} />
      <FormAksi
        aksi={fixPresensi.bind(null, presensi.id)}
        atas={
          <KartuBaca
            bidang={[
              ["Karyawan", karyawan.nik ? `${karyawan.nama} · ${karyawan.nik}` : karyawan.nama],
              ["Tanggal", formatTanggal(presensi.tanggal)],
              ["Status", LABEL_KEHADIRAN[presensi.kehadiran]],
              ["Jam masuk", presensi.jamMasuk ?? "—"],
              ["Jam pulang", presensi.jamPulang ?? "—"],
            ]}
            judul="Sebelum perbaikan"
          />
        }
        batalHref={kembali}
        isian={[
          { name: "kehadiran", label: "Status", jenis: "pilihan", pilihan: PILIHAN_KEHADIRAN, wajib: true, awal: presensi.kehadiran },
          { name: "jamMasuk", label: "Jam masuk", jenis: "time", awal: presensi.jamMasuk ?? undefined },
          { name: "jamPulang", label: "Jam pulang", jenis: "time", awal: presensi.jamPulang ?? undefined },
          { name: "alasan", label: "Alasan perbaikan", wajib: true, lebar: true },
        ]}
        judul="Catatan perbaikan"
        petunjuk="Isi kedua jam untuk status Hadir. Untuk status lain, jam masuk dan pulang dikosongkan saat disimpan."
        kirimLabel="Simpan perbaikan"
      />
    </>
  );
}

export function PerbaikiPresensiScreen({ id }: { id: string }) {
  return (
    <Suspense fallback={<><Judul /><LoadingState judul="Memuat data presensi" variant="compact" /></>}>
      <Konten id={id} />
    </Suspense>
  );
}
