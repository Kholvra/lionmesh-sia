import { Suspense } from "react";
import { formatTanggal } from "@/lib/format/date";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { labelStatusPeriode, rentangPeriode, sudahTervalidasi } from "@/modules/penggajian/periode/rules";
import { getPeriodeDipilih } from "@/modules/penggajian/presensi/queries";
import { LABEL_KEHADIRAN, STATUS_ENTRI } from "@/modules/penggajian/presensi/status";
import { returnRekap } from "@/modules/penggajian/rekap/actions";
import { aksesRekap, getRekapKaryawan } from "@/modules/penggajian/rekap/queries";
import type { RekapKaryawan } from "@/modules/penggajian/rekap/queries";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { KartuBaca } from "@/modules/penggajian/shared/bidang-baca";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { ALUR_PENGGAJIAN, langkahPenggajian, Stepper } from "@/modules/penggajian/shared/stepper";
import { formatDurasi, formatJam } from "@/modules/penggajian/shared/waktu";
import { LoadingState } from "@/components/ui";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { BarisTabel, KolomTabel } from "@/modules/penggajian/shared/tabel-data";

const ITEM = "Memvalidasi presensi dan lembur";

const KOLOM_HARI: readonly KolomTabel[] = [
  { id: "tanggal", header: "Tanggal", urut: true },
  { id: "masuk", header: "Masuk" },
  { id: "pulang", header: "Pulang" },
  { id: "lembur", header: "Jam lembur" },
  { id: "spl", header: "Nomor SPL" },
  { id: "kehadiran", header: "Kehadiran" },
  { id: "status", header: "Status" },
];

function TabelPerTanggal({ k }: { k: RekapKaryawan }) {
  // As in the prototype: only dates worth a look, the rest summarised in one line.
  const penting = k.presensi.filter(
    (p) => p.kehadiran !== "HADIR" || !p.jamPulang || k.lembur.some((l) => l.tanggal === p.tanggal),
  );
  const lain = k.presensi.length - penting.length;
  const baris: BarisTabel[] = penting.map((p) => {
    const l = k.lembur.filter((x) => x.tanggal === p.tanggal);
    return {
      key: p.id,
      nilaiUrut: { tanggal: p.tanggal },
      cells: {
        tanggal: formatTanggal(p.tanggal),
        masuk: <span className={ui.numeric}>{p.kehadiran === "HADIR" ? formatJam(p.jamMasuk) : "—"}</span>,
        pulang: <span className={ui.numeric}>{p.kehadiran === "HADIR" ? formatJam(p.jamPulang) : "—"}</span>,
        lembur: l.length ? formatDurasi(l.reduce((t, x) => t + x.menit, 0)) : "—",
        spl: l.length ? l.map((x) => x.nomorSpl).join(", ") : "—",
        kehadiran: LABEL_KEHADIRAN[p.kehadiran],
        status: <StatusBadge status={p.status} statuses={STATUS_ENTRI} />,
      },
    };
  });
  return (
    <>
      <TabelData
        baris={baris}
        caption={`Presensi dan lembur per tanggal ${k.nama}`}
        kolom={KOLOM_HARI}
        pesanKosong="Tidak ada tanggal yang perlu diperiksa."
        variant="compact"
      />
      {lain > 0 ? <p className={ui.cardHint}>{lain} tanggal lain hadir lengkap, tanpa lembur.</p> : null}
    </>
  );
}

