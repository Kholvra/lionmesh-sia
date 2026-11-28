import Link from "next/link";
import { Suspense } from "react";

import { LoadingState } from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import { formatTanggal, formatTanggalWaktu } from "@/lib/format/date";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { addPemetaan, importPresensi, saveProfil } from "@/modules/penggajian/impor/actions";
import { profil, semuaHasil, semuaPemetaan } from "@/modules/penggajian/impor/queries";
import type { ProfilPemetaan } from "@/modules/penggajian/impor/types";
import { listKaryawanAktifUntukCatat } from "@/modules/penggajian/presensi/queries";
import { listPeriodeTerbaru } from "@/modules/penggajian/periode/queries";
import { labelStatusPeriode, rentangPeriode } from "@/modules/penggajian/periode/rules";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan, TidakBerwenang } from "@/modules/penggajian/shared/states";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { BarisTabel, KolomTabel } from "@/modules/penggajian/shared/tabel-data";

const ITEM = "GJ-008 Mengimpor presensi mesin";
const TOLAK = "Impor presensi dan pemetaan ID mesin dikelola HR.";
const PESAN: Record<string, string> = { profil: "Profil pemetaan tersimpan dan dipakai untuk impor berikutnya.", pemetaan: "Pemetaan ID mesin tersimpan." };

const LABEL_PEMISAH: Record<string, string> = { ";": "titik koma (;)", ",": "koma (,)", "\t": "tab" };

const KOLOM_HASIL: readonly KolomTabel[] = [
  { id: "berkas", header: "Berkas" },
  { id: "tersimpan", header: "Tersimpan" },
  { id: "dilewati", header: "Dilewati", align: "right" },
  { id: "oleh", header: "Oleh" },
];
const KOLOM_PEMETAAN: readonly KolomTabel[] = [
  { id: "idMesin", header: "ID mesin" },
  { id: "karyawan", header: "Karyawan" },
  { id: "oleh", header: "Dipetakan oleh" },
];
const KOLOM_DILEWATI: readonly KolomTabel[] = [
  { id: "baris", header: "Baris", align: "right" },
  { id: "idMesin", header: "ID mesin" },
  { id: "tanggal", header: "Tanggal" },
  { id: "alasan", header: "Alasan" },
];

function deskripsiProfil(p: ProfilPemetaan) {
  return `Pemisah ${LABEL_PEMISAH[p.pemisah]} · ${p.formatTanggal} · kolom ${p.kolomIdMesin}, ${p.kolomTanggal}, ${p.kolomJamMasuk}, ${p.kolomJamPulang}`;
}

async function Konten() {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "baca_impor_presensi")) return <TidakBerwenang pesan={TOLAK} />;
  const [hasil, periode, pemetaan, p] = await Promise.all([semuaHasil(), listPeriodeTerbaru(), semuaPemetaan(), profil()]);
  hasil.reverse();
  const terbuka = periode.filter((x) => x.status === "TERBUKA");
  const lain = periode.filter((x) => x.status !== "TERBUKA");
  const barisHasil: BarisTabel[] = hasil.map((h) => ({
    key: h.id,
    cells: {
      berkas: <Link href={`/penggajian/impor/${h.id}`}>{h.namaBerkas}</Link>,
      tersimpan: h.tersimpan,
      dilewati: h.dilewati.length,
      oleh: `${h.oleh} · ${formatTanggalWaktu(h.pada)}`,
    },
  }));
  return (
    <div className={ui.stack}>
      <FormAksi
        aksi={importPresensi}
        batalHref="/penggajian/impor/pengaturan"
        batalLabel="Kelola profil dan pemetaan"
        isian={[
          {
            name: "periodeId",
            label: "Periode penggajian",
            jenis: "pilihan",
            wajib: true,
            pilihan: [...terbuka, ...lain].map((x) => ({ value: x.id, label: `${rentangPeriode(x)} (${labelStatusPeriode(x.status)})` })),
          },
          { name: "berkas", label: "Berkas CSV", jenis: "file", wajib: true, terima: ".csv,text/csv", bantuan: `Profil pemetaan: ${deskripsiProfil(p)}.` },
        ]}
        judul="Berkas"
        kirimLabel="Impor"
        petunjuk={`* Wajib diisi. Berkas yang sama dengan impor sebelumnya ditolak. Pemetaan ID mesin → NIK: ${pemetaan.length} ID terpetakan; satu ID mesin untuk satu NIK.`}
      />
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Riwayat impor</h2>
        {barisHasil.length === 0 ? (
          <Keadaan
            aksi={{ href: "/penggajian/impor/pengaturan", label: "Kelola profil dan pemetaan" }}
            judul="Belum ada impor"
            pesan="Riwayat terisi setelah berkas pertama diimpor."
          />
        ) : (
          <TabelData baris={barisHasil} caption="Riwayat impor" kolom={KOLOM_HASIL} pesanKosong="Belum ada impor." variant="compact" />
        )}
      </section>
    </div>
  );
}

