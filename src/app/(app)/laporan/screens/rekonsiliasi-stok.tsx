import { muatRekonsiliasiStok } from "@/core/inventory/rekonsiliasi-stok-queries";
import type { Profile } from "@/lib/auth/types";
import { formatDesimal, kelompokkanRibuan } from "@/lib/format/number";
import { Notice } from "@/components/ui/alert/notice";
import { Ringkasan } from "@/components/ui/metric-card";

import { LaporanError, ReportTable, type ReportRow } from "../components/report-table";
import { RUTE } from "../daftar-laporan";
import type { LaporanParams } from "../screen";
import { ReportFrame, rupiahLaporan } from "./shared";
interface Props {
  profil: Profile;
  params: LaporanParams;
}

const SECTION_CLASS = "mb-[var(--space-6)]";

const LABEL_JENIS: Record<string, string> = {
  qty_mutasi: "Qty mutasi",
  nilai_saldo: "Nilai saldo",
  stok_fisik: "Stok fisik opname",
  saldo_negatif: "Saldo negatif",
  tanpa_mutasi: "Tanpa mutasi",
  jurnal_persediaan: "Jurnal persediaan",
};

const SEN_PER_RUPIAH = BigInt(100);

/**
 * Stock values are qty × average price and can carry sen, which the whole-rupiah
 * ledger formatter rejects; keep the ledger style and show the sen instead.
 */
function rupiahNilaiStok(cents: string): string {
  const nilai = BigInt(cents);
  if (nilai % SEN_PER_RUPIAH === BigInt(0)) return rupiahLaporan(cents);
  const absolut = nilai < BigInt(0) ? -nilai : nilai;
  const sen = (absolut % SEN_PER_RUPIAH).toString().padStart(2, "0");
  const teks = `Rp ${kelompokkanRibuan(absolut / SEN_PER_RUPIAH)},${sen}`;
  return nilai < BigInt(0) ? `(${teks})` : teks;
}

/** Reconciliation values arrive as decimal text; convert exactly, no Number round-trip. */
function desimalKeCents(nilai: string): string {
  const negatif = nilai.startsWith("-");
  const [bulat = "0", pecahan = ""] = (negatif ? nilai.slice(1) : nilai).split(".");
  const cents = BigInt(bulat || "0") * BigInt(100) + BigInt((pecahan + "00").slice(0, 2));
  return (negatif ? -cents : cents).toString();
}

/**
 * Difference rows carry either a quantity or a rupiah value; the column header
 * cannot tell which, so the row type decides the formatter.
 */
function nilaiSelisih(jenis: string, nilai: string): string {
  return jenis === "qty_mutasi" || jenis === "stok_fisik" || jenis === "saldo_negatif" || jenis === "tanpa_mutasi"
    ? formatDesimal(nilai, 4)
    : rupiahNilaiStok(desimalKeCents(nilai));
}

