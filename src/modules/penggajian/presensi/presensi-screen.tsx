import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import Link from "next/link";
import { Suspense } from "react";

import { Notice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { formatTanggal } from "@/lib/format/date";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { rentangPeriode } from "@/modules/penggajian/periode/rules";
import { STATUS_PERIODE } from "@/modules/penggajian/periode/status";
import { clockIn, clockOut } from "@/modules/penggajian/presensi/actions";
import { aksesPresensi } from "@/modules/penggajian/presensi/akses";
import { AbsenTombol } from "@/modules/penggajian/presensi/components/absen-tombol";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, getPresensiHariIni, listPeriode, listPresensi } from "@/modules/penggajian/presensi/queries";
import type { PresensiView } from "@/modules/penggajian/presensi/queries";
import { canFixPresensi } from "@/modules/penggajian/presensi/rules";
import { LABEL_KEHADIRAN, LABEL_SUMBER, STATUS_ENTRI } from "@/modules/penggajian/presensi/status";
import type { Presensi } from "@/modules/penggajian/presensi/types";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { TableActionLink } from "@/modules/penggajian/shared/table-action-link";
import { ui } from "@/modules/penggajian/ui/kelas";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { LoadingState } from "@/components/ui/states";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import { formatJam, jamSekarangJakarta } from "@/modules/penggajian/shared/waktu";
import type { BarisTabel, KolomTabel } from "@/modules/penggajian/shared/tabel-data";

const KOLOM_RIWAYAT: readonly KolomTabel[] = [
  { id: "tanggal", header: "Tanggal", urut: true },
  { id: "masuk", header: "Masuk" },
  { id: "pulang", header: "Pulang" },
  { id: "status", header: "Status" },
];

const KOLOM: readonly KolomTabel[] = [
  { id: "tanggal", header: "Tanggal", urut: true },
  { id: "karyawan", header: "Karyawan", urut: true },
  { id: "kehadiran", header: "Kehadiran" },
  { id: "jam", header: "Masuk – pulang" },
  { id: "sumber", header: "Dicatat oleh" },
  { id: "status", header: "Status" },
  { id: "aksi", header: "Aksi" },
];

function jam(row: Presensi) {
  if (row.kehadiran !== "HADIR") return "—";
  return `${row.jamMasuk ?? "—"} – ${row.jamPulang ?? "belum absen pulang"}`;
}

function baris(rows: PresensiView[], periodeStatus: Parameters<typeof canFixPresensi>[1]): BarisTabel[] {
  return rows.map((row) => ({
    key: row.id,
    nilaiUrut: { tanggal: row.tanggal, karyawan: row.orang.nama },
    cells: {
      tanggal: formatTanggal(row.tanggal),
      karyawan: `${row.orang.nama} · ${row.orang.departemen}`,
      kehadiran: LABEL_KEHADIRAN[row.kehadiran],
      jam: <span className={ui.numeric}>{jam(row)}</span>,
      sumber: `${LABEL_SUMBER[row.sumber]} · ${row.dicatatOleh}`,
      status: <StatusBadge status={row.status} statuses={STATUS_ENTRI} />,
      aksi: canFixPresensi(row.status, periodeStatus)
        ? <TableActionLink href={`/penggajian/presensi/${row.id}/perbaiki`}>Perbaiki</TableActionLink>
        : "—",
    },
  }));
}

const LABEL_STATUS_SINGKAT: Record<string, string> = {
  MENUNGGU_VALIDASI_SUPERVISOR: "Menunggu validasi",
  TERVALIDASI: "Tervalidasi",
};

function RiwayatSaya({ rows }: { rows: Presensi[] }) {
  const baris: BarisTabel[] = rows.map((row) => ({
    key: row.id,
    nilaiUrut: { tanggal: row.tanggal },
    cells: {
      tanggal: formatTanggal(row.tanggal),
      masuk: <span className={ui.numeric}>{row.kehadiran === "HADIR" ? formatJam(row.jamMasuk) : LABEL_KEHADIRAN[row.kehadiran]}</span>,
      pulang: <span className={ui.numeric}>{row.kehadiran === "HADIR" ? formatJam(row.jamPulang) : "—"}</span>,
      status: (
        <StatusBadge
          status={row.status}
          statuses={STATUS_ENTRI.map((s) => ({ ...s, label: LABEL_STATUS_SINGKAT[s.value] ?? s.label }))}
        />
      ),
    },
  }));
  return (
    <TableCardRoot>
      <TableCardHeader title="Riwayat presensi" />
      <TabelData
        baris={baris}
        caption="Riwayat presensi saya"
        kolom={KOLOM_RIWAYAT}
        pesanKosong="Belum ada presensi tercatat."
        variant="compact"
      />
    </TableCardRoot>
  );
}

function keadaanHariIni(presensi: Presensi | undefined, sekarang: string) {
  if (!presensi) return { angka: `${formatJam(sekarang)} WIB`, status: "Belum absen masuk" };
  if (!presensi.jamPulang) return { angka: `Masuk ${formatJam(presensi.jamMasuk)} WIB`, status: "Sudah absen masuk" };
  return { angka: `${formatJam(presensi.jamMasuk)} sampai ${formatJam(presensi.jamPulang)}`, status: "Presensi hari ini lengkap" };
}