export function ImporScreen() {
  return (
    <>
      <PageHeader
        back={{ href: "/penggajian/presensi", label: "Presensi & lembur" }}
        description="Unggah berkas CSV ekspor mesin. Baris yang valid masuk sebagai presensi menunggu validasi Supervisor Lapangan."
        breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]}
        variant="page"
        title="Impor presensi dari mesin absensi"
      />
      <Suspense fallback={<LoadingState judul="Memuat impor presensi" teks="Menyiapkan profil dan riwayat impor." variant="compact" />}>
        <Konten />
      </Suspense>
    </>
  );
}

async function Pengaturan({ pesan }: { pesan?: string }) {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "baca_impor_presensi")) return <TidakBerwenang pesan={TOLAK} />;
  const [p, pemetaan] = await Promise.all([profil(), semuaPemetaan()]);
  const pemisah = p.pemisah === "\t" ? "tab" : p.pemisah;
  const aktif = await listKaryawanAktifUntukCatat(sesi);
  const barisPemetaan: BarisTabel[] = pemetaan.map((m) => ({
    key: m.idMesin,
    cells: {
      idMesin: m.idMesin,
      karyawan: `${m.nama}${m.nik ? ` · ${m.nik}` : ""}`,
      oleh: `${m.oleh} · ${formatTanggalWaktu(m.pada)}`,
    },
  }));
  return (
    <div className={ui.stack}>
      {pesan && PESAN[pesan] ? <Notice title={PESAN[pesan]} tone="success" /> : null}
      <FormAksi
        aksi={saveProfil}
        isian={[
          { name: "pemisah", label: "Pemisah kolom", jenis: "pilihan", wajib: true, awal: pemisah, pilihan: [{ value: ";", label: "Titik koma (;)" }, { value: ",", label: "Koma (,)" }, { value: "tab", label: "Tab" }] },
          { name: "formatTanggal", label: "Format tanggal", jenis: "pilihan", wajib: true, awal: p.formatTanggal, pilihan: [{ value: "DD/MM/YYYY", label: "DD/MM/YYYY" }, { value: "YYYY-MM-DD", label: "YYYY-MM-DD" }] },
          { name: "kolomIdMesin", label: "Kolom ID mesin", wajib: true, awal: p.kolomIdMesin },
          { name: "kolomTanggal", label: "Kolom tanggal", wajib: true, awal: p.kolomTanggal },
          { name: "kolomJamMasuk", label: "Kolom jam masuk", wajib: true, awal: p.kolomJamMasuk },
          { name: "kolomJamPulang", label: "Kolom jam pulang", wajib: true, awal: p.kolomJamPulang },
        ]}
        judul="Profil pemetaan kolom"
        kirimLabel="Simpan profil"
        petunjuk={`Diubah ${p.diubahOleh}, ${formatTanggalWaktu(p.diubahPada)}. Profil dipakai untuk impor berikutnya tanpa mengubah kode.`}
      />
      <FormAksi
        aksi={addPemetaan}
        isian={[
          { name: "idMesin", label: "ID mesin", wajib: true, contoh: "M-003" },
          { name: "karyawanId", label: "Karyawan aktif", jenis: "pilihan", wajib: true, pilihan: aktif.map((k) => ({ value: k.id, label: `${k.nama}${k.nik ? ` · ${k.nik}` : ""}` })) },
        ]}
        judul="Tambah pemetaan ID mesin"
        kirimLabel="Simpan pemetaan"
        petunjuk="Satu ID mesin untuk satu NIK. Karyawan nonaktif tidak bisa dipilih."
      />
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Pemetaan ID mesin → NIK</h2>
        <TabelData
          baris={barisPemetaan}
          caption="Pemetaan ID mesin"
          kolom={KOLOM_PEMETAAN}
          pesanKosong="Belum ada ID mesin yang dipetakan. Mulai dari form tambah pemetaan."
          variant="compact"
        />
      </section>
    </div>
  );
}

