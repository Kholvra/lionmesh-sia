import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { Notice } from "@/components/ui/alert/notice";
import Link from "next/link";

import { ErrorToast } from "@/components/ui/error-toast";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { buttonVariants } from "@/components/ui/button";
import { MetricCardGrid } from "@/components/ui/metric-card";
import { assertIzin, cekIzin } from "@/lib/auth";
import { formatRupiah } from "@/lib/format/money";
import { PERAN_AKUN } from "@/modules/penggajian/jurnal/konstanta";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { semuaPeriode } from "@/modules/penggajian/periode/queries";
import { labelDraft } from "@/modules/penggajian/payroll/status";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { TabelData, type BarisTabel, type KolomTabel } from "@/modules/penggajian/shared/tabel-data";
import { ui } from "@/modules/penggajian/ui/kelas";
import { LABEL_PERAN } from "@/modules/penggajian/jurnal/konstanta";
import { laporanPayroll, laporanTKL, rupiahLedger, type BarisKelompok } from "@/modules/penggajian/jurnal/laporan";
import { filterLaporanSchema } from "@/modules/penggajian/jurnal/schema";

const KOLOM_PERAN: readonly KolomTabel[] = [
  { id: "akun", header: "Akun" },
  { id: "debit", header: "Debit", align: "right" },
  { id: "kredit", header: "Kredit", align: "right" },
  { id: "saldo", header: "Saldo (Dr − Kr)", align: "right" },
];

const KOLOM_KELOMPOK: readonly KolomTabel[] = [
  { id: "nama", header: "Kelompok" },
  { id: "karyawan", header: "Karyawan", align: "right" },
  { id: "tambah", header: "Penambah", align: "right" },
  { id: "kurang", header: "Potongan", align: "right" },
  { id: "bpjs", header: "BPJS (tampilan)", align: "right" },
  { id: "pph", header: "PPh 21 (tampilan)", align: "right" },
  { id: "neto", header: "Gaji bersih", align: "right" },
];

function barisPeran(baris: readonly { peran: string; nomor: string; nama: string; debitCents: bigint; kreditCents: bigint; netoCents: bigint }[]): BarisTabel[] {
  return baris.map((b) => ({
    key: b.peran,
    cells: {
      akun: `${b.nomor} · ${LABEL_PERAN[b.peran] ?? b.nama}`,
      debit: formatRupiah(b.debitCents),
      kredit: formatRupiah(b.kreditCents),
      saldo: rupiahLedger(b.netoCents),
    },
  }));
}

function barisKelompok(baris: readonly BarisKelompok[]): BarisTabel[] {
  return baris.map((b) => ({
    key: b.nama,
    cells: {
      nama: b.nama,
      karyawan: String(b.jumlahKaryawan),
      tambah: formatRupiah(b.tambahCents),
      kurang: formatRupiah(b.kurangCents),
      bpjs: formatRupiah(b.bpjsCents),
      pph: formatRupiah(b.pphCents),
      neto: formatRupiah(b.netoCents),
    },
  }));
}

function tabHref(tab: "payroll" | "tkl", periodeId?: string): string {
  return `/penggajian/laporan?tab=${tab}${periodeId ? `&periode=${periodeId}` : ""}`;
}

