import { cekIzin, type AksiDomain } from "@/lib/auth/permissions";
import type { Peran } from "@/lib/auth/types";
import { fail, ok, type Result } from "@/lib/result";
import {
  listBarisJurnal,
  type BarisLaporan,
} from "@/core/ledger";
import { moneyToCents, sumSigned } from "@/core/ledger/money";
import { listProdukRingkas } from "@/core/master";
import { listPemasok } from "@/core/pemasok";
import {
  getInvoicePemasok,
  getPembayaranPemasok,
  getPengadaanExecutionContext,
  listInvoicePemasok,
  listPembayaranPemasok,
  listPenerimaan,
  type InvoicePemasokDetail,
  type PembayaranPemasokDetail,
} from "@/core/pengadaan";
import type { PengadaanExecutionContext } from "@/core/pengadaan/server";
import {
  besokIso,
  hitungUmurDanBucket,
  ringkasInvoiceRef,
  statusesLaporan,
} from "./calc";
import type {
  LaporanPembayaranData,
  LaporanPembelianData,
  LaporanUtangData,
  PemasokOpsi,
  RekonsiliasiUtang,
} from "./types";

/**
 * Every screen checks the role before calling core. The check is repeated
 * here so no report query can be reached without the locked action (R-08).
 */
async function konteksBaca(
  peran: Peran | null,
  aksi: AksiDomain,
): Promise<Result<PengadaanExecutionContext>> {
  const context = await getPengadaanExecutionContext();
  if (!context.ok) return fail(context.message);
  if (!cekIzin(peran, aksi) || !cekIzin(context.data.peran, aksi)) {
    return fail("Peran Anda tidak berwenang melihat laporan ini.");
  }
  return ok(context.data);
}

async function opsiPemasok(
  client: PengadaanExecutionContext["supabase"],
): Promise<Result<PemasokOpsi[]>> {
  const daftar = await listPemasok(client);
  if (daftar.error) return fail(daftar.error);
  return ok(daftar.data.map((item) => ({ id: item.id, nama: item.nama })));
}

export async function getLaporanPembelian(
  peran: Peran | null,
  filter: { dari: string; sampai: string; pemasokId?: string },
): Promise<Result<LaporanPembelianData>> {
  const context = await konteksBaca(peran, "lihat_laporan_pembelian");
  if (!context.ok) return fail(context.message);

  const client = context.data.supabase;
  const [invoices, penerimaan, produk, pemasok] = await Promise.all([
    listInvoicePemasok(client),
    listPenerimaan(client),
    listProdukRingkas(client),
    opsiPemasok(client),
  ]);
  if (!invoices.ok) return fail(invoices.message);
  if (!penerimaan.ok) return fail(penerimaan.message);
  if (produk.error) return fail(produk.error);
  if (!pemasok.ok) return fail(pemasok.message);

  // Q-10: one row per invoice; a PO/receipt without an invoice is out of view.
  const terpilih = invoices.data.filter(
    (invoice) =>
      invoice.tanggal >= filter.dari &&
      invoice.tanggal <= filter.sampai &&
      (!filter.pemasokId || invoice.pemasokId === filter.pemasokId),
  );

  const detailResults = await Promise.all(
    terpilih.map((invoice) => getInvoicePemasok(client, invoice.dokumenId)),
  );
  const detail: InvoicePemasokDetail[] = [];
  for (const hasil of detailResults) {
    if (!hasil.ok) return fail(hasil.message);
    if (!hasil.data) return fail("Invoice tidak ditemukan.");
    detail.push(hasil.data);
  }

  const terimaById = new Map(
    penerimaan.data.map((item) => [item.dokumenId, item]),
  );
  const produkById = new Map(produk.data.map((item) => [item.id, item]));

  return ok({
    pemasok: pemasok.data,
    rows: terpilih.map((invoice, indeks) => {
      const terima = terimaById.get(invoice.penerimaanId);
      const items = detail[indeks].items;
      const namaItem = [
        ...new Set(
          items
            .map((item) => produkById.get(item.produkId)?.nama ?? item.produkId)
            .filter((nama) => nama.length > 0),
        ),
      ].join(", ");

      const qtyPerBaris = items.map((item) => {
        const produk = produkById.get(item.produkId);
        return `${item.qty} ${produk?.satuan_dasar_kode ?? "unit"} ${produk?.kode ?? item.produkId}`;
      });

      return {
        invoiceId: invoice.dokumenId,
        tanggal: invoice.tanggal,
        poId: terima?.poId ?? null,
        nomorPo: terima?.poNomor ?? null,
        penerimaanId: invoice.penerimaanId,
        nomorPenerimaan: invoice.penerimaanNomor ?? terima?.nomor ?? null,
        pemasok: invoice.pemasokNama,
        item: namaItem || "—",
        qty: qtyPerBaris.join(" · "),
        totalCents: moneyToCents(invoice.total).toString(),
      };
    }),
  });
}

