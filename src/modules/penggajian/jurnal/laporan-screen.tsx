import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { buttonVariants } from "@/components/ui/button";
import { MetricCardGrid } from "@/components/ui/metric-card";
import { assertIzin, cekIzin } from "@/lib/auth";
import { formatRupiah } from "@/lib/format/money";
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
  const pilih = (
    <PilihPeriode action="/penggajian/laporan" dipilih={periodeId ?? ""} periode={daftar} tab={pilihanTab} />
  );
  const navigasi = (
    <nav className={ui.actions} aria-label="Jenis laporan">
      <Link aria-current={pilihanTab === "payroll" ? "page" : undefined} className={buttonVariants({ variant: pilihanTab === "payroll" ? "default" : "outline" })} href={tabHref("payroll", periodeId)}>
        Laporan payroll
      </Link>
      <Link aria-current={pilihanTab === "tkl" ? "page" : undefined} className={buttonVariants({ variant: pilihanTab === "tkl" ? "default" : "outline" })} href={tabHref("tkl", periodeId)}>
        Laporan tenaga kerja langsung
      </Link>
    </nav>
  );

  if (!filter.success || !filter.data.periodeId) {
    return (
      <>
        <PageHeader
          description="Laporan membaca buku besar; pilih periode payroll untuk menampilkannya."
          title="Laporan penggajian"
          variant="page"
        />
        <div className={ui.stack}>
        <div className="grid gap-[var(--space-4)]">
          {navigasi}
          {pilih}
        </div>
        <Keadaan judul="Belum ada periode dipilih" pesan="Pilih periode payroll untuk melihat laporan." />
      </div>
      </>
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return (
      <>
        <PageHeader description="Laporan membaca buku besar; pilih periode payroll untuk menampilkannya." title="Laporan penggajian" variant="page" />
        <Keadaan judul="Laporan belum dapat dimuat" pesan="Layanan data penggajian belum tersedia. Hubungi administrator." peringatan />
      </>
    );
  }

  const periodeIdTerpilih = filter.data.periodeId;
  const perKaryawan = cekIzin(izin.data.peran, "baca_gaji_ptkp_karyawan");

  if (pilihanTab === "tkl") {
    const laporan = await laporanTKL(supabase, admin, periodeIdTerpilih);
    if (!laporan) {
      return (
        <>
          <PageHeader title="Laporan tenaga kerja langsung" variant="page" />
          <Keadaan judul="Periode tidak ditemukan" pesan="Periode payroll yang dipilih tidak tersedia." />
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
        <div className="grid gap-[var(--space-4)]">
          {navigasi}
          {pilih}
        </div>
        <MetricCardGrid
          items={[{ label: "Total beban gaji", value: formatRupiah(laporan.totalCents) }]}
          variant="summary"
        />
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Saldo per akun peran</h2>
          <div className={ui.tabelLebar}>
            <TabelData caption="Saldo tenaga kerja langsung" kolom={KOLOM_PERAN} baris={barisPeran(laporan.baris)} pesanKosong="Belum ada saldo beban gaji pada periode ini." />
          </div>
        </section>
      </div>
      </>
    );
  }

  const laporan = await laporanPayroll(supabase, admin, periodeIdTerpilih, perKaryawan);
  if (!laporan) {
    return (
      <>
        <PageHeader title="Laporan payroll" variant="page" />
        <Keadaan judul="Periode tidak ditemukan" pesan="Periode payroll yang dipilih tidak tersedia." />
      </>
    );
  }
  const bpjs = laporan.komponen.filter((k) => k.tampilan && k.kode.startsWith("BPJS_")).reduce((total, k) => total + k.totalCents, BigInt(0));
  const pph = laporan.komponen.filter((k) => k.kode === "PPH21").reduce((total, k) => total + k.totalCents, BigInt(0));

  return (
    <>
      <PageHeader
        description={`Status ${labelDraft(laporan.status)}. Angka buku besar menjadi acuan; rincian komponen dan departemen ditampilkan terpisah.`}
        title={`Laporan payroll · ${laporan.periode.nama}`}
        variant="page"
      />
      <div className={ui.stack}>
      <div className="grid gap-[var(--space-4)]">
        {navigasi}
        {pilih}
      </div>
      <MetricCardGrid
        items={[
          { label: "Gaji bersih (buku besar)", value: formatRupiah(laporan.totalNetoLedgerCents) },
          { label: "Utang BPJS (tampilan)", value: formatRupiah(bpjs) },
          { label: "Utang PPh 21 (tampilan)", value: formatRupiah(pph) },
        ]}
        variant="summary"
      />
      <Keadaan
        judul={laporan.cocok ? "Laporan cocok dengan buku besar" : "Angka belum cocok"}
        pesan={
          laporan.cocok
            ? "Total gaji bersih dari rincian payroll sama dengan saldo utang gaji di buku besar."
            : `Saldo utang gaji buku besar ${formatRupiah(laporan.totalNetoLedgerCents)} berbeda dengan rincian ${formatRupiah(laporan.totalNetoDraftCents)}.`
        }
        peringatan={!laporan.cocok}
      />
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Saldo akun peran (buku besar)</h2>
        <div className={ui.tabelLebar}>
          <TabelData caption="Saldo per akun peran" kolom={KOLOM_PERAN} baris={barisPeran(laporan.bukuBesar)} pesanKosong="Belum ada jurnal pada periode ini." />
        </div>
      </section>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Per komponen</h2>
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
                sumber: k.tampilan ? "Tampilan kewajiban, tidak dijurnal" : "Rincian payroll",
              },
            }))}
            pesanKosong="Belum ada komponen gaji pada periode ini."
          />
        </div>
      </section>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Per departemen</h2>
        <div className={ui.tabelLebar}>
          <TabelData caption="Total per departemen" kolom={KOLOM_KELOMPOK} baris={barisKelompok(laporan.departemen)} pesanKosong="Belum ada payroll pada periode ini." />
        </div>
      </section>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>Per tipe karyawan</h2>
        <div className={ui.tabelLebar}>
          <TabelData caption="Total per tipe karyawan" kolom={KOLOM_KELOMPOK} baris={barisKelompok(laporan.tipe)} pesanKosong="Belum ada payroll pada periode ini." />
        </div>
      </section>
      {perKaryawan ? (
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Per karyawan</h2>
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
        </section>
      ) : null}
    </div>
    </>
  );
}
