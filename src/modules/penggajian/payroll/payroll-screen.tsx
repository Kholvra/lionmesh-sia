import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { cekIzin } from "@/lib/auth";
import Link from "next/link";
import { Suspense } from "react";

import { ActionStateNotice, Notice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/states";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import type { SesiPenggajian } from "@/modules/penggajian/akun/akun";
import { formatRupiah } from "@/lib/format/money";
import { formatWaktu } from "@/modules/penggajian/karyawan/format";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { KolomTabel } from "@/modules/penggajian/shared/tabel-data";
import { sudahTervalidasi } from "@/modules/penggajian/periode/rules";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { calculatePayroll } from "@/modules/penggajian/payroll/actions";
import { aksesPayroll } from "@/modules/penggajian/payroll/akses";
import { DaftarPemeriksaan, RingkasanDireksi } from "@/modules/penggajian/payroll/components/pemeriksaan";
import { PanelPersetujuan, StatusPersetujuan, TombolVerifikasiPayroll } from "@/modules/penggajian/payroll/components/panel-persetujuan";
import { getDraft, getLemburTervalidasi } from "@/modules/penggajian/payroll/queries";
import type { DraftView, LemburTervalidasi } from "@/modules/penggajian/payroll/queries";
import { labelDraft } from "@/modules/penggajian/payroll/status";
import type { BarisGaji, KodeKomponen } from "@/modules/penggajian/payroll/types";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, listPeriode } from "@/modules/penggajian/presensi/queries";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { KartuAngka } from "@/modules/penggajian/shared/kartu-angka";
import { RiwayatStatusKartu } from "@/modules/penggajian/shared/riwayat-kartu";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { ALUR_PENGGAJIAN, langkahPenggajian, Stepper } from "@/modules/penggajian/shared/stepper";
import { formatDurasi } from "@/modules/penggajian/shared/waktu";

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

function TabelKomponen({ bisaKoreksi, draft, periodeId }: { bisaKoreksi: boolean; draft: DraftView; periodeId: string }) {
  const baris = draft.baris ?? [];
  const total = (f: (b: BarisGaji) => number) => baris.reduce((t, b) => t + f(b), 0);
  const kolom: readonly KolomTabel[] = [
    { id: "karyawan", header: "Karyawan", urut: true },
    ...KOLOM.map(([kode, label]) => ({ id: kode, header: label })),
    { id: "neto", header: "Neto" },
  ];
  return (
    <TableCardRoot>
      <TableCardHeader
        title="Komponen gaji per karyawan"
        description={`Dasar lembur dan BPJS = gaji pokok + tunjangan tetap. PPh 21 dari tabel TER bulanan. Semua nilai dari tabel tarif berversi. ${bisaKoreksi ? "Klik nama karyawan untuk melihat rincian dan mengoreksi komponen dengan alasan." : "Klik nama karyawan untuk melihat rincian."}`}
      />
      <div className={ui.tabelLebar}>
        <TabelData
          baris={baris.map((b) => ({
            key: b.karyawanId,
            nilaiUrut: { karyawan: b.nama },
            cells: {
              karyawan: <Link href={`/penggajian/payroll/${periodeId}/${b.karyawanId}`}>{b.nama}</Link>,
              // Wide table: amounts wrap instead of using ui.numeric, which keeps them on one line.
              ...Object.fromEntries(KOLOM.map(([kode]) => [kode, <span className="tabular-nums" key={kode}>{rupiah(nilai(b, kode))}</span>])),
              neto: <span className="tabular-nums">{rupiah(b.neto)}</span>,
            },
          }))}
          caption="Komponen gaji per karyawan"
          kolom={kolom}
          pesanKosong="Belum ada komponen gaji."
        />
      </div>
      <p className={`${ui.cardHint} p-[var(--space-5)]`}>Total: {KOLOM.map(([kode, label]) => `${label} ${rupiah(total((b) => nilai(b, kode)))}`).join(" · ")} · Neto {rupiah(total((b) => b.neto))}.</p>
    </TableCardRoot>
  );
}

