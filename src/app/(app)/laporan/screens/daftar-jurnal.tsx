import { listBarisJurnal, susunDaftarJurnal } from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { Ringkasan } from "@/components/ui/metric-card";
import { LaporanFilter } from "../components/laporan-filter";
import {
  LaporanError,
  ReportTable,
  type ReportRow,
} from "../components/report-table";
import { RUTE } from "../daftar-laporan";
import type { LaporanParams } from "../screen";
import { labelAkun, labelPemicu, labelSumber, ReportFrame, rupiahLaporan, rupiahMutasi } from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

export async function DaftarJurnalScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["daftar-jurnal"],
    params,
    profile: profil,
    slug: "daftar-jurnal",
    body: async ({ supabase, periode, opsi }) => {
      const baris = await listBarisJurnal(supabase, {
        mulai: periode.mulai,
        selesai: periode.selesai,
      });
      if (!baris.ok) return <LaporanError teks={baris.message} />;

      const laporan = susunDaftarJurnal(baris.data);

      // One header per journal keeps the debit and credit lines together and
      // shows the journal total the reader would otherwise have to add up.
      const totalPerJurnal = new Map<string, { debit: bigint; jumlah: number }>();
      for (const item of laporan.baris) {
        const total = totalPerJurnal.get(item.jurnalId) ?? { debit: BigInt(0), jumlah: 0 };
        total.debit += BigInt(item.debitCents);
        total.jumlah += 1;
        totalPerJurnal.set(item.jurnalId, total);
      }

      const rows: ReportRow[] = [];
      let jurnalAktif: string | null = null;
      for (const item of laporan.baris) {
        if (item.jurnalId !== jurnalAktif) {
          jurnalAktif = item.jurnalId;
          const total = totalPerJurnal.get(item.jurnalId)!;
          rows.push({
            key: `jurnal-${item.jurnalId}`,
            span: 6,
            cells: [
              {
                text:
                  `${formatTanggal(item.tanggal)} · ${labelSumber(item.sumberTipe, item.sumberNomor)}` +
                  ` · ${labelPemicu(item.sumberPemicu)} · ${total.jumlah} baris` +
                  ` · ${rupiahLaporan(total.debit.toString())}`,
              },
            ],
          });
        }
        rows.push({
          key: item.barisId,
          cells: [
            { text: "" },
            { text: "" },
            { text: "" },
            { text: labelAkun(item.akunNomor, item.akunNama) },
            { text: rupiahMutasi(item.debitCents) },
            { text: rupiahMutasi(item.kreditCents) },
          ],
        });
      }

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["daftar-jurnal"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              { label: "Jumlah jurnal", nilai: String(laporan.jumlahJurnal) },
              { label: "Jumlah baris", nilai: String(laporan.baris.length) },
              {
                label: "Total debit",
                nilai: rupiahLaporan(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: rupiahLaporan(laporan.totalKreditCents),
              },
            ]}
          />

          <section className="mt-[var(--space-6)]">
            <ReportTable
              caption={`Daftar jurnal ${periode.label}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { id: "akun", header: "Akun" },
                { align: "right", id: "debit", header: "Debit" },
                { align: "right", id: "kredit", header: "Kredit" },
              ]}
              description={`${periode.label} · setiap baris menunjuk jurnal sumbernya`}
              emptyMessage="Belum ada jurnal pada periode ini."
              rows={rows}
              title="Jurnal periode"
            />
          </section>
        </>
      );
    },
  });
}