export async function getLaporanPembayaran(
  peran: Peran | null,
  filter: { dari: string; sampai: string; pemasokId?: string },
): Promise<Result<LaporanPembayaranData>> {
  const context = await konteksBaca(peran, "lihat_laporan_kas");
  if (!context.ok) return fail(context.message);

  const client = context.data.supabase;
  const [pembayaran, invoices, pemasok] = await Promise.all([
    listPembayaranPemasok(client),
    listInvoicePemasok(client),
    opsiPemasok(client),
  ]);
  if (!pembayaran.ok) return fail(pembayaran.message);
  if (!invoices.ok) return fail(invoices.message);
  if (!pemasok.ok) return fail(pemasok.message);

  // Q-12: supplier payments only; cross-cycle kas stays in C-009 arus kas.
  const terpilih = pembayaran.data.filter(
    (item) =>
      item.tanggal >= filter.dari &&
      item.tanggal <= filter.sampai &&
      (!filter.pemasokId || item.pemasokId === filter.pemasokId),
  );

  const detailResults = await Promise.all(
    terpilih.map((item) => getPembayaranPemasok(client, item.dokumenId)),
  );
  const detail: PembayaranPemasokDetail[] = [];
  for (const hasil of detailResults) {
    if (!hasil.ok) return fail(hasil.message);
    if (!hasil.data) return fail("Pembayaran tidak ditemukan.");
    detail.push(hasil.data);
  }

  const invoiceByNomor = new Map(
    invoices.data.map((invoice) => [invoice.dokumenId, invoice.nomorInvoice]),
  );

  return ok({
    pemasok: pemasok.data,
    // Q-11: one row per payment, allocations only as a joined reference.
    rows: terpilih.map((item, indeks) => ({
      pembayaranId: item.dokumenId,
      tanggal: item.tanggal,
      nomor: item.nomor,
      invoiceRef: ringkasInvoiceRef(
        detail[indeks].alokasi.map(
          (alokasi) =>
            alokasi.invoiceNomor ??
            invoiceByNomor.get(alokasi.invoiceId) ??
            alokasi.invoiceId,
        ),
      ),
      nominalCents: moneyToCents(item.nominal).toString(),
      rekening: item.rekeningLabel,
    })),
  });
}

function saldoUtangC009(
  baris: readonly BarisLaporan[],
  nomorDalamCakupan: ReadonlySet<string>,
): bigint {
  // C-009 (neraca): kewajiban is -neto under debit-minus-credit. Only the
  // supplier-payable account and the documents in this report's scope count.
  const neto = sumSigned(
    baris
      .filter(
        (item) =>
          item.akunPeran === "utang_usaha" &&
          nomorDalamCakupan.has(item.sumberNomor),
      )
      .map((item): readonly [bigint, bigint] => [
        moneyToCents(item.debit),
        moneyToCents(item.kredit),
      ]),
    "debit-minus-credit",
  );
  return -neto;
}

