import { cekIzin } from "@/lib/auth";
import Link from "next/link";
import { Suspense } from "react";

import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { StatusBadge } from "@/components/ui";
import { LoadingState } from "@/components/ui/states";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import type { SesiPenggajian } from "@/modules/penggajian/akun/akun";
import { formatRupiah } from "@/lib/format/money";
import { formatWaktu } from "@/modules/penggajian/karyawan/format";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { KolomTabel } from "@/modules/penggajian/shared/tabel-data";
import { rentangPeriode, sudahTervalidasi } from "@/modules/penggajian/periode/rules";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { calculatePayroll } from "@/modules/penggajian/payroll/actions";
import { aksesPayroll } from "@/modules/penggajian/payroll/akses";
import { DaftarPemeriksaan, RingkasanDireksi } from "@/modules/penggajian/payroll/components/pemeriksaan";
import { PanelPersetujuan } from "@/modules/penggajian/payroll/components/panel-persetujuan";
import { getDraft } from "@/modules/penggajian/payroll/queries";
import type { DraftView } from "@/modules/penggajian/payroll/queries";
import { labelDraft, STATUS_DRAFT } from "@/modules/penggajian/payroll/status";
import type { BarisGaji, KodeKomponen } from "@/modules/penggajian/payroll/types";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, listPeriode } from "@/modules/penggajian/presensi/queries";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { KartuAngka } from "@/modules/penggajian/shared/kartu-angka";
import { RiwayatStatusKartu } from "@/modules/penggajian/shared/riwayat-kartu";
import { Keadaan, TidakBerwenang } from "@/modules/penggajian/shared/states";
import { ALUR_REKAP, Stepper } from "@/modules/penggajian/shared/stepper";

const ITEM = "GJ-004 Menghitung draft payroll";

const PESAN: Record<string, string> = {
  dihitung: "Draft payroll terhitung. Setiap angka bisa ditelusuri ke versi tarifnya.",
  diperiksa: "Draft ditandai sudah diperiksa Accounting dan menunggu persetujuan Direksi.",
  disetujui: "Payroll disetujui dan dikunci.",
  dikembalikan: "Draft dikembalikan ke HR dengan alasan dan berstatus Revisi.",
};

const KOLOM: readonly [KodeKomponen, string][] = [
  ["GAJI_POKOK", "Pokok"],
  ["TUNJANGAN_TETAP", "Tunj. tetap"],
  ["TUNJANGAN_KEHADIRAN", "Tunj. hadir"],
  ["LEMBUR", "Lembur"],
  ["POTONGAN_KETIDAKHADIRAN", "Pot. absen"],
  ["BPJS_JHT", "JHT"],
  ["BPJS_JP", "JP"],
  ["BPJS_KESEHATAN", "BPJS Kes"],
  ["PPH21", "PPh 21"],
];

/** Whole-rupiah values become cents for the canonical formatter. */
const rupiah = (n: number) => formatRupiah(BigInt(Math.round(n)) * BigInt(100));
const nilai = (b: BarisGaji, kode: KodeKomponen) => b.komponen.find((k) => k.kode === kode)?.nilai ?? 0;

function TabelKomponen({ draft, periodeId }: { draft: DraftView; periodeId: string }) {
  const baris = draft.baris ?? [];
  const total = (f: (b: BarisGaji) => number) => baris.reduce((t, b) => t + f(b), 0);
  const kolom: readonly KolomTabel[] = [
    { id: "karyawan", header: "Karyawan", urut: true },
    ...KOLOM.map(([kode, label]) => ({ id: kode, header: label, align: "right" as const })),
    { id: "neto", header: "Neto", align: "right" as const },
  ];
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Komponen gaji per karyawan</h2>
      <p className={ui.cardHint}>Dasar lembur dan BPJS = gaji pokok + tunjangan tetap. PPh 21 dari tabel TER bulanan. Semua nilai dari tabel tarif berversi.</p>
      <div className={ui.tabelLebar}>
        <TabelData
          baris={baris.map((b) => ({
            key: b.karyawanId,
            nilaiUrut: { karyawan: b.nama },
            cells: {
              karyawan: <Link href={`/penggajian/payroll/${periodeId}/${b.karyawanId}`}>{b.nama}</Link>,
              ...Object.fromEntries(KOLOM.map(([kode]) => [kode, <span className={`${ui.right} ${ui.numeric}`} key={kode}>{rupiah(nilai(b, kode))}</span>])),
              neto: <span className={`${ui.right} ${ui.numeric}`}>{rupiah(b.neto)}</span>,
            },
          }))}
          caption="Komponen gaji per karyawan"
          kolom={kolom}
          pesanKosong="Belum ada komponen gaji."
        />
      </div>
      <p className={ui.cardHint}>Total: {KOLOM.map(([kode, label]) => `${label} ${rupiah(total((b) => nilai(b, kode)))}`).join(" · ")} · Neto {rupiah(total((b) => b.neto))}.</p>
    </section>
  );
}

