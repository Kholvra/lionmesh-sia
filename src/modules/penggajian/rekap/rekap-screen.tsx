import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import Link from "next/link";
import { Suspense } from "react";
import type { ReactNode } from "react";

import { Notice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge, type StatusOption } from "@/modules/penggajian/shared/status-badge";
import { TableActionLink } from "@/modules/penggajian/shared/table-action-link";
import { formatTanggalWaktu } from "@/lib/format/date";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { sudahTervalidasi } from "@/modules/penggajian/periode/rules";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, listPeriode } from "@/modules/penggajian/presensi/queries";
import { saveRekap, validateRekap } from "@/modules/penggajian/rekap/actions";
import { aksesRekap, getRekap } from "@/modules/penggajian/rekap/queries";
import type { RekapDepartemen } from "@/modules/penggajian/rekap/queries";
import { RekapKaryawanTable, type DepartemenRekap } from "@/modules/penggajian/rekap/rekap-karyawan-table";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { formatDurasi } from "@/modules/penggajian/shared/waktu";
import { LoadingState } from "@/components/ui/states";
import { ALUR_PENGGAJIAN, langkahPenggajian, Stepper } from "@/modules/penggajian/shared/stepper";
import { TabelData, type KolomTabel } from "@/modules/penggajian/shared/tabel-data";

const KELENGKAPAN: readonly StatusOption[] = [
  { value: "lengkap", label: "Lengkap", tone: "success" },
  { value: "belum", label: "Belum lengkap", tone: "danger" },
];

const VALIDASI: readonly StatusOption[] = [
  { value: "belum", label: "Belum direkap", tone: "neutral" },
  { value: "dikembalikan", label: "Dikembalikan", tone: "danger" },
  { value: "menunggu", label: "Menunggu validasi", tone: "warning" },
  { value: "tervalidasi", label: "Tervalidasi", tone: "success" },
];

const PESAN: Record<string, string> = {
  disimpan: "Rekap tersimpan. Periode berstatus Rekap dan menunggu validasi Supervisor Lapangan.",
  divalidasi: "Rekap periode tervalidasi. HR bisa menghitung draft payroll.",
  dikembalikan: "Rekap dikembalikan ke HR. Periode kembali Terbuka.",
  dibuka: "Periode dibuka ulang ke Rekap dan perlu divalidasi ulang.",
};

const JUDUL_HR = "Rekap presensi & lembur";
const JUDUL_SUPERVISOR = "Validasi rekap presensi & lembur";

/** One validation status for the whole period (D-79). */
function statusValidasi(periode: PeriodeGaji) {
  if (sudahTervalidasi(periode.status)) return "tervalidasi";
  if (periode.status === "REKAP") return "menunggu";
  return periode.pengembalian ? "dikembalikan" : "belum";
}

function kolomRekap(hr: boolean): KolomTabel[] {
  return [
    { id: "nama", header: "Karyawan", urut: true },
    { id: "departemen", header: "Departemen" },
    { id: "presensi", header: "Presensi" },
    { id: "lembur", header: "Lembur / SPL" },
    ...(hr ? [{ id: "kelengkapan", header: "Kelengkapan" }] : []),
    { id: "status", header: "Validasi" },
    { id: "aksi", header: "Aksi" },
  ];
}

function kelompokRekap(departemen: readonly RekapDepartemen[], periode: PeriodeGaji): DepartemenRekap[] {
  const status = <StatusBadge status={statusValidasi(periode)} statuses={VALIDASI} />;
  return departemen.map((dep) => ({
    id: dep.id,
    label: dep.nama,
    baris: dep.karyawan.map((k) => ({
      key: k.id,
      nama: k.nama,
      nilaiUrut: { nama: k.nama },
      cells: {
        nama: k.nama,
        departemen: dep.nama,
        presensi: `${k.jumlah.HADIR} hari hadir`,
        lembur: k.lemburMenit > 0 ? `${formatDurasi(k.lemburMenit)} · ${k.nomorSpl.join(", ")}` : "Tidak ada lembur",
        kelengkapan: <StatusBadge status={k.tanpaEntri || k.belumLengkap.length > 0 ? "belum" : "lengkap"} statuses={KELENGKAPAN} />,
        status,
        aksi: <TableActionLink href={`/penggajian/rekap/${k.id}?periode=${periode.id}`}>Lihat detail</TableActionLink>,
      },
    })),
  }));
}

