import { Suspense } from "react";

import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { formatRupiah } from "@/lib/format/money";
import { formatTanggalWaktu } from "@/lib/format/date";
import { reverseJurnal } from "@/modules/penggajian/jurnal/actions";
import { getJurnalPeriode } from "@/modules/penggajian/jurnal/queries";
import type { JurnalPayroll } from "@/modules/penggajian/jurnal/queries";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, listPeriode } from "@/modules/penggajian/presensi/queries";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { TautanTombol } from "@/modules/penggajian/shared/tautan-tombol";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import type { StatusOption } from "@/modules/penggajian/shared/status-badge";
import { ui } from "@/modules/penggajian/ui/kelas";

const ITEM = "GJ-007 Melihat jurnal payroll";

const JENIS: readonly StatusOption[] = [
  { value: "PAYROLL", label: "Akrual", tone: "info" },
  { value: "PEMBAYARAN_GAJI", label: "Pembayaran", tone: "success" },
  { value: "PEMBALIKAN", label: "Pembalik", tone: "warning" },
];

const PESAN: Record<string, string> = { dibalik: "Jurnal pembalik dibuat. Jurnal asli tidak berubah." };

function KartuJurnal({ j, periodeId }: { j: JurnalPayroll; periodeId: string }) {
  const seimbang = j.totalDebit === j.totalKredit;
  return (
    <section className={ui.card}>
      <div className={ui.cardHeader}>
        <h2 className={ui.cardTitle}>{j.pemicu}</h2>
        <StatusBadge status={j.jenis} statuses={JENIS} />
      </div>
      <p className={ui.cardHint}>
        Sumber {j.nomor} · {formatTanggalWaktu(j.tanggal)} · {seimbang ? "debit = kredit" : "tidak balance"}
        {j.dibalik ? " · sudah dibalik" : ""}
      </p>
      <table className={ui.table}>
        <caption className="sr-only">{j.pemicu}</caption>
        <thead>
          <tr>
            <th scope="col">Akun</th>
            <th className={ui.right} scope="col">Debit</th>
            <th className={ui.right} scope="col">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {j.baris.map((b) => (
            <tr key={`${b.akunPeran}-${b.debit}-${b.kredit}`}>
              <td>{b.akunNomor} · {b.akunNama} <span className={ui.cardHint}>({b.akunPeran})</span></td>
              <td className={`${ui.right} ${ui.numeric}`}>{b.debit === BigInt(0) ? "" : formatRupiah(b.debit)}</td>
              <td className={`${ui.right} ${ui.numeric}`}>{b.kredit === BigInt(0) ? "" : formatRupiah(b.kredit)}</td>
            </tr>
          ))}
          <tr className={ui.barisTotal}>
            <td>Total</td>
            <td className={`${ui.right} ${ui.numeric}`}>{formatRupiah(j.totalDebit)}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{formatRupiah(j.totalKredit)}</td>
          </tr>
        </tbody>
      </table>
      {j.jenis !== "PEMBALIKAN" && !j.dibalik ? (
        <FormAksi
          aksi={reverseJurnal}
          isian={[{ name: "alasan", label: "Alasan jurnal pembalik", wajib: true, lebar: true, contoh: "Koreksi lembur Agus" }]}
          konfirmasi={{ judul: "Balik jurnal ini?", pesan: "Jurnal asli tidak diubah. Jurnal pembalik dicatat di periode akuntansi berjalan dan tidak bisa dibatalkan.", ya: "Ya, balik jurnal" }}
          kirimLabel="Balik jurnal"
          tersembunyi={{ jurnalId: j.id, periodeId }}
          variant="outline"
        />
      ) : null}
    </section>
  );
}

async function Konten({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  const periode = await getPeriodeDipilih(periodeId);
  const header = (
    <PageHeader
      actions={periode ? <TautanTombol href={`/penggajian/laporan?periode=${periode.id}`}>Laporan payroll</TautanTombol> : undefined}
      breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]}
      description="Jurnal akrual dibuat saat Direksi menyetujui payroll; jurnal pembayaran per karyawan saat transfernya berhasil. Koreksi hanya lewat jurnal pembalik."
      title={`Jurnal payroll${periode ? ` · ${periode.nama}` : ""}`}
      variant="page"
    />
  );
  if (!periode) return <>{header}<Keadaan judul="Belum ada periode penggajian" pesan="Pilih periode penggajian." /></>;
  const jurnal = await getJurnalPeriode(periode.id);
  return (
    <>
      {header}
      <div className={ui.stack}>
        <PilihPeriode action="/penggajian/laporan/jurnal" dipilih={periode.id} periode={await listPeriode()} />
        {pesan && PESAN[pesan] ? <Notice title={PESAN[pesan]} tone="success" /> : null}
        {jurnal.length === 0 ? <Keadaan judul="Belum ada jurnal payroll" pesan="Jurnal akrual muncul setelah Direksi menyetujui payroll periode ini." /> : null}
        {jurnal.map((j) => <KartuJurnal j={j} key={j.id} periodeId={periode.id} />)}
        {jurnal.length > 0 ? (
          <section className={ui.card}>
            <h2 className={ui.cardTitle}>Hubungan dengan produksi</h2>
            <p>Saldo tenaga kerja langsung tidak dialokasikan dari payroll. Produksi membebankan tenaga kerja ke perintah produksi dari kartu jam kerja; sisanya diselesaikan saat tutup buku.</p>
          </section>
        ) : null}
      </div>
    </>
  );
}

export function JurnalPayrollScreen({ periodeId, pesan }: { periodeId?: string; pesan?: string }) {
  return (
    <Suspense fallback={<PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Jurnal payroll" variant="page" />}>
      <Konten pesan={pesan} periodeId={periodeId} />
    </Suspense>
  );
}
