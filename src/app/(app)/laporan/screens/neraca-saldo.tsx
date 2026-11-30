import { hitungNeracaSaldo, listBarisJurnal } from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Ringkasan } from "@/components/ui/metric-card";
import { LaporanFilter } from "../components/laporan-filter";
import {
  LaporanError,
  ReportTable,
  type ReportRow,
} from "../components/report-table";
import { RUTE } from "../daftar-laporan";
import type { LaporanParams } from "../screen";
import { labelAkun, ReportFrame } from "./shared";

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
          { text: formatRupiah(item.debitCents) },
          { text: formatRupiah(item.kreditCents) },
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
                nilai: formatRupiah(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: formatRupiah(laporan.totalKreditCents),
              },
              {
                label: laporan.seimbang ? "Status" : "Selisih",
                nilai: laporan.seimbang
                  ? "Seimbang"
                  : formatRupiah(laporan.selisihCents),
                bahaya: !laporan.seimbang,
              },
            ]}
          />

          {laporan.seimbang ? (
            <Notice variant="bordered">
              Total debit sama dengan total kredit.
            </Notice>
          ) : (
            <Notice tone="danger" variant="bordered">
              Neraca saldo tidak seimbang. Selisih{" "}
              {formatRupiah(laporan.selisihCents)} ditampilkan apa adanya;
              periksa jurnal sumber lewat jalur posting yang benar.
            </Notice>
          )}

          <section>
            <PageHeader
              breadcrumb={[{ label: "Laporan", accent: true }, "Neraca saldo"]}
              title="Saldo per akun"
              description={`${periode.label} · kumulatif sampai akhir periode`}
              variant="page"
            />
            <ReportTable
              caption={`Neraca saldo ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { id: "debit", header: "Debit", align: "right" },
                { id: "kredit", header: "Kredit", align: "right" },
              ]}
              emptyMessage="Belum ada saldo akun pada periode ini."
              rows={rows}
            />
          </section>
        </>
      );
    },
  });
}