function Tabel({ kepala, baris, caption }: { kepala: readonly string[]; baris: readonly (readonly ReactNode[])[]; caption: string }) {
  return (
    <TabelData
      baris={baris.map((sel, i) => ({
        key: String(i),
        cells: Object.fromEntries(sel.map((s, j) => [String(j), s])),
      }))}
      caption={caption}
      kolom={kepala.map((header, i) => ({ id: String(i), header }))}
      pesanKosong="Belum ada data."
    />
  );
}

/** Where the period stands for both roles: waiting, validated by whom, or returned. */
function StatusPeriode({ periode, supervisor }: { periode: PeriodeGaji; supervisor: boolean }) {
  const validasi = [...periode.riwayat].reverse().find((r) => r.ke === "TERVALIDASI");
  if (sudahTervalidasi(periode.status)) {
    return <Notice title={validasi ? `Rekap divalidasi ${validasi.oleh} · ${formatTanggalWaktu(validasi.pada)}` : "Rekap periode tervalidasi"} tone="success" />;
  }
  if (periode.status === "REKAP") {
    return supervisor ? (
      <Notice title="Periksa presensi dan nomor SPL setiap lembur" tone="warning">
        <p>Validasi berlaku untuk seluruh karyawan periode ini sekaligus. Bila ada yang tidak sesuai, kembalikan rekap ke HR dengan alasan; periode kembali Terbuka.</p>
      </Notice>
    ) : <Notice title="Rekap tersimpan. Menunggu validasi Supervisor Lapangan." tone="warning" />;
  }
  if (periode.pengembalian) {
    return (
      <Notice title={`${periode.pengembalian.oleh} mengembalikan rekap · ${formatTanggalWaktu(periode.pengembalian.pada)}`} tone="warning">
        <p>Alasan: {periode.pengembalian.alasan}</p>
        {supervisor ? null : (
          <>
            <p>Perbaiki data yang disebut di alasan, lalu simpan rekap ulang agar Supervisor Lapangan memvalidasinya lagi.</p>
            <div className={ui.actions}>
              <TableActionLink href={`/penggajian/presensi?periode=${periode.id}`}>Perbaiki presensi</TableActionLink>
              <TableActionLink href={`/penggajian/lembur?periode=${periode.id}`}>Perbaiki lembur</TableActionLink>
            </div>
          </>
        )}
      </Notice>
    );
  }
  return supervisor ? (
    <Notice title="Tidak ada yang perlu Anda validasi sekarang" tone="info"><p>Validasi tersedia setelah HR menyimpan rekap periode.</p></Notice>
  ) : null;
}

function KaryawanTanpaEntri({ departemen }: { departemen: readonly RekapDepartemen[] }) {
  const kosong = departemen.flatMap((d) => d.karyawan).filter((k) => k.tanpaEntri || k.belumLengkap.length > 0);
  if (kosong.length === 0) return null;
  return (
    <TableCardRoot>
      <TableCardHeader title="Karyawan tanpa entri" />
      <Tabel
        baris={kosong.map((k) => [
          `${k.nama}${k.nik ? ` · ${k.nik}` : ""}`,
          k.tanpaEntri ? "Belum ada entri pada periode ini" : `Hadir tanpa jam pulang: ${k.belumLengkap.join(", ")}`,
          <TableActionLink href="/penggajian/presensi/catat" key="catat">Catat presensi</TableActionLink>,
        ])}
        caption="Karyawan tanpa entri"
        kepala={["Karyawan", "Tanggal kosong", "Aksi"]}
      />
    </TableCardRoot>
  );
}