function TabelNeto({ draft }: { draft: DraftView }) {
  const kolom: readonly KolomTabel[] = [
    { id: "karyawan", header: "Karyawan", urut: true },
    { id: "nik", header: "NIK" },
    { id: "neto", header: "Neto", align: "right" },
  ];
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Gaji bersih per karyawan</h2>
      <TabelData
        baris={(draft.neto ?? []).map((n) => ({
          key: n.karyawanId,
          nilaiUrut: { karyawan: n.nama },
          cells: {
            karyawan: n.nama,
            nik: <span className={ui.numeric}>{n.nik}</span>,
            neto: <span className={`${ui.right} ${ui.numeric}`}>{rupiah(n.neto)}</span>,
          },
        }))}
        caption="Gaji bersih per karyawan"
        kolom={kolom}
        pesanKosong="Belum ada gaji bersih."
      />
    </section>
  );
}

function DasarPerhitungan({ draft }: { draft: DraftView }) {
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Dasar dan batas perhitungan</h2>
      <p>Penambah mencakup gaji pokok, tunjangan, dan lembur tervalidasi; karyawan yang masuk atau keluar di tengah periode diprorata hari kerja.</p>
      <p>Versi tarif yang dipakai: {Object.entries(draft.versiTarif).map(([t, v]) => `${t} ${v}`).join(" · ")}. <Link href="/penggajian/payroll/tarif">Lihat tabel tarif dan sumbernya</Link>.</p>
      <p className={ui.cardHint}>Dihitung {draft.dihitungOleh} · {formatWaktu(draft.dihitungPada)} · selisih pembulatan periode {rupiah(draft.ringkasan.totalSelisih)}.</p>
    </section>
  );
}

function TombolHitung({ periode, draft }: { periode: PeriodeGaji; draft: DraftView | null }) {
  const terbuka = !draft || draft.status === "DRAFT_TERHITUNG" || draft.status === "REVISI";
  if (!terbuka) return null;
  return (
    <FormAksi
      aksi={calculatePayroll}
      isian={[]}
      kirimLabel={draft ? "Hitung ulang draft" : "Hitung draft payroll"}
      tersembunyi={{ periodeId: periode.id }}
    />
  );
}

function judulPeran(sesi: SesiPenggajian): { judul: string; deskripsi: string; item?: string } {
  if (cekIzin(sesi.peran, "periksa_payroll")) return { item: "GJ-005 Memeriksa payroll", judul: "Pemeriksaan payroll", deskripsi: "Periksa komponen, total, dan alokasi sebelum meneruskan ke Direksi." };
  if (cekIzin(sesi.peran, "setujui_payroll")) return { item: "GJ-005 Menyetujui payroll", judul: "Persetujuan pembayaran payroll", deskripsi: "Payroll sudah diverifikasi Accounting. Keputusan ini mengotorisasi pembayaran, bukan bukti transfer." };
  if (cekIzin(sesi.peran, "bayar_gaji")) return { judul: "Draft payroll", deskripsi: "Gaji bersih per karyawan untuk transfer." };
  return { judul: "Draf perhitungan gaji", deskripsi: "Dihitung dari gaji pokok, presensi dan lembur tervalidasi, serta tabel tarif berversi." };
}

