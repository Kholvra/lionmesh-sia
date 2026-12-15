import {
  hitungBukuBesar,
  listAkunAktif,
  listAkunBermutasi,
  listBarisJurnal,
  saldoNetoCents,
} from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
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
import {
  hrefJurnal,
  labelAkun,
  labelPemicu,
  labelSumber,
  parameterTunggal,
  ReportFrame,
  rupiahLaporan,
  rupiahMutasi,
} from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

export async function BukuBesarScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["buku-besar"],
    params,
    profile: profil,
    slug: "buku-besar",
    body: async ({ supabase, periode, opsi }) => {
      const akun = await listAkunAktif(supabase);
      if (!akun.ok) return <LaporanError teks={akun.message} />;

      if (akun.data.length === 0) {
        return (
          <>
            <LaporanFilter
              action={RUTE.laporan["buku-besar"]}
              periodeOptions={opsi}
              periodeValue={periode.kunci}
            />
            <Notice variant="bordered">
              Belum ada akun aktif. Laporan tidak dapat disusun.
            </Notice>
          </>
        );
      }

      const bermutasi = await listAkunBermutasi(supabase, {
        selesai: periode.selesai,
      });
      if (!bermutasi.ok) return <LaporanError teks={bermutasi.message} />;

      const tampilSemua = parameterTunggal(params.semua) === "1";
      const akunTampil = tampilSemua
        ? akun.data
        : akun.data.filter((item) => bermutasi.data.has(item.id));

      if (akunTampil.length === 0) {
        return (
          <>
            <LaporanFilter
              action={RUTE.laporan["buku-besar"]}
              periodeOptions={opsi}
              periodeValue={periode.kunci}
            />
            <Notice variant="bordered">
              Tidak ada akun yang bermutasi sampai akhir periode ini.
            </Notice>
          </>
        );
      }

      const akunDipilih =
        akunTampil.find((item) => item.id === parameterTunggal(params.akun)) ??
        akunTampil[0];

      const [barisPeriode, barisSebelum] = await Promise.all([
        listBarisJurnal(supabase, {
          mulai: periode.mulai,
          selesai: periode.selesai,
          akunId: akunDipilih.id,
        }),
        listBarisJurnal(supabase, {
          selesai: periode.mulai,
          akunId: akunDipilih.id,
        }),
      ]);

      if (!barisPeriode.ok) return <LaporanError teks={barisPeriode.message} />;
      if (!barisSebelum.ok) return <LaporanError teks={barisSebelum.message} />;

      const laporan = hitungBukuBesar(
        barisPeriode.data,
        akunDipilih,
        saldoNetoCents(barisSebelum.data),
      );

      const rows: ReportRow[] = [
        ...(laporan.baris.length === 0 ? [] : [{
          key: "saldo-awal",
          cells: [
            { text: `${formatTanggal(periode.mulai)} · Saldo awal` },
            { text: "—" },
            { text: "—" },
            { text: "—" },
            { text: "—" },
            { text: rupiahLaporan(laporan.saldoAwalCents) },
          ],
        }]),
        ...laporan.baris.map((item) => ({
          key: item.barisId,
          cells: [
            { text: formatTanggal(item.tanggal) },
            {
              text: labelSumber(item.sumberTipe, item.sumberNomor),
              href: hrefJurnal(item.jurnalId, item.sumberTipe) ?? undefined,
            },
            { text: labelPemicu(item.sumberPemicu) },
            { text: rupiahMutasi(item.debitCents) },
            { text: rupiahMutasi(item.kreditCents) },
            { text: rupiahLaporan(item.saldoCents) },
          ],
        })),
      ];

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["buku-besar"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
            selects={[
              {
                name: "akun",
                label: "Akun",
                searchable: true,
                value: akunDipilih.id,
                options: akunTampil.map((item) => ({
                  value: item.id,
                  label: labelAkun(item.nomor, item.nama),
                })),
              },
            ]}
          />

          <p className="mb-[var(--space-3)] text-[length:var(--font-size-label)] text-[color:var(--text-secondary)]">
            {tampilSemua
              ? "Menampilkan semua akun aktif, termasuk yang belum bermutasi."
              : "Hanya akun yang bermutasi sampai akhir periode yang ditampilkan."}{" "}
            <a
              className="underline underline-offset-2"
              href={`${RUTE.laporan["buku-besar"]}?periode=${periode.kunci}&semua=${tampilSemua ? "0" : "1"}`}
            >
              {tampilSemua ? "Sembunyikan akun tanpa mutasi" : "Tampilkan semua akun"}
            </a>
          </p>

          <Ringkasan
            items={[
              {
                label: "Saldo awal",
                nilai: rupiahLaporan(laporan.saldoAwalCents),
              },
              {
                label: "Total debit",
                nilai: rupiahLaporan(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: rupiahLaporan(laporan.totalKreditCents),
              },
              {
                label: "Saldo akhir",
                nilai: rupiahLaporan(laporan.saldoAkhirCents),
              },
            ]}
          />

          <section className="mt-[var(--space-6)]">
            <ReportTable
              caption={`Buku besar akun ${laporan.akun.nomor} ${laporan.akun.nama}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { align: "right", id: "debit", header: "Debit" },
                { align: "right", id: "kredit", header: "Kredit" },
                { align: "right", id: "saldo", header: "Saldo" },
              ]}
              description={`${periode.label} · ${laporan.baris.length} baris`}
              emptyMessage="Belum ada jurnal untuk akun ini pada periode terpilih."
              rows={rows}
              title={`Buku besar ${laporan.akun.nomor} · ${laporan.akun.nama}`}
            />
          </section>
        </>
      );
    },
  });
}
