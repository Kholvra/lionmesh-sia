import {
  hitungKartuPersediaan,
  hitungSaldoKartu,
  listGudangRingkas,
  listMutasiKartu,
  listProdukRingkas,
  uangMentahKeCents,
} from "@/core/inventory";
import { muatRekonsiliasiPersediaan } from "@/core/inventory/rekonsiliasi";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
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
import { labelSumber, parameterTunggal, ReportFrame } from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

const LABEL_TIPE: Record<string, string> = {
  MASUK: "Masuk",
  KELUAR: "Keluar",
  TRANSFER_MASUK: "Transfer masuk",
  TRANSFER_KELUAR: "Transfer keluar",
  PENYESUAIAN: "Penyesuaian",
};

export async function KartuPersediaanScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["kartu-persediaan"],
    params,
    profile: profil,
    slug: "kartu-persediaan",
    body: async ({ supabase, periode, opsi }) => {
      const [produk, gudang] = await Promise.all([
        listProdukRingkas(supabase),
        listGudangRingkas(supabase),
      ]);
      if (!produk.ok) return <LaporanError teks={produk.message} />;
      if (!gudang.ok) return <LaporanError teks={gudang.message} />;

      if (produk.data.length === 0 || gudang.data.length === 0) {
        return (
          <>
            <LaporanFilter
              action={RUTE.laporan["kartu-persediaan"]}
              periodeOptions={opsi}
              periodeValue={periode.kunci}
            />
            <Notice variant="bordered">
              Master produk atau gudang belum tersedia. Kartu persediaan tidak
              dapat disusun.
            </Notice>
          </>
        );
      }

      const produkDipilih =
        produk.data.find((item) => item.id === parameterTunggal(params.produk)) ??
        produk.data[0];
      const gudangDipilih =
        gudang.data.find((item) => item.id === parameterTunggal(params.gudang)) ??
        gudang.data[0];

      const [mutasiPeriode, mutasiSebelum, rekonsiliasiData] = await Promise.all([
        listMutasiKartu(supabase, {
          produkId: produkDipilih.id,
          gudangId: gudangDipilih.id,
          mulai: periode.mulai,
          selesai: periode.selesai,
        }),
        listMutasiKartu(supabase, {
          produkId: produkDipilih.id,
          gudangId: gudangDipilih.id,
          selesai: periode.mulai,
        }),
        muatRekonsiliasiPersediaan(supabase, {
          mulai: periode.mulai,
          selesai: periode.selesai,
        }),
      ]);

      if (!mutasiPeriode.ok) {
        return <LaporanError teks={mutasiPeriode.message} />;
      }
      if (!mutasiSebelum.ok) {
        return <LaporanError teks={mutasiSebelum.message} />;
      }
      if (!rekonsiliasiData.ok) {
        return <LaporanError teks={rekonsiliasiData.message} />;
      }

      const saldoAwal = hitungSaldoKartu(mutasiSebelum.data);
      const laporan = hitungKartuPersediaan(mutasiPeriode.data, saldoAwal);
      const rekonsiliasi = rekonsiliasiData.data;

      const rows: ReportRow[] = laporan.baris.map((item) => ({
        key: item.id,
        cells: [
          { text: formatTanggal(item.tanggal) },
          { text: LABEL_TIPE[item.tipe] ?? item.tipe },
          { text: labelSumber(item.sumberTipe, item.sumberId) },
          { text: item.qtyMasuk },
          { text: item.qtyKeluar },
          { text: formatRupiah(item.nilaiMasukCents) },
          { text: formatRupiah(item.nilaiKeluarCents) },
          { text: item.saldoQty },
          { text: formatRupiah(item.saldoNilaiCents) },
        ],
      }));

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["kartu-persediaan"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
            selects={[
              {
                name: "produk",
                label: "Produk",
                value: produkDipilih.id,
                options: produk.data.map((item) => ({
                  value: item.id,
                  label: `${item.kode} · ${item.nama}`,
                })),
              },
              {
                name: "gudang",
                label: "Gudang",
                value: gudangDipilih.id,
                options: gudang.data.map((item) => ({
                  value: item.id,
                  label: `${item.kode} · ${item.nama}`,
                })),
              },
            ]}
          />

          <Ringkasan
            items={[
              {
                label: "Saldo awal",
                nilai: `${saldoAwal.qty} unit · ${formatRupiah(
                  uangMentahKeCents(saldoAwal.nilai),
                )}`,
              },
              { label: "Qty masuk", nilai: laporan.totalMasukQty },
              { label: "Qty keluar", nilai: laporan.totalKeluarQty },
              {
                label: "Saldo akhir",
                nilai: `${laporan.saldoAkhirQty} unit · ${formatRupiah(
                  laporan.saldoAkhirNilaiCents,
                )}`,
              },
            ]}
          />

          <section>
            <PageHeader
              breadcrumb={[{ label: "Laporan", accent: true }, "Kartu persediaan"]}
              title={`Kartu ${produkDipilih.kode} · ${gudangDipilih.nama}`}
              description={`${periode.label} · ${laporan.baris.length} mutasi · dibaca dari buku stok core`}
              variant="page"
            />
            <ReportTable
              caption={`Kartu persediaan ${produkDipilih.kode} ${gudangDipilih.nama}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "tipe", header: "Tipe" },
                { id: "sumber", header: "Sumber" },
                { id: "masuk", header: "Masuk", align: "right" },
                { id: "keluar", header: "Keluar", align: "right" },
                { id: "nilai-masuk", header: "Nilai masuk", align: "right" },
                { id: "nilai-keluar", header: "Nilai keluar", align: "right" },
                { id: "saldo-qty", header: "Saldo qty", align: "right" },
                { id: "saldo-nilai", header: "Saldo nilai", align: "right" },
              ]}
              emptyMessage="Belum ada mutasi stok pada periode ini."
              rows={rows}
            />
          </section>
          <section>
            <PageHeader
              breadcrumb={[{ label: "Laporan", accent: true }, "Kartu persediaan"]}
              title="Rekonsiliasi dengan buku besar"
              description={`${periode.label} · agregat seluruh produk dan gudang`}
              variant="page"
            />
            <Ringkasan
              items={[
                {
                  label: "Total nilai mutasi",
                  nilai: formatRupiah(rekonsiliasi.nilaiMutasiCents),
                },
                {
                  label: "Total jurnal persediaan",
                  nilai: formatRupiah(rekonsiliasi.nilaiJurnalCents),
                },
                {
                  label: "Selisih",
                  nilai: formatRupiah(rekonsiliasi.selisihCents),
                  bahaya: !rekonsiliasi.cocok,
                },
                {
                  label: "Status",
                  nilai: rekonsiliasi.cocok ? "Cocok" : "Selisih",
                  bahaya: !rekonsiliasi.cocok,
                },
              ]}
            />
          </section>
        </>
      );
    },
  });
}
