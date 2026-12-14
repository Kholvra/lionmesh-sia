import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { labelSumberTampil, nomorSumberTampil } from "@/core/ledger";
import { moneyToCents } from "@/core/ledger/money";
import { ErrorToast } from "@/components/ui/error-toast";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/modules/penggajian/shared/page-header";

import { assertIzin } from "@/lib/auth";
import { formatRupiah } from "@/lib/format/money";
import { createAdminClient } from "@/lib/supabase/admin";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, listPeriode } from "@/modules/penggajian/presensi/queries";
import { labelDraft } from "@/modules/penggajian/payroll/status";
import { KartuAngka } from "@/modules/penggajian/shared/kartu-angka";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { TabelData, type BarisTabel, type KolomTabel } from "@/modules/penggajian/shared/tabel-data";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { ui } from "@/modules/penggajian/ui/kelas";
import { balikJurnalPayroll, tandaiDipostingAction, ulangJurnalPembayaranAction } from "@/modules/penggajian/jurnal/actions";
import { LABEL_PERAN, SUMBER_JURNAL } from "@/modules/penggajian/jurnal/konstanta";
import { bacaPeriode, statusPosting } from "@/modules/penggajian/jurnal/queries";

const KOLOM: readonly KolomTabel[] = [
  { id: "tanggal", header: "Tanggal" },
  { id: "sumber", header: "Jenis transaksi" },
  { id: "nomor", header: "Nomor transaksi" },
  { id: "pemicu", header: "Pemicu" },
  { id: "akun", header: "Akun peran" },
  { id: "debit", header: "Debit", align: "right" },
  { id: "kredit", header: "Kredit", align: "right" },
];

/** Accounting monitors posted journals and corrects them only by reversal. */
export async function JurnalPayrollScreen({ periodeId }: { periodeId?: string }) {
  const izin = await assertIzin("jurnal_payroll");
  if (!izin.ok) {
    return <NoPermissionState requiredRole="Accounting" judul="Jurnal payroll tidak tersedia" />;
  }

  const admin = createAdminClient();
  if (!admin) {
    return (
      <>
        <PageHeader description="Pilih periode untuk memeriksa jurnal akrual dan pembayaran." title="Jurnal payroll" variant="page" />
        <ErrorToast message="Layanan data penggajian belum tersedia. Hubungi administrator." title="Jurnal belum dapat dimuat" />
      </>
    );
  }

  const daftar = await listPeriode();
  const idDipilih = periodeId ?? (await getPeriodeDipilih(undefined))?.id;
  const periodeAda = Boolean(idDipilih && daftar.some((p) => p.id === idDipilih));
  const pilih = (
    <PilihPeriode action="/penggajian/jurnal" dipilih={periodeAda ? idDipilih ?? "" : ""} periode={daftar} />
  );

  const periode = periodeAda && idDipilih ? await bacaPeriode(admin, idDipilih) : null;
  if (!periode || !idDipilih) {
    return (
      <>
        <PageHeader
          description="Pilih periode untuk memeriksa jurnal akrual dan pembayaran."
          title="Jurnal payroll"
          variant="page"
        />
        <div className={ui.stack}>
          {pilih}
          <Keadaan
            judul={daftar.length === 0 ? "Belum ada periode penggajian" : "Periode tidak ditemukan"}
            pesan={daftar.length === 0 ? "Buat periode penggajian untuk melihat jurnalnya." : "Pilih periode penggajian yang tersedia."}
          />
        </div>
      </>
    );
  }

  const ringkas = await statusPosting(admin, idDipilih);

  const baris: BarisTabel[] = ringkas.jurnal.flatMap((j) =>
    j.baris.map((b) => ({
      key: b.barisId,
      cells: {
        tanggal: b.tanggal.slice(0, 10),
        sumber: b.sumberTipe === SUMBER_JURNAL.akrual ? "Akrual payroll" : b.sumberTipe === SUMBER_JURNAL.pembayaran ? "Pembayaran gaji" : b.sumberTipe,
        nomor: nomorSumberTampil(b.sumberTipe, b.sumberNomor) ?? "—",
        pemicu: b.sumberPemicu,
        akun: `${b.akunNomor} · ${LABEL_PERAN[b.akunPeran] ?? b.akunNama}`,
        debit: formatRupiah(moneyToCents(b.debit)),
        kredit: formatRupiah(moneyToCents(b.kredit)),
      },
    })),
  );
  const pilihanJurnal = ringkas.jurnal.map((j) => ({
    value: j.jurnalId,
    label: `${labelSumberTampil(j.sumberTipe, j.sumberNomor)} · ${j.tanggal.slice(0, 10)} · ${formatRupiah(j.debit)}`,
  }));
  const status = ringkas.lengkap ? "DIPOSTING" : periode.status;

  return (
    <>
      <PageHeader
        description="Jurnal akrual dan pembayaran dibaca dari buku besar. Koreksi dibuat sebagai jurnal pembalik baru."
        title="Jurnal payroll"
        variant="page"
      />
      <div className={ui.stack}>
        {pilih}

      <KartuAngka
        isi={[
          ["Status", labelDraft(status)],
          ["Jurnal akrual", ringkas.akrual ? "Sudah ada" : "Belum ada"],
          ["Jurnal pembayaran", `${ringkas.pembayaran} dari ${ringkas.dibayar}`],
          ["Total jurnal", `${ringkas.jurnal.length}`],
        ]}
      />
      <TableCardRoot>
        <TableCardHeader title={`Daftar jurnal ${periode.nama}`} description="Total debit dan kredit tiap jurnal selalu seimbang." />
        <div className={ui.tabelLebar}>
          <TabelData
            caption={`Jurnal payroll ${periode.nama}`}
            kolom={KOLOM}
            baris={baris}
            pesanKosong="Belum ada jurnal untuk periode ini."
          />
        </div>
      </TableCardRoot>
      {ringkas.jurnal.length > 0 ? (
        <FormAksi
          aksi={balikJurnalPayroll}
          judul="Koreksi jurnal"
          petunjuk="Jurnal asli tidak diubah; sistem membuat jurnal pembalik baru."
          isian={[
            { name: "jurnalId", label: "Jurnal yang dikoreksi", jenis: "pilihan", pilihan: pilihanJurnal, wajib: true },
            { name: "alasan", label: "Alasan koreksi", wajib: true, lebar: true },
          ]}
          kirimLabel="Buat jurnal pembalik"
          konfirmasi={{ judul: "Balik jurnal?", pesan: "Jurnal pembalik baru akan dibuat dan tidak bisa dibatalkan.", ya: "Ya, balik" }}
        />
      ) : null}
      {!ringkas.lengkap && ringkas.dibayar > 0 ? (
        <FormAksi
          aksi={ulangJurnalPembayaranAction}
          judul="Lengkapi jurnal pembayaran"
          petunjuk="Aman diulang: pembayaran yang sudah dijurnal tidak dibuatkan jurnal kedua."
          isian={[]}
          tersembunyi={{ periodeId: idDipilih }}
          kirimLabel="Perbarui jurnal"
        />
      ) : null}
      {ringkas.lengkap && periode.status === "DIBAYAR" ? (
        <FormAksi
          aksi={tandaiDipostingAction}
          judul="Selesaikan posting"
          petunjuk="Semua jurnal sudah tersedia; status dokumen dapat ditutup sebagai DIPOSTING."
          isian={[]}
          tersembunyi={{ periodeId: idDipilih }}
          kirimLabel="Tandai DIPOSTING"
        />
      ) : null}
      </div>
    </>
  );
}
