"use server";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  listBomVersi,
  hitungHppProduksi,
  getProduksiExecutionContext,
  listBiayaEvent,
  listHasilProduksi,
  listPengeluaranBahan,
  listPerintahProduksi,
  type KonteksProduksi,
} from "@/core/produksi";
import { listSaldoStok } from "@/core/inventory";
import type { SaldoStok } from "@/core/inventory/types";
import { listGudang, listProduk, listSatuan } from "@/core/master";
import { cekIzin } from "@/lib/auth/permissions";
import { listPermintaanPembelianItems, listPermintaanPembelian } from "@/core/pengadaan";
import { fail, ok, type Result } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import type { LaporanData, RekapPersediaanRow } from "@/modules/produksi/laporan/types";
import {
  PESAN_DATA_BELUM_LENGKAP,
  dalamRentangPeriode,
  validasiRentangPeriode,
} from "@/modules/produksi/laporan/validasi";
import { jumlahTonBarisPr, statusTabPr } from "@/modules/produksi/pembelian-bahan/daftar-pr";
import type {
  PembelianFormData,
  PurchaseRequestItem,
} from "@/modules/produksi/pembelian-bahan/types";
import { muatSpkDetail } from "@/modules/produksi/queries";
import { hitungKebutuhanSemuaKomponen } from "@/modules/produksi/kebutuhan-bahan";

function angka(nilai: unknown): number {
  const hasil = Number(nilai ?? 0);
  return Number.isFinite(hasil) ? hasil : 0;
}

