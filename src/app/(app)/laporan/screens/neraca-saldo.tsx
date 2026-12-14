import { hitungNeracaSaldo, listBarisJurnal } from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { Notice } from "@/components/ui/alert/notice";
import { Ringkasan } from "@/components/ui/metric-card";
import { LaporanFilter } from "../components/laporan-filter";
import {
  LaporanError,
  ReportTable,
  type ReportRow,
} from "../components/report-table";
import { RUTE } from "../daftar-laporan";
import type { LaporanParams } from "../screen";
import { labelAkun, ReportFrame, rupiahLaporan, rupiahMutasi } from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

export async function NeracaSaldoScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["neraca-saldo"],
    params,
    profile: profil,
    slug: "neraca-saldo",
    body: async ({ supabase, periode, opsi }) => {
      const baris = await listBarisJurnal(supabase, {
        selesai: periode.selesai,
      });
      if (!baris.ok) return <LaporanError teks={baris.message} />;

      const laporan = hitungNeracaSaldo(baris.data);
      const rows: ReportRow[] = laporan.baris.map((item) => ({
        key: item.akunId,
        cells: [
          { text: labelAkun(item.nomor, item.nama) },
          { text: rupiahMutasi(item.debitCents) },
          { text: rupiahMutasi(item.kreditCents) },
        ],
      }));

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["neraca-saldo"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              {
                label: "Total debit",
                nilai: rupiahLaporan(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: rupiahLaporan(laporan.totalKreditCents),
              },
              {
                label: laporan.seimbang ? "Status" : "Selisih",
                nilai: laporan.seimbang
                  ? "Seimbang"
                  : rupiahLaporan(laporan.selisihCents),
                bahaya: !laporan.seimbang,
              },
            ]}
          />

          {!laporan.seimbang ? (
            <div className="mt-[var(--space-5)]">
              <Notice tone="warning" variant="bordered">
                Neraca saldo tidak seimbang. Selisih{" "}
                {rupiahLaporan(laporan.selisihCents)} ditampilkan apa adanya;
                periksa jurnal sumber lewat jalur posting yang benar.
              </Notice>
            </div>
          ) : null}

          <section className="mt-[var(--space-6)]">
            <ReportTable
              caption={`Neraca saldo ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { align: "right", id: "debit", header: "Debit" },
                { align: "right", id: "kredit", header: "Kredit" },
              ]}
              description={`${periode.label} · kumulatif sampai akhir periode`}
              emptyMessage="Belum ada saldo akun pada periode ini."
              rows={rows}
              title="Saldo per akun"
            />
          </section>
        </>
      );
    },
  });
}