export function PengaturanImporScreen({ pesan }: { pesan?: string }) {
  return (
    <>
      <PageHeader back={{ href: "/penggajian/impor", label: "Impor presensi dari mesin absensi" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Profil dan pemetaan impor" variant="page" />
      <Suspense fallback={<LoadingState judul="Memuat pengaturan impor" teks="Menyiapkan profil kolom dan pemetaan ID mesin." variant="compact" />}>
        <Pengaturan pesan={pesan} />
      </Suspense>
    </>
  );
}

const JENIS: Record<string, string> = { TIDAK_TERPETAKAN: "Tidak terpetakan", BENTROK: "Bentrok", DI_LUAR_PERIODE: "Di luar periode", NONAKTIF: "Karyawan nonaktif" };

async function Hasil({ id }: { id: string }) {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "baca_impor_presensi")) return <TidakBerwenang pesan={TOLAK} />;
  const h = (await semuaHasil()).find((x) => x.id === id);
  if (!h) return <Keadaan aksi={{ href: "/penggajian/impor", label: "Kembali ke impor" }} judul="Hasil impor tidak ditemukan" pesan="Tautannya mungkin salah." />;
  const hitung = (j: string) => h.dilewati.filter((d) => d.jenis === j).length;
  const barisDilewati: BarisTabel[] = h.dilewati.map((d) => ({
    key: String(d.baris),
    cells: {
      baris: d.baris,
      idMesin: d.idMesin,
      tanggal: formatTanggal(d.tanggal),
      alasan: `${JENIS[d.jenis]}: ${d.alasan}`,
    },
  }));
  return (
    <div className={ui.stack}>
      <Notice title={`${h.tersimpan} presensi tersimpan`} tone="success">
        <p>Masuk sebagai presensi Menunggu validasi Supervisor Lapangan, bertanda sumber impor. {h.namaBerkas} · {h.oleh}, {formatTanggalWaktu(h.pada)} · tidak terpetakan {hitung("TIDAK_TERPETAKAN")} · bentrok {hitung("BENTROK")}.</p>
      </Notice>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Baris dilewati ({h.dilewati.length})</h2>
        <p className={ui.cardHint}>Baris ini tidak disimpan. Presensi yang sudah ada tidak diubah.</p>
        <TabelData
          baris={barisDilewati}
          caption="Baris dilewati"
          kolom={KOLOM_DILEWATI}
          pesanKosong="Tidak ada baris yang dilewati."
          variant="compact"
        />
      </section>
    </div>
  );
}

export function HasilImporScreen({ id }: { id: string }) {
  return (
    <>
      <PageHeader back={{ href: "/penggajian/impor", label: "Impor presensi dari mesin absensi" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Hasil impor" variant="page" />
      <Suspense fallback={<LoadingState judul="Memuat hasil impor" teks="Menyiapkan rincian baris yang tersimpan dan dilewati." variant="compact" />}>
        <Hasil id={id} />
      </Suspense>
    </>
  );
}