export async function getLaporanUtang(
  peran: Peran | null,
  filter: { perTanggal: string; pemasokId?: string; status?: string },
): Promise<Result<LaporanUtangData>> {
  const context = await konteksBaca(peran, "lihat_invoice_pemasok");
  if (!context.ok) return fail(context.message);

  const client = context.data.supabase;
  const [invoices, pembayaran, pemasok, jurnal] = await Promise.all([
    listInvoicePemasok(client),
    listPembayaranPemasok(client),
    opsiPemasok(client),
    // readAllPages: no silently truncated ledger (R-10).
    listBarisJurnal(client, { selesai: besokIso(filter.perTanggal) }),
  ]);
  if (!invoices.ok) return fail(invoices.message);
  if (!pembayaran.ok) return fail(pembayaran.message);
  if (!pemasok.ok) return fail(pemasok.message);
  if (!jurnal.ok) return fail(jurnal.message);

  const statuses = statusesLaporan(filter.status);
  const terpilih = invoices.data.filter(
    (invoice) =>
      invoice.tanggal <= filter.perTanggal &&
      statuses.includes(invoice.status) &&
      (!filter.pemasokId || invoice.pemasokId === filter.pemasokId),
  );

  const pembayaranDetail = await Promise.all(
    pembayaran.data.map((item) => getPembayaranPemasok(client, item.dokumenId)),
  );
  const detail: PembayaranPemasokDetail[] = [];
  for (const hasil of pembayaranDetail) {
    if (!hasil.ok) return fail(hasil.message);
    if (!hasil.data) return fail("Pembayaran tidak ditemukan.");
    detail.push(hasil.data);
  }

  const invoiceIds = new Set(terpilih.map((invoice) => invoice.dokumenId));
  const nomorDalamCakupan = new Set(terpilih.map((invoice) => invoice.nomor));
  pembayaran.data.forEach((item, indeks) => {
    if (detail[indeks].alokasi.some((a) => invoiceIds.has(a.invoiceId))) {
      nomorDalamCakupan.add(item.nomor);
    }
  });

  const alokasiAsOf = new Map<string, bigint>();
  for (const pembayaranItem of detail) {
    const statusAktif =
      pembayaranItem.header.status === "DIAJUKAN" ||
      pembayaranItem.header.status === "DIPOSTING";
    if (!statusAktif || pembayaranItem.header.tanggal > filter.perTanggal) {
      continue;
    }
    for (const alokasi of pembayaranItem.alokasi) {
      const paid = moneyToCents(alokasi.nominal);
      alokasiAsOf.set(
        alokasi.invoiceId,
        (alokasiAsOf.get(alokasi.invoiceId) ?? BigInt(0)) + paid,
      );
    }
  }

  const sisaCents = terpilih.map((invoice) => {
    const total = moneyToCents(invoice.total);
    const sisa = total - (alokasiAsOf.get(invoice.dokumenId) ?? BigInt(0));
    return sisa > BigInt(0) ? sisa : BigInt(0);
  });
  const totalSisaCents = sumSigned(
    sisaCents.map((nilai): readonly [bigint, bigint] => [nilai, BigInt(0)]),
    "debit-minus-credit",
  );
  const saldoC009Cents = saldoUtangC009(jurnal.data, nomorDalamCakupan);
  const rekonsiliasi: RekonsiliasiUtang = {
    totalSisaCents: totalSisaCents.toString(),
    saldoC009Cents: saldoC009Cents.toString(),
    selisihCents: (totalSisaCents - saldoC009Cents).toString(),
  };

  return ok({
    pemasok: pemasok.data,
    rekonsiliasi,
    rows: terpilih.map((invoice, indeks) => {
      const total = moneyToCents(invoice.total);
      const sisa = sisaCents[indeks];
      const { umurHari, bucket } = hitungUmurDanBucket(
        invoice.jatuhTempo,
        filter.perTanggal,
      );
      return {
        invoiceId: invoice.dokumenId,
        nomorInvoice: invoice.nomorInvoice || invoice.nomor,
        jatuhTempo: invoice.jatuhTempo,
        totalCents: total.toString(),
        terbayarCents: (total - sisa).toString(),
        sisaCents: sisa.toString(),
        umurHari,
        bucketLabel: bucket.label,
      };
    }),
  });
}
