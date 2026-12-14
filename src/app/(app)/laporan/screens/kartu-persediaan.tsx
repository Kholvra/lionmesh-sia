import {
  hitungKartuPersediaan,
  hitungSaldoKartu,
  listGudangRingkas,
  listMutasiKartu,
  listProdukRingkas,
  getSaldoStok,
  uangMentahKeCents,
} from "@/core/inventory";
import { muatRekonsiliasiPersediaan } from "@/core/inventory/rekonsiliasi";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { formatDesimal } from "@/lib/format/number";
import { Notice } from "@/components/ui/alert/notice";
import { PanelHeader } from "@/components/ui/panel-header";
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

      const [mutasiPeriode, mutasiSebelum, rekonsiliasiData, saldoTerpilih] = await Promise.all([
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
        getSaldoStok(supabase, produkDipilih.id, gudangDipilih.id),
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
      if (!saldoTerpilih.ok) {
        return <LaporanError teks={saldoTerpilih.message} />;
      }

      const satuan = produkDipilih.satuanKode || "unit";
      const hargaRata = saldoTerpilih.data?.harga_rata
        ? rupiahLaporan(String(Math.round(Number(saldoTerpilih.data.harga_rata)) * 100))
        : "—";
      const saldoAwal = hitungSaldoKartu(mutasiSebelum.data);
      const laporan = hitungKartuPersediaan(mutasiPeriode.data, saldoAwal);
      const rekonsiliasi = rekonsiliasiData.data;

      const rows: ReportRow[] = laporan.baris.map((item) => ({
        key: item.id,
        cells: [
          { text: formatTanggal(item.tanggal) },
          { text: LABEL_TIPE[item.tipe] ?? item.tipe },
          { text: labelSumber(item.sumberTipe, item.sumberId) },
          { text: formatDesimal(item.qtyMasuk, 4) },
          { text: formatDesimal(item.qtyKeluar, 4) },
          { text: rupiahMutasi(item.nilaiMasukCents) },
          { text: rupiahMutasi(item.nilaiKeluarCents) },
          { text: formatDesimal(item.saldoQty, 4) },
          { text: rupiahLaporan(item.saldoNilaiCents) },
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
                searchable: true,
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
                nilai: `${formatDesimal(saldoAwal.qty, 4)} ${satuan} · ${rupiahLaporan(
                  uangMentahKeCents(saldoAwal.nilai),
                )}`,
              },
              { label: "Qty masuk", nilai: `${formatDesimal(laporan.totalMasukQty, 4)} ${satuan}` },
              { label: "Qty keluar", nilai: `${formatDesimal(laporan.totalKeluarQty, 4)} ${satuan}` },
              { label: "Harga rata-rata", nilai: hargaRata },
              {
                label: "Saldo akhir",
                nilai: `${formatDesimal(laporan.saldoAkhirQty, 4)} ${satuan} · ${rupiahLaporan(
                  laporan.saldoAkhirNilaiCents,
                )}`,
              },
            ]}
          />

          <section className="mt-[var(--space-6)]">
            <ReportTable
              caption={`Kartu persediaan ${produkDipilih.kode} ${gudangDipilih.nama}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "tipe", header: "Tipe" },
                { id: "sumber", header: "Sumber" },
                { align: "right", id: "masuk", header: "Masuk" },
                { align: "right", id: "keluar", header: "Keluar" },
                { align: "right", id: "nilai-masuk", header: "Nilai masuk" },
                { align: "right", id: "nilai-keluar", header: "Nilai keluar" },
                { align: "right", id: "saldo-qty", header: "Saldo qty" },
                { align: "right", id: "saldo-nilai", header: "Saldo nilai" },
              ]}
              description={`${periode.label} · ${laporan.baris.length} mutasi · dibaca dari buku stok core`}
              emptyMessage="Belum ada mutasi stok pada periode ini."
              rows={rows}
              title={`Kartu ${produkDipilih.kode} · ${gudangDipilih.nama}`}
            />
          </section>
          <section className="mt-[var(--space-6)]">
            <PanelHeader
              meta={`${periode.label} · agregat seluruh produk dan gudang`}
              title="Rekonsiliasi dengan buku besar"
            />
            <Ringkasan
              items={[
                {
                  label: "Total nilai mutasi",
                  nilai: rupiahLaporan(rekonsiliasi.nilaiMutasiCents),
                },
                {
                  label: "Total jurnal persediaan",
                  nilai: rupiahLaporan(rekonsiliasi.nilaiJurnalCents),
                },
                {
                  label: "Selisih",
                  nilai: rupiahLaporan(rekonsiliasi.selisihCents),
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