function AksiPeriode({ hr, periode }: { hr: boolean; periode: PeriodeGaji }) {
  return (
    <div className={ui.actions}>
      {hr && periode.status === "TERBUKA" ? (
        <FormAksi aksi={saveRekap} isian={[]} kirimLabel={periode.pengembalian ? "Simpan rekap ulang" : "Simpan rekap & tutup periode"} tersembunyi={{ periodeId: periode.id }} />
      ) : null}
      {!hr && periode.status === "REKAP" ? (
        <>
          <FormAksi
            aksi={validateRekap}
            isian={[]}
            kirimLabel="Validasi rekap"
            konfirmasi={{ judul: `Validasi rekap ${periode.nama}?`, pesan: "Presensi dan lembur seluruh karyawan periode ini menjadi tervalidasi dan HR bisa menghitung payroll.", ya: "Ya, validasi", destructive: false }}
            tersembunyi={{ periodeId: periode.id }}
          />
          <Link className={buttonVariants({ variant: "destructive-outline" })} href={`/penggajian/rekap/kembalikan?periode=${periode.id}`}>Kembalikan ke HR</Link>
        </>
      ) : null}
      <Link className={buttonVariants({ variant: "outline" })} href={`/penggajian/rekap/riwayat?periode=${periode.id}`}>Lihat riwayat rekap</Link>
      {hr && periode.status === "TERVALIDASI" ? <Link className={buttonVariants({ variant: "outline" })} href={`/penggajian/periode/buka-ulang?periode=${periode.id}`}>Buka ulang periode</Link> : null}
    </div>
  );
}

async function KontenRekap({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  const sesi = await sesiPenggajian();
  const akses = aksesRekap(sesi);
  const periode = await getPeriodeDipilih(periodeId);
  const header = akses.hr ? (
    <PageHeader description="HR memeriksa kelengkapan lalu menyimpan rekap. Periode ditutup (Rekap) dan menunggu validasi Supervisor Lapangan." title={JUDUL_HR} variant="page" />
  ) : (
    <PageHeader description="Periksa presensi dan lembur karyawan, lalu validasi rekap periode atau kembalikan ke HR." title={JUDUL_SUPERVISOR} variant="page" />
  );
  if (!periode) return <>{header}<Keadaan aksi={{ href: "/penggajian/periode", label: "Lihat periode penggajian" }} judul="Belum ada periode penggajian" pesan="Periode dibuat HR sebelum rekap bisa disusun." /></>;
  const departemen = await getRekap(sesi, periode);
  return (
    <>
      {header}
      <div className={ui.stack}>
        <div className={ui.cardHeader}>
          <PilihPeriode action="/penggajian/rekap" dipilih={periode.id} periode={await listPeriode()} />
          <AksiPeriode hr={akses.hr} periode={periode} />
        </div>
        <Stepper aktif={langkahPenggajian(periode.status)} langkah={ALUR_PENGGAJIAN} />
        {pesan && PESAN[pesan] ? <Notice title={PESAN[pesan]} tone="success" /> : null}
        <StatusPeriode periode={periode} supervisor={!akses.hr} />
        {akses.hr && periode.status === "TERBUKA" ? <KaryawanTanpaEntri departemen={departemen} /> : null}
        {departemen.length === 0 ? (
          <Keadaan aksi={{ href: "/penggajian/presensi", label: "Lihat presensi" }} judul="Belum ada karyawan pada periode ini" pesan="Rekap berisi karyawan aktif selama periode penggajian." />
        ) : (
          <RekapKaryawanTable departemen={kelompokRekap(departemen, periode)} kolom={kolomRekap(akses.hr)} key={periode.id} />
        )}
      </div>
    </>
  );
}

export function RekapScreen({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  return (
    <Suspense fallback={<><PageHeader title={JUDUL_HR} variant="page" /><LoadingState judul="Memuat rekap" variant="compact" /></>}>
      <KontenRekap periodeId={periodeId} pesan={pesan} />
    </Suspense>
  );
}