async function PresensiMandiri({ pesan }: { pesan?: string }) {
  const sesi = await sesiPenggajian();
  const data = await getPresensiHariIni(sesi);
  if (!data) {
    return <Keadaan aksi={{ href: "/penggajian/presensi", label: "Kembali ke presensi" }} judul="Akun belum terhubung ke data karyawan" pesan="Hubungi HR agar akun Anda dihubungkan ke NIK Anda." peringatan />;
  }
  const { presensi, periode } = data;
  const terbuka = periode?.status === "TERBUKA";
  const keadaan = keadaanHariIni(presensi, jamSekarangJakarta());
  const lengkap = Boolean(presensi?.jamPulang);
  return (
    <div className={ui.stack}>
      {pesan === "dibatalkan" ? <Notice title="Pengajuan lembur dibatalkan." tone="success" /> : null}
      {presensi && !lengkap ? <Notice title={`Absen masuk tercatat untuk ${formatTanggal(data.tanggal)}.`} tone="success" /> : null}
      {lengkap ? (
        <Notice title={`Absen pulang tercatat ${formatJam(presensi?.jamPulang ?? null)}. Jika hari ini Anda lembur, ajukan lembur dengan nomor SPL dari atasan.`} tone="warning" />
      ) : null}
      {!terbuka ? <Notice title="Periode ini sudah ditutup. Presensi dan pengajuan lembur baru ditolak; untuk koreksi, hubungi HR." tone="warning" /> : null}
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Presensi hari ini</h2>
        <div className={ui.duaKolom}>
          <div className={ui.stack}>
            <span className={ui.cardHint}>{formatTanggal(data.tanggal)} · WIB</span>
            <p className={ui.angkaBesar}>{keadaan.angka}</p>
            <p className={ui.teksTebal}>{keadaan.status}</p>
            {terbuka && !presensi ? <div><AbsenTombol aksi={clockIn} label="Absen masuk" /></div> : null}
            {terbuka && presensi && !lengkap ? <div><AbsenTombol aksi={clockOut} label="Absen pulang" /></div> : null}
          </div>
          <div className={ui.stack}>
            <p className={ui.teksTebal}>{data.orang.nama} / {data.orang.nik}</p>
            <span>{data.orang.departemen} · {data.orang.jabatan}</span>
            <span className={ui.cardHint}>{periode ? `Periode ${periode.nama} · ${rentangPeriode(periode)}` : "Di luar periode penggajian"}</span>
          </div>
        </div>
      </section>
      <RiwayatSaya rows={data.riwayat} />
      <div className={ui.formActions}>
        {terbuka ? <Link className={buttonVariants({ variant: lengkap ? "default" : "outline" })} href="/penggajian/lembur/ajukan">Ajukan lembur</Link> : null}
        <Link className={buttonVariants({ variant: "outline" })} href="/penggajian/lembur">Lihat pengajuan saya</Link>
      </div>
    </div>
  );
}

async function DaftarPresensi({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  const sesi = await sesiPenggajian();
  const akses = aksesPresensi(sesi);
  if (akses.mandiri) return <PresensiMandiri pesan={pesan} />;
  const periode = await getPeriodeDipilih(periodeId);
  if (!periode) return <><Keadaan aksi={{ href: "/penggajian/periode", label: "Lihat periode penggajian" }} judul="Belum ada periode penggajian" pesan="Periode dibuat HR sebelum presensi bisa dicatat." /></>;
  const rows = await listPresensi(sesi, periode);
  return (
    <div className={ui.stack}>
      {pesan === "dicatat" ? <Notice title="Presensi tersimpan dan menunggu validasi Supervisor Lapangan." tone="success" /> : null}
      {pesan === "dikoreksi" ? <Notice title="Koreksi tersimpan. Periode kembali Terbuka; simpan rekap ulang setelah semua perbaikan selesai." tone="success" /> : null}
      {pesan === "diperbaiki" ? <Notice title="Perbaikan presensi tersimpan. Simpan rekap ulang agar Supervisor Lapangan memvalidasinya." tone="success" /> : null}
      <div className="grid gap-[var(--space-4)]">
        <div className={ui.cardHeader}>
          <PilihPeriode action="/penggajian/presensi" dipilih={periode.id} periode={await listPeriode()} />
          {akses.bolehCatatAtasNama ? (
            <Link className={buttonVariants({ variant: "default" })} href="/penggajian/presensi/catat">Catat presensi</Link>
          ) : null}
        </div>
        <TableCardRoot>
          <TableCardHeader title={`${periode.nama} · ${rentangPeriode(periode)}`} contentTrailing={<StatusBadge status={periode.status} statuses={STATUS_PERIODE} />} />
          {rows.length === 0 ? (
            <div className="grid justify-items-start gap-[var(--space-4)] p-[var(--space-5)]" role="status">
              <h3 className={ui.cardTitle}>Belum ada presensi pada periode ini</h3>
              <p className={ui.cardHint}>Presensi muncul setelah karyawan absen, HR mencatat atas nama karyawan, atau data mesin diimpor.</p>
            </div>
          ) : (
            <TabelData baris={baris(rows, sesi.peran === "HR" ? periode.status : undefined)} caption={`Presensi ${periode.nama}`} kolom={KOLOM} pesanKosong="Tidak ada presensi." />
          )}
        </TableCardRoot>
      </div>
    </div>
  );
}

export function PresensiScreen({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  return (
    <>
      <PageHeader
        description="Presensi harian terpisah dari pengajuan lembur. Identitas diambil dari akun."
        variant="page"
        title="Presensi & lembur"
      />
      <Suspense fallback={<LoadingState judul="Memuat presensi" variant="compact" />}>
        <DaftarPresensi periodeId={periodeId} pesan={pesan} />
      </Suspense>
    </>
  );
}