async function DetailKonten({ karyawanId, periodeId }: { karyawanId: string; periodeId?: string }) {
  const sesi = await sesiPenggajian();
  const akses = aksesRekap(sesi);
  const judul = <PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Detail rekap" variant="page" />;
  const periode = await getPeriodeDipilih(periodeId);
  const data = periode ? await getRekapKaryawan(sesi, periode, karyawanId) : null;
  if (!periode || !data) return <>{judul}<Keadaan aksi={{ href: "/penggajian/rekap", label: "Kembali ke rekap" }} judul="Rekap karyawan tidak ditemukan" pesan="Karyawan tidak aktif pada periode ini." /></>;
  const { karyawan: k, departemen } = data;
  const validasi = [...periode.riwayat].reverse().find((r) => r.ke === "TERVALIDASI");
  return (
    <>
      <PageHeader
        back={{ href: `/penggajian/rekap?periode=${periode.id}`, label: akses.hr ? "Rekap presensi & lembur" : "Validasi rekap presensi & lembur" }}
        description={`${k.nik ? `${k.nik} · ` : ""}${departemen.nama} · Periode ${rentangPeriode(periode)}`}
        breadcrumb={[{ label: "Siklus Penggajian", accent: true }, akses.hr ? "Merekap presensi dan lembur" : ITEM]}
        variant="page"
        title={`Detail rekap / ${k.nama}`}
      />
      <div className={ui.stack}>
        <Stepper aktif={langkahPenggajian(periode.status)} langkah={ALUR_PENGGAJIAN} />
        <KartuBaca
          bidang={[["Nama", k.nama], ...(k.nik ? [["NIK", k.nik] as [string, string]] : []), ["Departemen", departemen.nama], ["Periode kerja", rentangPeriode(periode)]]}
          judul="Identitas karyawan"
        />
        <KartuBaca
          bidang={[
            ["Kehadiran tercatat", `${k.jumlah.HADIR} hari hadir · ${k.jumlah.IZIN} izin · ${k.jumlah.SAKIT} sakit · ${k.jumlah.ALPHA} alpha · ${k.jumlah.CUTI} cuti`],
            ["Status presensi", sudahTervalidasi(periode.status) ? "Tervalidasi" : periode.status === "REKAP" ? "Menunggu validasi Supervisor Lapangan" : "Belum direkap"],
            ["Lembur", k.lemburMenit ? `${formatDurasi(k.lemburMenit)} · ${k.nomorSpl.join(", ")}` : "Tidak ada lembur"],
            ["Status rekap", `Periode ${labelStatusPeriode(periode.status)}${sudahTervalidasi(periode.status) && validasi ? ` · divalidasi ${validasi.oleh}` : ""}`],
          ]}
          judul="Rincian presensi dan lembur"
        />
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Presensi & lembur per tanggal</h2>
          <p className={ui.cardHint}>Periode {rentangPeriode(periode)} · {k.jumlah.HADIR} hari hadir · {k.lembur.length} pengajuan lembur</p>
          <TabelPerTanggal k={k} />
        </section>
      </div>
    </>
  );
}

export function RekapKaryawanScreen({ karyawanId, periodeId }: { karyawanId: string; periodeId?: string }) {
  return (
    <Suspense fallback={<><PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Detail rekap" variant="page" /><LoadingState judul="Memuat detail rekap" variant="compact" /></>}>
      <DetailKonten karyawanId={karyawanId} periodeId={periodeId} />
    </Suspense>
  );
}

async function KembalikanKonten({ periodeId }: { periodeId?: string }) {
  const periode = await getPeriodeDipilih(periodeId);
  if (!periode || periode.status !== "REKAP") return <Keadaan aksi={{ href: "/penggajian/rekap", label: "Kembali ke rekap" }} judul="Rekap tidak bisa dikembalikan" pesan="Pengembalian hanya untuk periode berstatus Rekap." />;
  return (
    <>
      <Stepper aktif={langkahPenggajian(periode.status)} langkah={ALUR_PENGGAJIAN} />
      <FormAksi
        aksi={returnRekap}
        atas={<KartuBaca bidang={[["Rekap", `${periode.nama} · ${rentangPeriode(periode)}`]]} judul="Pengembalian rekap" />}
        batalHref={`/penggajian/rekap?periode=${periode.id}`}
        isian={[{ name: "alasan", label: "Alasan pengembalian", wajib: true, lebar: true, contoh: "SPL/PRD/XI/019 milik Agus tertulis 1 jam, di rekap 2 jam." }]}
        judul="Alasan"
        kirimLabel="Kembalikan ke HR"
        petunjuk="Setelah dikembalikan, periode kembali Terbuka. HR memperbaiki data, menyimpan rekap ulang, lalu rekap divalidasi lagi."
        tersembunyi={{ periodeId: periode.id }}
      />
    </>
  );
}

export function KembalikanRekapScreen({ periodeId }: { periodeId?: string }) {
  return (
    <>
      <PageHeader back={{ href: `/penggajian/rekap${periodeId ? `?periode=${periodeId}` : ""}`, label: "Validasi rekap presensi & lembur" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} description="Alasan wajib. HR memperbaiki data lalu menyimpan rekap ulang." title="Kembalikan rekap ke HR" variant="page" />
      <div className={ui.stack}>
        <Suspense fallback={<LoadingState judul="Memuat pengembalian rekap" teks="Menyiapkan periode dan alasan pengembalian." variant="compact" />}>
          <KembalikanKonten periodeId={periodeId} />
        </Suspense>
      </div>
    </>
  );
}