function formatTanggal(nilai: string): string {
  if (!nilai) return "—";
  const tanggal = new Date(nilai);
  if (Number.isNaN(tanggal.getTime())) return nilai;
  return tanggal.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function konteks(): Promise<Result<KonteksProduksi>> {
  const hasil = await getProduksiExecutionContext();
  if (!hasil.ok) return fail(hasil.message);
  const sesi = await createClient();
  return ok({ ...hasil.data, supabase: sesi });
}

async function master(client: SupabaseClient) {
  const [produk, gudang, satuan] = await Promise.all([
    listProduk(client),
    listGudang(client),
    listSatuan(client),
  ]);
  const error = produk.error ?? gudang.error ?? satuan.error;
  if (error) return fail(error);
  return ok({
    produk: new Map(produk.data.map((item) => [item.id, item])),
    gudang: new Map(gudang.data.map((item) => [item.id, item])),
    satuan: new Map(satuan.data.map((item) => [item.id, item])),
  });
}

export async function muatPrList(): Promise<Result<PurchaseRequestItem[]>> {
  const ctx = await konteks();
  if (!ctx.ok) return fail(ctx.message);
  const [pr, spk, dataMaster] = await Promise.all([
    listPermintaanPembelian(ctx.data.supabase),
    listPerintahProduksi(ctx.data.supabase),
    master(ctx.data.supabase),
  ]);
  if (!pr.ok) return fail(pr.message);
  if (!spk.ok) return fail(spk.message);
  if (!dataMaster.ok) return fail(dataMaster.message);
  const detail = await listPermintaanPembelianItems(
    ctx.data.supabase, pr.data.map((item) => item.dokumenId),
  );
  if (!detail.ok) return fail(detail.message);
  const items = detail.data;
  const satuanKode = new Map(
    [...dataMaster.data.satuan.values()].map((item) => [item.id, item.kode]),
  );
  const hasil: PurchaseRequestItem[] = [];
  for (const item of pr.data) {
    const status = statusTabPr(item.status);
    if (status === null) continue;

    const wo = spk.data.find((candidate) => candidate.dokumen_id === item.woId);
    const barisPr = items.filter((candidate) => candidate.permintaan_id === item.dokumenId);
    const bahan = barisPr[0] ? dataMaster.data.produk.get(barisPr[0].produk_id) : null;
    const totalTon = jumlahTonBarisPr(barisPr, satuanKode);
    if (totalTon === null) {
      return fail("Satuan baris permintaan belum didukung untuk daftar produksi.");
    }

    hasil.push({
      id: item.dokumenId,
      dokumenId: item.dokumenId,
      woId: item.woId ?? "",
      gudangId: item.gudangId,
      nomorPr: item.nomor,
      nomorSpk: wo?.nomor ?? "—",
      produkLabel: wo
        ? `${wo.nomor} · ${dataMaster.data.produk.get(wo.produk_id)?.nama ?? "—"} · ${angka(wo.target_qty).toLocaleString("id-ID")} lembar`
        : item.keterangan ?? "—",
      bahanNama: bahan?.nama ?? "—",
      bahanKode: bahan?.kode ?? "—",
      jumlahDimintaTon: totalTon,
      dibutuhkanPalingLambat: `${formatTanggal(item.tanggalButuh)} · 07:00`,
      statusDokumen: item.status,
      status,
      createdAtShort: formatTanggal(item.createdAt),
    });
  }
  return ok(hasil);
}

export async function muatFormBahan(
  spk: string,
): Promise<Result<PembelianFormData>> {
  const [detail, pr, gudang] = await Promise.all([
    muatSpkDetail(spk),
    muatPrList(),
    (async () => {
      const ctx = await konteks();
      return ctx.ok ? listGudang(ctx.data.supabase) : { data: [], error: ctx.message };
    })(),
  ]);
  if (!detail.ok) return fail(detail.message);
  if (!pr.ok) return fail(pr.message);
  if (gudang.error) return fail(gudang.error);
  const bom = detail.data.bom;
  const komponen = bom
    ? hitungKebutuhanSemuaKomponen(
        detail.data.spk?.jumlahLembar ?? 0,
        bom,
        new Map(Object.entries(detail.data.stokKomponen)),
      ).map((item) => ({
        produkId: item.produkId,
        kode: item.komponenKode,
        nama: item.komponenNama,
        satuanId: item.satuanId,
        satuanKode: item.satuanKode,
        kebutuhanTon: item.totalTon,
        kekuranganTon: item.kekuranganTon,
        kekuranganText: item.kekuranganText,
      }))
    : [];
  return ok({
    ...detail.data,
    komponen,
    pr: pr.data,
    gudangOptions: gudang.data.map((item) => ({ id: item.id, nama: item.nama })),
  });
}

const IZIN_LAPORAN = {
  produksi: "lihat_laporan_hasil_produksi",
  wip: "lihat_laporan_saldo_wip",
  persediaan: "lihat_laporan_persediaan_jadi",
} as const;

export async function muatLaporan(
  periode: string,
  tab: keyof typeof IZIN_LAPORAN = "produksi",
  opsi: { akhir?: string; gudangId?: string | null } = {},
): Promise<Result<LaporanData>> {
  const ctx = await konteks();
  if (!ctx.ok) return fail(ctx.message);
  if (!cekIzin(ctx.data.peran, IZIN_LAPORAN[tab])) {
    return fail("Anda tidak berwenang melihat laporan ini.");
  }
  const akhir = opsi.akhir ?? "semua";
  const pesanRentang = validasiRentangPeriode(periode, akhir);
  if (pesanRentang) return fail(pesanRentang);
  const [spk, dataMaster, saldo] = await Promise.all([
    listPerintahProduksi(ctx.data.supabase),
    master(ctx.data.supabase),
    listSaldoStok(ctx.data.supabase),
  ]);
  if (!spk.ok) return fail(spk.message);
  if (!dataMaster.ok) return fail(dataMaster.message);
  if (!saldo.ok) return fail(saldo.message);

  const periodeDitemukan = new Set<string>();
  for (const item of spk.data) {
    periodeDitemukan.add(item.tanggal_perintah.slice(0, 7));
    periodeDitemukan.add(item.tgl_target_selesai.slice(0, 7));
  }
  const bulanTerurut = [...periodeDitemukan].sort();
  const bulanAwal = bulanTerurut[0] ?? new Date().toISOString().slice(0, 7);
  const bulanAkhir = bulanTerurut[bulanTerurut.length - 1] ?? bulanAwal;
  const [tahunAkhir, bulanAkhirAngka] = bulanAkhir.split("-").map(Number);
  const akhirBulan = new Date(Date.UTC(tahunAkhir, bulanAkhirAngka, 0))
    .toISOString()
    .slice(0, 10);
  const rentangTersedia = { awal: `${bulanAwal}-01`, akhir: akhirBulan };
  const cocokPeriode = (tanggal: string) =>
    dalamRentangPeriode(tanggal, periode, akhir);

  // AC-13: expose the warehouse filter only when there is more than one choice.
  const gudangOptions = [...dataMaster.data.gudang.values()].map((gudang) => ({
    id: gudang.id, nama: gudang.nama,
  }));

  const ids = spk.data.map((item) => item.dokumen_id);
  const [semuaHasil, semuaKeluar, semuaEvent, semuaVersi] = await Promise.all([
    ids.length ? listHasilProduksi(ctx.data.supabase, ids) : Promise.resolve(ok([])),
    ids.length ? listPengeluaranBahan(ctx.data.supabase, ids) : Promise.resolve(ok([])),
    ids.length ? listBiayaEvent(ctx.data.supabase, ids) : Promise.resolve(ok([])),
    listBomVersi(ctx.data.supabase),
  ]);
  if (!semuaHasil.ok) return fail(semuaHasil.message);
  if (!semuaKeluar.ok) return fail(semuaKeluar.message);
  if (!semuaEvent.ok) return fail(semuaEvent.message);
  if (!semuaVersi.ok) return fail(semuaVersi.message);
  const produksi: LaporanData["produksi"] = [];
  const wip: LaporanData["wip"] = [];
  for (const item of spk.data) {
    const produk = dataMaster.data.produk.get(item.produk_id);
    const hasil = semuaHasil.data.filter((row) => row.wo_id === item.dokumen_id);
    const keluar = semuaKeluar.data.filter((row) => row.wo_id === item.dokumen_id);
    const event = semuaEvent.data.filter((row) => row.wo_id === item.dokumen_id);
    const versi = semuaVersi.data.find((row) => row.id === item.bom_versi_id);
    const diproses = hasil.reduce((jumlah, row) => jumlah + angka(row.qty_diproses), 0);
    if (hasil.some((row) => !row.qc && cocokPeriode(row.tanggal))) {
      return fail(PESAN_DATA_BELUM_LENGKAP);
    }
    const lulus = hasil.reduce((jumlah, row) => jumlah + angka(row.qc?.qty_lulus), 0);
    const rework = hasil.reduce((jumlah, row) => jumlah + angka(row.qc?.qty_rework), 0);
    const reject = hasil.reduce((jumlah, row) => jumlah + angka(row.qc?.qty_reject), 0);
    const kerugian = event
      .filter((row) => row.jenis === "KERUGIAN")
      .reduce((jumlah, row) => jumlah + angka(row.nominal), 0);
    const qtyPerUnit = (versi?.komponen ?? []).reduce(
      (jumlah, komponen) => jumlah + angka(komponen.qty_per_unit),
      0,
    );
    const standar = qtyPerUnit > 0
      ? lulus * qtyPerUnit * (1 + angka(versi?.toleransi_scrap) / 100)
      : 0;
    const aktual = keluar.reduce((jumlah, row) => jumlah + angka(row.qty_keluar), 0) *
      (diproses > 0 ? lulus / diproses : 0);
    if (hasil.length > 0 && cocokPeriode(hasil[0].tanggal)) {
      produksi.push({
        nomorSpk: item.nomor,
        produkNama: produk?.nama ?? "—",
        produkKode: produk?.kode ?? "—",
        tanggalSelesai: formatTanggal(hasil[hasil.length - 1].tanggal),
        jumlahDiproses: diproses,
        lulusQc: lulus,
        rework,
        reject,
        kerugianProduksiRp: kerugian,
        yieldPersen: diproses > 0 ? Number(((lulus / diproses) * 100).toFixed(1)) : null,
        efisiensiBahanPersen: aktual > 0 ? Number(((standar / aktual) * 100).toFixed(1)) : null,
      });
    }
    if (
      ["BERJALAN", "HASIL_DICATAT", "QC_PASSED", "REWORK"].includes(item.status) &&
      cocokPeriode(item.tanggal_perintah)
    ) {
      const hpp = hitungHppProduksi(item, event, hasil);
      wip.push({
        nomorSpk: item.nomor,
        produkNama: produk?.nama ?? "—",
        tanggalMulai: formatTanggal(item.tanggal_perintah),
        statusWo: item.status,
        targetLembar: angka(item.target_qty),
        selesaiLembar: angka(hpp?.qtyLulus),
        biayaBahanWipRp: angka(hpp?.komponen.BAHAN),
        biayaTklWipRp: angka(hpp?.komponen.TKL),
        biayaOverheadWipRp: angka(hpp?.komponen.OVERHEAD),
        totalSaldoWipRp: angka(hpp?.total),
      });
    }
  }

  const persediaan: RekapPersediaanRow[] = saldo.data
    .filter((item: SaldoStok) => !opsi.gudangId || item.gudang_id === opsi.gudangId)
    .map((item: SaldoStok) => {
      const produk = dataMaster.data.produk.get(item.produk_id);
      const tipe = produk?.tipe ?? "";
      return {
        kategori:
          tipe === "bahan"
            ? "Bahan Baku"
            : tipe === "barang_jadi"
              ? "Barang Jadi"
              : "Barang Dalam Proses (WIP)",
        produkKode: produk?.kode ?? "—",
        produkNama: produk?.nama ?? "—",
        satuan: dataMaster.data.satuan.get(produk?.satuan_dasar_id ?? "")?.kode ?? "—",
        kuantitas: angka(item.qty),
        hargaRataRp: angka(item.harga_rata),
        totalNilaiRp: angka(item.nilai),
        gudang: dataMaster.data.gudang.get(item.gudang_id)?.nama ?? "—",
      };
    });

  return ok({ rentangTersedia, produksi, wip, persediaan, gudangOptions });
}