/** Read-only control screen: the reconciliation never writes stock or journals. */
export async function RekonsiliasiStokScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["rekonsiliasi-stok"],
    params,
    profile: profil,
    slug: "rekonsiliasi-stok",
    body: async ({ supabase, periode }) => {
      const hasil = await muatRekonsiliasiStok(supabase, {
        selesai: periode.selesai,
      });
      if (!hasil.ok) return <LaporanError teks={hasil.message} />;

      return (
        <>
          {hasil.data.status === "ditolak" ? (
            <Notice className={SECTION_CLASS} tone="warning" variant="bordered">
              {hasil.data.alasan}
            </Notice>
          ) : hasil.data.status === "lulus" ? (
            <Notice className={SECTION_CLASS} tone="success" variant="bordered">
              Rekonsiliasi lulus. Tidak ada selisih pada stok fisik, mutasi,
              saldo, dan jurnal persediaan.
            </Notice>
          ) : (
            <Notice className={SECTION_CLASS} tone="warning" variant="bordered">
              Rekonsiliasi gagal. {hasil.data.selisih.length} selisih tampil di
              bawah; tidak ada saldo atau jurnal yang diubah.
            </Notice>
          )}

          <p className={SECTION_CLASS}>
            Saldo stok adalah posisi saat ini; mutasi dan jurnal dibatasi sampai
            akhir {periode.label}.
          </p>

          <Ringkasan
            items={[
              {
                label: "Produk dan gudang",
                nilai: String(hasil.data.ringkasan.jumlahPasangan),
              },
              {
                label: "Total saldo stok",
                nilai: rupiahNilaiStok(hasil.data.ringkasan.totalSaldoCents),
              },
              {
                label: "Persediaan di neraca",
                nilai: rupiahNilaiStok(hasil.data.ringkasan.totalJurnalPersediaanCents),
              },
              {
                label: "Selisih neraca",
                nilai: rupiahNilaiStok(hasil.data.ringkasan.selisihJurnalCents),
              },
            ]}
          />

          <section className={SECTION_CLASS}>
            <ReportTable
              caption="Rekonsiliasi stok per produk dan gudang"
              columns={[
                { id: "produk", header: "Produk" },
                { id: "gudang", header: "Gudang" },
                { align: "right", id: "qty-saldo", header: "Qty saldo" },
                { align: "right", id: "qty-mutasi", header: "Qty mutasi" },
                { align: "right", id: "qty-fisik", header: "Qty fisik opname" },
                { align: "right", id: "nilai", header: "Nilai saldo" },
                { align: "right", id: "nilai-hitung", header: "Qty × harga rata" },
                { id: "status", header: "Status" },
              ]}
              description="Satu baris untuk setiap produk dan gudang, termasuk gudang nonaktif yang masih punya saldo."
              emptyMessage="Belum ada saldo atau mutasi stok."
              rows={hasil.data.baris.map((baris): ReportRow => ({
                key: `${baris.produkId}:${baris.gudangId}`,
                cells: [
                  { text: baris.produkKode },
                  { text: baris.gudangKode },
                  { text: formatDesimal(baris.qtySaldo, 4) },
                  { text: formatDesimal(baris.qtyMutasi, 4) },
                  {
                    text:
                      baris.qtyFisikTercatat === null ? "—" : formatDesimal(baris.qtyFisikTercatat, 4),
                  },
                  { text: rupiahNilaiStok(baris.nilaiSaldoCents) },
                  { text: rupiahNilaiStok(baris.nilaiHitungCents) },
                  { text: baris.status === "cocok" ? "Cocok" : "Selisih" },
                ],
              }))}
              title="Per produk dan gudang"
            />
          </section>

          <section className={SECTION_CLASS}>
            <ReportTable
              caption="Daftar selisih rekonsiliasi stok"
              columns={[
                { id: "jenis", header: "Jenis" },
                { id: "produk", header: "Produk" },
                { id: "gudang", header: "Gudang" },
                { id: "keterangan", header: "Keterangan" },
                { align: "right", id: "saldo", header: "Saldo" },
                { align: "right", id: "pembanding", header: "Pembanding" },
                { align: "right", id: "selisih", header: "Selisih" },
              ]}
              description="Toleransi nol: satu satuan terkecil qty atau nilai tetap tampil sebagai selisih."
              emptyMessage="Tidak ada selisih yang ditemukan."
              rows={hasil.data.selisih.map((item, indeks): ReportRow => ({
                key: `${item.jenis}:${indeks}`,
                cells: [
                  { text: LABEL_JENIS[item.jenis] ?? item.jenis },
                  { text: item.produk },
                  { text: item.gudang },
                  { text: item.keterangan },
                  { text: nilaiSelisih(item.jenis, item.nilaiSaldo) },
                  { text: nilaiSelisih(item.jenis, item.nilaiPembanding) },
                  { text: nilaiSelisih(item.jenis, item.selisih) },
                ],
              }))}
              title="Daftar selisih"
            />
          </section>
        </>
      );
    },
  });
}