function TabelNeto({ draft }: { draft: DraftView }) {
  const kolom: readonly KolomTabel[] = [
    { id: "karyawan", header: "Karyawan", urut: true },
    { id: "nik", header: "NIK" },
    { id: "neto", header: "Neto", align: "right" },
  ];
  return (
    <TableCardRoot>
      <TableCardHeader title="Gaji bersih per karyawan" />
      <TabelData
        baris={(draft.neto ?? []).map((n) => ({
          key: n.karyawanId,
          nilaiUrut: { karyawan: n.nama },
          cells: {
            karyawan: n.nama,
            nik: <span className={ui.numeric}>{n.nik}</span>,
            neto: <span className={ui.numeric}>{rupiah(n.neto)}</span>,
          },
        }))}
        caption="Gaji bersih per karyawan"
        kolom={kolom}
        pesanKosong="Belum ada gaji bersih."
      />
    </TableCardRoot>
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

/** Draft states HR may still recalculate or correct (GJ-004, D-46). */
const bisaDiubah = (draft: DraftView | null) => !draft || draft.status === "DRAFT_TERHITUNG" || draft.status === "REVISI";

function TombolHitung({ periode, draft }: { periode: PeriodeGaji; draft: DraftView | null }) {
  if (!bisaDiubah(draft) || !sudahTervalidasi(periode.status)) return null;
  // Recalculating rebuilds every row (P-07), so manual corrections are dropped.
  const koreksi = draft?.baris?.reduce((n, b) => n + b.komponen.filter((k) => k.koreksi).length, 0) ?? 0;
  return (
    <div className={ui.stack}>
      {koreksi > 0 ? (
        <Notice title={`Hitung ulang menimpa ${koreksi} koreksi manual`} tone="warning">
          <p>Semua komponen dihitung lagi dari data sumber. Koreksi perlu diisi ulang setelahnya; jejaknya tetap tercatat di log draft.</p>
        </Notice>
      ) : null}
      <FormAksi
        aksi={calculatePayroll}
        isian={[]}
        kirimLabel={draft ? "Hitung ulang draft" : "Hitung draft payroll"}
        konfirmasi={koreksi > 0 ? { judul: "Hitung ulang dan hapus koreksi?", pesan: `${koreksi} koreksi manual akan hilang dari draft dan perlu diisi ulang.`, ya: "Ya, hitung ulang" } : undefined}
        tersembunyi={{ periodeId: periode.id }}
      />
    </div>
  );
}

/** HR's hand-off from the supervisor's validation to the payroll calculation. */
function KartuSiapHitung({ lembur, periode }: { lembur: LemburTervalidasi; periode: PeriodeGaji }) {
  const validasi = [...periode.riwayat].reverse().find((x) => x.ke === "TERVALIDASI");
  return (
    <section className={`${ui.card} ${ui.empty}`} role="status">
      <h2 className={ui.cardTitle}>Rekap siap dihitung</h2>
      {validasi ? <p>{`Rekap presensi & lembur divalidasi ${validasi.oleh} · ${formatWaktu(validasi.pada)}.`}</p> : null}
      <p>{lembur.jumlah > 0 ? `${lembur.jumlah} lembur tervalidasi, total ${formatDurasi(lembur.menit)}.` : "Tidak ada lembur tervalidasi di periode ini."}</p>
      <TombolHitung draft={null} periode={periode} />
    </section>
  );
}

function judulPeran(sesi: SesiPenggajian): { judul: string; deskripsi: string } {
  if (cekIzin(sesi.peran, "periksa_payroll")) return { judul: "Pemeriksaan payroll", deskripsi: "Periksa komponen, total, dan alokasi sebelum meneruskan ke Direksi." };
  if (cekIzin(sesi.peran, "setujui_payroll")) return { judul: "Persetujuan pembayaran payroll", deskripsi: "Payroll sudah diverifikasi Accounting. Keputusan ini mengotorisasi pembayaran, bukan bukti transfer." };
  if (cekIzin(sesi.peran, "bayar_gaji")) return { judul: "Draft payroll", deskripsi: "Gaji bersih per karyawan untuk transfer." };
  return { judul: "Draf perhitungan gaji", deskripsi: "Dihitung dari gaji pokok, presensi dan lembur tervalidasi, serta tabel tarif berversi." };
}

async function Konten({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  const sesi = await sesiPenggajian();
  const akses = aksesPayroll(sesi);
  const { judul, deskripsi } = judulPeran(sesi);
  const header = <PageHeader description={deskripsi} title={judul} variant="page" />;
  const periode = await getPeriodeDipilih(periodeId);
  if (!periode) return <>{header}<Keadaan aksi={{ href: "/penggajian/periode", label: "Lihat periode penggajian", utama: true }} judul="Belum ada periode penggajian" pesan="Periode dibuat HR lebih dulu." /></>;
  const draft = await getDraft(sesi, periode.id);
  const r = draft?.ringkasan;
  const siapHitung = akses.hitung && !draft && sudahTervalidasi(periode.status);
  const lembur = siapHitung ? await getLemburTervalidasi(periode) : null;
  return (
    <>
      {header}
      <div className={ui.stack}>
        <div className={ui.cardHeader}>
          <PilihPeriode action="/penggajian/payroll" dipilih={periode.id} periode={await listPeriode()} />
          <div className={ui.actions}>
            {akses.rincian ? <Link className={buttonVariants({ variant: "outline" })} href="/penggajian/payroll/tarif">Tabel tarif</Link> : null}
            {draft ? <TombolVerifikasiPayroll draft={draft} peran={sesi.peran} /> : null}
            {draft ? <PanelPersetujuan draft={draft} peran={sesi.peran} /> : null}
          </div>
        </div>
        <Stepper aktif={langkahPenggajian(periode.status)} langkah={ALUR_PENGGAJIAN} />
        {pesan && PESAN[pesan] ? <ActionStateNotice judulSukses={PESAN[pesan]} state={{ status: "success" }} /> : null}
        {draft?.pengembalian ? (
          <Notice title={`Draft dikembalikan ${draft.pengembalian.oleh} · ${formatWaktu(draft.pengembalian.pada)}`} tone="danger"><p>Alasan: {draft.pengembalian.alasan}</p></Notice>
        ) : null}
        {r && draft ? (
          cekIzin(sesi.peran, "setujui_payroll")
            ? <KartuAngka isi={[["Karyawan", String(r.jumlahKaryawan)], ["Neto payroll", formatRupiah(BigInt(r.totalNeto) * BigInt(100))], ["Status", labelDraft(draft.status)]]} />
            : <KartuAngka isi={[["Bruto", formatRupiah(BigInt(r.totalBruto) * BigInt(100))], ["Potongan", formatRupiah(BigInt(r.totalPotongan) * BigInt(100))], ["Neto dibayarkan", formatRupiah(BigInt(r.totalNeto) * BigInt(100))]]} />
        ) : (
          lembur ? <KartuSiapHitung lembur={lembur} periode={periode} /> : <Keadaan aksi={sudahTervalidasi(periode.status) ? undefined : { href: "/penggajian/rekap", label: "Lihat rekap presensi & lembur" }} judul="Belum ada draft payroll" pesan={sudahTervalidasi(periode.status) ? "HR menghitung draft dari presensi tervalidasi dan tabel tarif berversi." : "Draft dihitung setelah periode Tervalidasi."} />
        )}
        {draft && draft.ditandai.length > 0 && akses.rincian ? (
          <Notice title="Karyawan berikut tidak diberi angka" tone="warning">
            {draft.ditandai.map((d) => <p key={d.karyawanId}>{d.nama} (NIK {d.nik}): {d.alasan}</p>)}
          </Notice>
        ) : null}
        {draft && cekIzin(sesi.peran, "periksa_payroll") ? <DaftarPemeriksaan draft={draft} periode={periode} profileId={sesi.profileId} /> : null}
        {draft && cekIzin(sesi.peran, "setujui_payroll") ? <RingkasanDireksi draft={draft} periode={periode} /> : null}
        {draft && cekIzin(sesi.peran, "setujui_payroll") && draft.status === "DIPERIKSA" ? <Notice title="Menunggu persetujuan Direksi. Finance belum boleh membayar." tone="warning" /> : null}
        {draft && akses.rincian ? <TabelKomponen bisaKoreksi={akses.hitung && bisaDiubah(draft)} draft={draft} periodeId={periode.id} /> : null}
        {draft && !akses.rincian && draft.neto ? <TabelNeto draft={draft} /> : null}
        {draft && akses.rincian ? <DasarPerhitungan draft={draft} /> : null}
        {draft ? <StatusPersetujuan draft={draft} peran={sesi.peran} /> : null}
        {akses.hitung && draft ? (
          <div className={ui.cardHeader}>
            <TombolHitung draft={draft} periode={periode} />
          </div>
        ) : null}
        {draft ? (
          <RiwayatStatusKartu
            label={labelDraft}
            riwayat={draft.riwayat}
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