async function Konten({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  const sesi = await sesiPenggajian();
  const akses = aksesPayroll(sesi);
  const { judul, deskripsi, item = ITEM } = judulPeran(sesi);
  const header = <PageHeader actions={akses.rincian ? <Link className={ui.button} href="/penggajian/payroll/tarif">Tabel tarif</Link> : undefined} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, item]} description={deskripsi} title={judul} variant="page" />;
  if (!akses.ringkasan) return <>{header}<TidakBerwenang pesan="Draft payroll dibuka HR, Accounting, Finance (gaji bersih), dan Direksi (ringkasan)." /></>;
  const periode = await getPeriodeDipilih(periodeId);
  if (!periode) return <>{header}<Keadaan aksi={{ href: "/penggajian/periode", label: "Lihat periode penggajian", utama: true }} judul="Belum ada periode penggajian" pesan="Periode dibuat HR lebih dulu." /></>;
  const draft = await getDraft(sesi, periode.id);
  const r = draft?.ringkasan;
  return (
    <>
      {header}
      <div className={ui.stack}>
        <div className={ui.cardHeader}>
          <PilihPeriode action="/penggajian/payroll" dipilih={periode.id} periode={await listPeriode()} />
          <StatusBadge status={draft?.status ?? "BELUM"} statuses={STATUS_DRAFT} />
        </div>
        {akses.hitung ? <Stepper aktif={sudahTervalidasi(periode.status) ? 3 : periode.status === "REKAP" ? 1 : 0} langkah={ALUR_REKAP} /> : null}
        {pesan && PESAN[pesan] ? <ActionStateNotice judulSukses={PESAN[pesan]} state={{ status: "success" }} /> : null}
        {!sudahTervalidasi(periode.status) ? <Notice title={`Periode ${periode.nama} belum Tervalidasi. Payroll hanya dihitung setelah validasi Supervisor.`} tone="warning" /> : null}
        {draft?.pengembalian ? (
          <Notice title={`Draft dikembalikan ${draft.pengembalian.oleh} · ${formatWaktu(draft.pengembalian.pada)}`} tone="danger"><p>Alasan: {draft.pengembalian.alasan}</p></Notice>
        ) : null}
        {r ? (
          cekIzin(sesi.peran, "setujui_payroll")
            ? <KartuAngka isi={[["Karyawan", String(r.jumlahKaryawan)], ["Neto payroll", formatRupiah(BigInt(r.totalNeto) * BigInt(100))], ["Periode", rentangPeriode(periode)]]} />
            : <KartuAngka isi={[["Bruto", formatRupiah(BigInt(r.totalBruto) * BigInt(100))], ["Potongan", formatRupiah(BigInt(r.totalPotongan) * BigInt(100))], ["Neto dibayarkan", formatRupiah(BigInt(r.totalNeto) * BigInt(100))]]} />
        ) : (
          <Keadaan aksi={sudahTervalidasi(periode.status) ? undefined : { href: "/penggajian/rekap", label: "Lihat rekap presensi & lembur" }} judul="Belum ada draft payroll" pesan={sudahTervalidasi(periode.status) ? "HR menghitung draft dari presensi tervalidasi dan tabel tarif berversi." : "Draft dihitung setelah periode Tervalidasi."} />
        )}
        {draft && draft.ditandai.length > 0 && akses.rincian ? (
          <Notice title="Karyawan berikut tidak diberi angka" tone="warning">
            {draft.ditandai.map((d) => <p key={d.karyawanId}>{d.nama} (NIK {d.nik}): {d.alasan}</p>)}
          </Notice>
        ) : null}
        {draft && cekIzin(sesi.peran, "periksa_payroll") ? <DaftarPemeriksaan draft={draft} periode={periode} profileId={sesi.profileId} /> : null}
        {draft && cekIzin(sesi.peran, "setujui_payroll") ? <RingkasanDireksi draft={draft} periode={periode} /> : null}
        {draft && cekIzin(sesi.peran, "setujui_payroll") && draft.status === "DIPERIKSA" ? <Notice title="Menunggu persetujuan Direksi. Finance belum boleh membayar." tone="warning" /> : null}
        {draft && akses.rincian ? <TabelKomponen draft={draft} periodeId={periode.id} /> : null}
        {draft && !akses.rincian && draft.neto ? <TabelNeto draft={draft} /> : null}
        {draft && akses.rincian ? <DasarPerhitungan draft={draft} /> : null}
        {draft ? <PanelPersetujuan draft={draft} peran={sesi.peran} /> : null}
        {akses.hitung ? (
          <div className={ui.cardHeader}>
            <Notice title="Prorata dan koreksi manual" tone="info">
              <p>Koreksi komponen hanya dengan alasan, lewat rincian per karyawan. Hitung ulang menimpa draft dan menghasilkan angka yang sama untuk data yang sama.</p>
            </Notice>
            <TombolHitung draft={draft} periode={periode} />
          </div>
        ) : null}
        {draft ? (
          <RiwayatStatusKartu
            label={labelDraft}
            // Correction notes name an employee, so readers without the detail view do not see them.
            riwayat={akses.rincian ? draft.riwayat : draft.riwayat.filter((x) => !x.alasan?.startsWith("Koreksi"))}
          />
        ) : null}
      </div>
    </>
  );
}

export function PayrollScreen({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat draft payroll" teks="Draft, tarif, dan riwayat status sedang disiapkan." variant="compact" />}>
      <Konten periodeId={periodeId} pesan={pesan} />
    </Suspense>
  );
}
