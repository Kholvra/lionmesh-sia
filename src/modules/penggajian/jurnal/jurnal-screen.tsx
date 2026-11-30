import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { moneyToCents } from "@/core/ledger/money";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/modules/penggajian/shared/page-header";

import { assertIzin } from "@/lib/auth";
import { formatRupiah } from "@/lib/format/money";
import { createClient } from "@/lib/supabase/server";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { semuaPeriode } from "@/modules/penggajian/periode/queries";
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

  const supabase = await createClient();
  const daftar = await semuaPeriode(supabase);
  const pilih = (
    <PilihPeriode action="/penggajian/jurnal" dipilih={periodeId ?? ""} periode={daftar} />
  );

  if (!periodeId) {
    return (
      <>
        <PageHeader
          description="Pilih periode untuk memeriksa jurnal akrual dan pembayaran."
          title="Jurnal payroll"
          variant="page"
        />
        {pilih}
        <Keadaan judul="Belum ada periode dipilih" pesan="Pilih periode penggajian untuk melihat jurnalnya." />
      </>
    );
  }

  const ringkas = await statusPosting(supabase, periodeId);
  const periode = await bacaPeriode(supabase, periodeId);
  if (!periode) {
    return (
      <>
        <PageHeader title="Jurnal payroll" variant="page" />
        <Keadaan judul="Periode tidak ditemukan" pesan="Periode payroll yang dipilih tidak tersedia." />
      </>
    );
  }

  const baris: BarisTabel[] = ringkas.jurnal.flatMap((j) =>
    j.baris.map((b) => ({
      key: b.barisId,
      cells: {
        tanggal: b.tanggal.slice(0, 10),
        sumber: b.sumberTipe === SUMBER_JURNAL.akrual ? "Akrual payroll" : b.sumberTipe === SUMBER_JURNAL.pembayaran ? "Pembayaran gaji" : b.sumberTipe,
        nomor: b.sumberNomor,
        pemicu: b.sumberPemicu,
        akun: `${b.akunNomor} · ${LABEL_PERAN[b.akunPeran] ?? b.akunNama}`,
        debit: formatRupiah(moneyToCents(b.debit)),
        kredit: formatRupiah(moneyToCents(b.kredit)),
      },
    })),
  );
  const pilihanJurnal = ringkas.jurnal.map((j) => ({
    value: j.jurnalId,
    label: `${j.sumberNomor} · ${j.tanggal.slice(0, 10)}`,
  }));
  const status = ringkas.lengkap ? "DIPOSTING" : periode.status;

  return (
    <div className={ui.stack}>
      <PageHeader
        description="Jurnal akrual dan pembayaran dibaca dari buku besar. Koreksi dibuat sebagai jurnal pembalik baru."
        title="Jurnal payroll"
        variant="page"
      />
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
          tersembunyi={{ periodeId }}
          kirimLabel="Perbarui jurnal"
        />
      ) : null}
      {ringkas.lengkap && periode.status === "DIBAYAR" ? (
        <FormAksi
          aksi={tandaiDipostingAction}
          judul="Selesaikan posting"
          petunjuk="Semua jurnal sudah tersedia; status dokumen dapat ditutup sebagai DIPOSTING."
          isian={[]}
          tersembunyi={{ periodeId }}
          kirimLabel="Tandai DIPOSTING"
        />
      ) : null}
    </div>
  );
}
