import { formatCents } from "@/core/ledger/money";
import { muatRekonsiliasiStok } from "@/core/inventory/rekonsiliasi-stok-queries";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Ringkasan } from "@/components/ui/metric-card";
import { createClient } from "@/lib/supabase/server";

import { LaporanShell } from "../components/laporan-shell";
import { LaporanError, ReportTable, type ReportRow } from "../components/report-table";
interface Props {
  profil: Profile;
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

function rupiah(cents: string): string {
  return BigInt(cents) % BigInt(100) === BigInt(0)
    ? formatRupiah(cents)
    : `Rp ${formatCents(BigInt(cents))}`;
}

/** Read-only control screen: the reconciliation never writes stock or journals. */
export async function RekonsiliasiStokScreen({ profil }: Props) {
  const supabase = await createClient();
  const hasil = await muatRekonsiliasiStok(supabase);

  return (
    <LaporanShell profil={profil} slug="rekonsiliasi-stok">
      {!hasil.ok ? <LaporanError teks={hasil.message} /> : (
        <>
          {hasil.data.status === "ditolak" ? (
            <Notice className={SECTION_CLASS} nada="bahaya" variant="bordered">
              {hasil.data.alasan}
            </Notice>
          ) : hasil.data.status === "lulus" ? (
            <Notice className={SECTION_CLASS} tone="success" variant="bordered">
              Rekonsiliasi lulus. Tidak ada selisih pada stok fisik, mutasi,
              saldo, dan jurnal persediaan.
            </Notice>
          ) : (
            <Notice className={SECTION_CLASS} nada="bahaya" variant="bordered">
              Rekonsiliasi gagal. {hasil.data.selisih.length} selisih tampil di
              bawah; tidak ada saldo atau jurnal yang diubah.
            </Notice>
          )}

          <Ringkasan
            items={[
              {
                label: "Produk dan gudang",
                nilai: String(hasil.data.ringkasan.jumlahPasangan),
              },
              {
                label: "Total saldo stok",
                nilai: rupiah(hasil.data.ringkasan.totalSaldoCents),
              },
              {
                label: "Persediaan di neraca",
                nilai: rupiah(hasil.data.ringkasan.totalJurnalPersediaanCents),
              },
              {
                label: "Selisih neraca",
                nilai: rupiah(hasil.data.ringkasan.selisihJurnalCents),
              },
            ]}
          />

          <section className={SECTION_CLASS}>
            <PageHeader
              description="Satu baris untuk setiap produk dan gudang, termasuk gudang nonaktif yang masih punya saldo."
              title="Per produk dan gudang"
              variant="section"
            />
            <ReportTable
              caption="Rekonsiliasi stok per produk dan gudang"
              columns={[
                { id: "produk", header: "Produk" },
                { id: "gudang", header: "Gudang" },
                { id: "qty-saldo", header: "Qty saldo", align: "right" },
                { id: "qty-mutasi", header: "Qty mutasi", align: "right" },
                { id: "qty-fisik", header: "Qty fisik opname", align: "right" },
                { id: "nilai", header: "Nilai saldo", align: "right" },
                { id: "nilai-hitung", header: "Qty × harga rata", align: "right" },
                { id: "status", header: "Status" },
              ]}
              emptyMessage="Belum ada saldo atau mutasi stok."
              rows={hasil.data.baris.map((baris): ReportRow => ({
                key: `${baris.produkId}:${baris.gudangId}`,
                cells: [
                  { text: baris.produkKode },
                  { text: baris.gudangKode },
                  { text: baris.qtySaldo },
                  { text: baris.qtyMutasi },
                  { text: baris.qtyFisikTercatat },
                  { text: rupiah(baris.nilaiSaldoCents) },
                  { text: rupiah(baris.nilaiHitungCents) },
                  { text: baris.status === "cocok" ? "Cocok" : "Selisih" },
                ],
              }))}
            />
          </section>

          <section className={SECTION_CLASS}>
            <PageHeader
              description="Toleransi nol: satu satuan terkecil qty atau nilai tetap tampil sebagai selisih."
              title="Daftar selisih"
              variant="section"
            />
            <ReportTable
              caption="Daftar selisih rekonsiliasi stok"
              columns={[
                { id: "jenis", header: "Jenis" },
                { id: "produk", header: "Produk" },
                { id: "gudang", header: "Gudang" },
                { id: "keterangan", header: "Keterangan" },
                { id: "saldo", header: "Saldo", align: "right" },
                { id: "pembanding", header: "Pembanding", align: "right" },
                { id: "selisih", header: "Selisih", align: "right" },
              ]}
              emptyMessage="Tidak ada selisih yang ditemukan."
              rows={hasil.data.selisih.map((item, indeks): ReportRow => ({
                key: `${item.jenis}:${indeks}`,
                cells: [
                  { text: LABEL_JENIS[item.jenis] ?? item.jenis },
                  { text: item.produk },
                  { text: item.gudang },
                  { text: item.keterangan },
                  { text: item.nilaiSaldo },
                  { text: item.nilaiPembanding },
                  { text: item.selisih },
                ],
              }))}
            />
          </section>
        </>
      )}
    </LaporanShell>
  );
}