/** Two reports: payroll (ledger + dimensional view) and TKL (ledger balances). */
export async function LaporanPayrollScreen({
  periodeId,
  tab,
}: {
  periodeId?: string;
  tab?: string;
}) {
  const izin = await assertIzin("lihat_laporan_payroll");
  if (!izin.ok) {
    return <NoPermissionState requiredRole="HR, Accounting, atau Direksi" judul="Laporan tidak tersedia" />;
  }

  const filter = filterLaporanSchema.safeParse({ periodeId, tab });
  const pilihanTab = filter.success ? filter.data.tab : "payroll";
  const supabase = await createClient();
  const daftar = await semuaPeriode(supabase);
  const periodeIdTerpilih = filter.success ? (filter.data.periodeId ?? daftar.at(-1)?.id) : undefined;
  const periodeAda = daftar.some((periode) => periode.id === periodeIdTerpilih);
  const pilih = (
    <PilihPeriode action="/penggajian/laporan" dipilih={periodeAda ? periodeIdTerpilih ?? "" : ""} periode={daftar} tab={pilihanTab} />
  );
  const navigasi = (
    <nav className={ui.actions} aria-label="Jenis laporan">
      <Link aria-current={pilihanTab === "payroll" ? "page" : undefined} className={buttonVariants({ variant: pilihanTab === "payroll" ? "default" : "outline" })} href={tabHref("payroll", periodeIdTerpilih)}>
        Laporan payroll
      </Link>
      <Link aria-current={pilihanTab === "tkl" ? "page" : undefined} className={buttonVariants({ variant: pilihanTab === "tkl" ? "default" : "outline" })} href={tabHref("tkl", periodeIdTerpilih)}>
        Laporan tenaga kerja langsung
      </Link>
    </nav>
  );

  if (!filter.success || !periodeIdTerpilih || !periodeAda) {
    return (
      <>
        <PageHeader
          description="Laporan membaca buku besar; pilih periode payroll untuk menampilkannya."
          title="Laporan penggajian"
          variant="page"
        />
        <div className={ui.stack}>
        <div className={ui.cardHeader}>
          {pilih}
          {navigasi}
        </div>
        <Keadaan judul={daftar.length === 0 ? "Belum ada periode penggajian" : "Periode tidak ditemukan"} pesan={daftar.length === 0 ? "Buat periode penggajian untuk melihat laporan." : "Pilih periode penggajian yang tersedia."} />
      </div>
      </>
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return (
      <>
        <PageHeader description="Laporan membaca buku besar; pilih periode payroll untuk menampilkannya." title="Laporan penggajian" variant="page" />
        <ErrorToast message="Layanan data penggajian belum tersedia. Hubungi administrator." title="Laporan belum dapat dimuat" />
      </>
    );
  }

  const perKaryawan = cekIzin(izin.data.peran, "baca_gaji_ptkp_karyawan");

  if (pilihanTab === "tkl") {
    const laporan = await laporanTKL(supabase, admin, periodeIdTerpilih);
    if (!laporan) {
      return (
        <>
          <PageHeader title="Laporan tenaga kerja langsung" variant="page" />
          <div className={ui.stack}>
            <div className={ui.cardHeader}>{pilih}{navigasi}</div>
            <Keadaan judul="Periode tidak ditemukan" pesan="Pilih periode penggajian yang tersedia." />
          </div>
        </>
      );
    }
    return (
      <>
        <PageHeader
          description={`Status ${labelDraft(laporan.periode.status)}. Saldo diambil dari buku besar periode ini.`}
          title={`Laporan tenaga kerja langsung · ${laporan.periode.nama}`}
          variant="page"
        />
        <div className={ui.stack}>
        <div className={ui.cardHeader}>
          {pilih}
          {navigasi}
        </div>
        <MetricCardGrid
          items={[{ label: "Total beban gaji", value: formatRupiah(laporan.totalCents) }]}
          variant="summary"
        />
        <TableCardRoot>
          <TableCardHeader title="Saldo per akun peran" />
          <div className={ui.tabelLebar}>
            <TabelData caption="Saldo tenaga kerja langsung" kolom={KOLOM_PERAN} baris={barisPeran(laporan.baris)} pesanKosong="Belum ada saldo beban gaji pada periode ini." />
          </div>
        </TableCardRoot>
      </div>
      </>
    );
  }

  const laporan = await laporanPayroll(supabase, admin, periodeIdTerpilih, perKaryawan);
  if (!laporan) {
    return (
      <>
        <PageHeader title="Laporan payroll" variant="page" />
        <div className={ui.stack}>
          <div className={ui.cardHeader}>{pilih}{navigasi}</div>
          <Keadaan judul="Belum ada laporan payroll" pesan="Draft payroll belum tersedia untuk periode ini. Pilih periode lain atau hitung draft payroll terlebih dahulu." />
        </div>
      </>
    );
  }
  const bpjs = laporan.komponen
    .filter((k) => !k.pemberiKerja && k.tampilan && k.kode.startsWith("BPJS_"))
    .reduce((total, k) => total + k.totalCents, BigInt(0));
  const pph = laporan.komponen
    .filter((k) => k.kode === "PPH21")
    .reduce((total, k) => total + k.totalCents, BigInt(0));
  const pemberiKerja = laporan.komponen
    .filter((k) => k.pemberiKerja)
    .reduce((total, k) => total + k.totalCents, BigInt(0));
  const saldo = (peran: string, sisi: "debit" | "kredit") => {
    const baris = laporan.bukuBesar.find((b) => b.peran === peran);
    return (sisi === "debit" ? baris?.debitCents : baris?.kreditCents) ?? BigInt(0);
  };
  const utangBpjsLedger = saldo(PERAN_AKUN.utangBpjs, "kredit");
  const utangPphLedger = saldo(PERAN_AKUN.utangPph21, "kredit");
  const utangBpjsPemberiKerjaLedger = saldo(
    PERAN_AKUN.utangBpjsPemberiKerja,
    "kredit",
  );
  const bebanBpjsPemberiKerjaLedger = saldo(
    PERAN_AKUN.bebanBpjsPemberiKerja,
    "debit",
  );
  const cocokSemua =
    laporan.cocok &&
    utangBpjsLedger === bpjs &&
    utangPphLedger === pph &&
    utangBpjsPemberiKerjaLedger === pemberiKerja &&
    bebanBpjsPemberiKerjaLedger === pemberiKerja;

  return (
    <>
      <PageHeader
        description={`Status ${labelDraft(laporan.status)}. Angka buku besar menjadi acuan; rincian komponen dan departemen ditampilkan terpisah.`}
        title={`Laporan payroll · ${laporan.periode.nama}`}
        variant="page"
      />
      <div className={ui.stack}>
      <div className={ui.cardHeader}>
        {pilih}
        {navigasi}
      </div>
      <MetricCardGrid
        items={[
          { label: "Gaji bersih (buku besar)", value: formatRupiah(laporan.totalNetoLedgerCents) },
          { label: "Utang BPJS pekerja (buku besar)", value: formatRupiah(utangBpjsLedger) },
          { label: "Utang PPh 21 (buku besar)", value: formatRupiah(utangPphLedger) },
          { label: "Utang BPJS pemberi kerja", value: formatRupiah(utangBpjsPemberiKerjaLedger) },
          { label: "Beban BPJS pemberi kerja", value: formatRupiah(bebanBpjsPemberiKerjaLedger) },
        ]}
        variant="summary"
      />
      <Notice title={cocokSemua ? "Laporan cocok dengan buku besar" : "Angka belum cocok dengan buku besar"} tone={cocokSemua ? "success" : "danger"}>
        <p>
          {cocokSemua
            ? "Gaji bersih, utang BPJS pekerja, PPh 21, dan BPJS pemberi kerja cocok dengan buku besar."
            : `Buku besar: gaji ${formatRupiah(laporan.totalNetoLedgerCents)}, BPJS pekerja ${formatRupiah(utangBpjsLedger)}, PPh ${formatRupiah(utangPphLedger)}, BPJS pemberi kerja ${formatRupiah(utangBpjsPemberiKerjaLedger)}. Rincian: gaji ${formatRupiah(laporan.totalNetoDraftCents)}, BPJS pekerja ${formatRupiah(bpjs)}, PPh ${formatRupiah(pph)}, pemberi kerja ${formatRupiah(pemberiKerja)}.`}
        </p>
      </Notice>
      <TableCardRoot>
        <TableCardHeader title="Saldo akun peran (buku besar)" />
        <div className={ui.tabelLebar}>
          <TabelData caption="Saldo per akun peran" kolom={KOLOM_PERAN} baris={barisPeran(laporan.bukuBesar)} pesanKosong="Belum ada jurnal pada periode ini." />
        </div>
      </TableCardRoot>
      <TableCardRoot>
        <TableCardHeader title="Per komponen" />
        <div className={ui.tabelLebar}>
          <TabelData
            caption="Total per komponen gaji"
            kolom={[
              { id: "kode", header: "Komponen" },
              { id: "total", header: "Total", align: "right" },
              { id: "sumber", header: "Perlakuan" },
            ]}
            baris={laporan.komponen.map((k) => ({
              key: k.kode,
              cells: {
                kode: k.label,
                total: formatRupiah(k.totalCents),
                sumber: k.pemberiKerja
                  ? "Beban pemberi kerja"
                  : k.tampilan
                    ? "Liabilitas akrual"
                    : "Rincian payroll",
              },
            }))}
            pesanKosong="Belum ada komponen gaji pada periode ini."
          />
        </div>
      </TableCardRoot>
      <TableCardRoot>
        <TableCardHeader title="Per departemen" />
        <div className={ui.tabelLebar}>
          <TabelData caption="Total per departemen" kolom={KOLOM_KELOMPOK} baris={barisKelompok(laporan.departemen)} pesanKosong="Belum ada payroll pada periode ini." />
        </div>
      </TableCardRoot>
      <TableCardRoot>
        <TableCardHeader title="Per tipe karyawan" />
        <div className={ui.tabelLebar}>
          <TabelData caption="Total per tipe karyawan" kolom={KOLOM_KELOMPOK} baris={barisKelompok(laporan.tipe)} pesanKosong="Belum ada payroll pada periode ini." />
        </div>
      </TableCardRoot>
      {perKaryawan ? (
        <TableCardRoot>
          <TableCardHeader title="Per karyawan" />
          <div className={ui.tabelLebar}>
            <TabelData
              caption="Rincian per karyawan"
              kolom={[
                { id: "nik", header: "NIK" },
                { id: "nama", header: "Nama" },
                { id: "departemen", header: "Departemen" },
                { id: "tipe", header: "Tipe" },
                { id: "bpjs", header: "BPJS", align: "right" },
                { id: "pph", header: "PPh 21", align: "right" },
                { id: "neto", header: "Gaji bersih", align: "right" },
              ]}
              baris={laporan.karyawan.map((k) => ({
                key: k.nik,
                cells: {
                  nik: k.nik,
                  nama: k.nama,
                  departemen: k.departemen,
                  tipe: k.tipe === "PRODUKSI" ? "Produksi" : "Non-Produksi",
                  bpjs: formatRupiah(k.bpjsCents),
                  pph: formatRupiah(k.pphCents),
                  neto: formatRupiah(k.netoCents),
                },
              }))}
              pesanKosong="Belum ada karyawan pada periode ini."
            />
          </div>
        </TableCardRoot>
      ) : null}
    </div>
    </>
  );
}
