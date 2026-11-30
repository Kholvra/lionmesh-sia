#!/usr/bin/env node
// Completes the procurement lifecycle examples without inventing final states.
// Each document is driven through the owning RPC so histories, stock, and
// journals stay consistent with the application.
import {
  ACTOR,
  GUDANG_UTAMA,
  SATUAN,
  buatDokumen,
  bukaDatabase,
  dokumen,
  mulaiTransaksi,
  pastikan,
  pindahStatus,
  qa,
  rpc,
  tutupDatabase,
} from "./lib/demo-status.mjs";

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();
const SUPPLIER_NAME = "SIAP DEMO Status Supplier";
const PRODUK_KODE = "SIAP-DEMO-STATUS-BAHAN";
const HARGA = 10000;
const TANGGAL = "2026-11-30";
let nomorInvoice = 0;

async function master() {
  let produk = await qa(db, "select id from public.produk where kode=$1", [PRODUK_KODE]);
  if (!produk) {
    produk = await qa(
      db,
      `insert into public.produk (kode,nama,tipe,satuan_dasar_id,aktif,created_by,updated_by)
       values ($1,'Bahan status demo','bahan',$2,true,$3,$3) returning id`,
      [PRODUK_KODE, SATUAN, ACTOR.PEMBELIAN],
    );
  }
  let supplier = await qa(db, "select id from public.pemasok where nama=$1", [SUPPLIER_NAME]);
  if (!supplier) {
    supplier = await qa(
      db,
      "insert into public.pemasok (nama,termin_hari,created_by,updated_by) values ($1,30,$2,$2) returning id",
      [SUPPLIER_NAME, ACTOR.PEMBELIAN],
    );
  }
  const bank = await qa(db, "select id from public.rekening_bank where aktif order by id limit 1");
  pastikan(bank, "Rekening bank aktif tidak tersedia.");
  return { produkId: produk.id, supplierId: supplier.id, bankId: bank.id };
}

async function versi(id) {
  return (await dokumen(db, id)).versi;
}

async function buatPr(qty, keterangan) {
  const hasil = await rpc(
    db,
    "ajukan_pr",
    ["uuid", "uuid", "date", "jsonb", "text"],
    [
      ACTOR.GUDANG,
      GUDANG_UTAMA,
      "2026-12-10",
      [{ produk_id: (await master()).produkId, satuan_id: SATUAN, qty: String(qty) }],
      `SIAP DEMO STATUS: ${keterangan}`,
    ],
  );
  const item = await qa(db, "select id from public.permintaan_pembelian_item where permintaan_id=$1", [
    hasil.permintaan_id,
  ]);
  return { id: hasil.permintaan_id, itemId: item.id };
}

async function periksa(pr) {
  await rpc(db, "periksa_pr", ["uuid", "bigint", "uuid"], [pr.id, await versi(pr.id), ACTOR.PEMBELIAN]);
}

async function setujui(pr) {
  await rpc(db, "setujui_dokumen", ["uuid", "bigint", "uuid", "text"], [
    pr.id,
    await versi(pr.id),
    ACTOR.MANAJEMEN,
    null,
  ]);
}

async function tetapkanPemasok(pr, supplierId) {
  await rpc(db, "simpan_penawaran_harga", ["uuid", "uuid", "uuid", "numeric", "date", "uuid"], [
    pr.id,
    pr.itemId,
    supplierId,
    HARGA,
    TANGGAL,
    ACTOR.PEMBELIAN,
  ]);
  await rpc(db, "tetapkan_pemasok_pr_dengan_alasan", ["uuid", "bigint", "uuid", "text", "uuid"], [
    pr.id,
    await versi(pr.id),
    supplierId,
    null,
    ACTOR.PEMBELIAN,
  ]);
}

async function terbitkanPo(pr, qty) {
  const hasil = await rpc(db, "terbitkan_po", ["uuid", "bigint", "jsonb", "date", "uuid"], [
    pr.id,
    await versi(pr.id),
    [{ item_id: pr.itemId, qty: String(qty) }],
    TANGGAL,
    ACTOR.PEMBELIAN,
  ]);
  const item = await qa(db, "select id from public.po_item where po_id=$1", [hasil.po_id]);
  return { id: hasil.po_id, itemId: item.id };
}

async function terima(po, qty, jenis = "SEBAGIAN") {
  const hasil = await rpc(
    db,
    "catat_penerimaan",
    ["uuid", "bigint", "uuid", "text", "jsonb", "date", "uuid"],
    [
      po.id,
      await versi(po.id),
      GUDANG_UTAMA,
      jenis,
      [{ po_item_id: po.itemId, qty_diterima: String(qty) }],
      TANGGAL,
      ACTOR.GUDANG,
    ],
  );
  pastikan(hasil.diterima === true, `Penerimaan gagal: ${hasil.pesan ?? "tanpa pesan"}`);
  const item = await qa(db, "select id from public.penerimaan_item where penerimaan_id=$1", [
    hasil.penerimaan_id,
  ]);
  return { id: hasil.penerimaan_id, itemId: item.id };
}

async function qc(receipt, qtyLulus) {
  return rpc(
    db,
    "catat_qc_penerimaan",
    ["uuid", "bigint", "jsonb", "timestamptz", "uuid"],
    [
      receipt.id,
      await versi(receipt.id),
      [{ penerimaan_item_id: receipt.itemId, qty_lulus: String(qtyLulus) }],
      `${TANGGAL} 08:00:00+00`,
      ACTOR.QC,
    ],
  );
}

async function fakturPemasok(receipt, qty, supplierId) {
  nomorInvoice += 1;
  const dpp = qty * HARGA;
  const ppn = Math.round(dpp * 0.11);
  const hasil = await rpc(
    db,
    "catat_invoice_pemasok",
    ["uuid", "text", "date", "integer", "text", "numeric", "jsonb", "uuid"],
    [
      receipt.id,
      `SIAP-DEMO-STATUS-INV-${nomorInvoice}`,
      TANGGAL,
      30,
      `SIAP-DEMO-STATUS-PAJAK-${nomorInvoice}`,
      ppn,
      [{ penerimaan_item_id: receipt.itemId, qty: String(qty), harga_satuan_dpp: String(HARGA) }],
      ACTOR.ACCOUNTING,
    ],
  );
  return { id: hasil.invoice_id, total: dpp + ppn, supplierId };
}

async function sahkan(invoice) {
  await rpc(db, "sahkan_invoice_pemasok", ["uuid", "bigint", "uuid"], [
    invoice.id,
    await versi(invoice.id),
    "f0080000-0000-4000-8100-000000000107",
  ]);
}

async function bayarPenuh(invoice, bankId) {
  const hasil = await rpc(
    db,
    "catat_pembayaran_pemasok",
    ["uuid", "uuid", "numeric", "date", "uuid"],
    [invoice.supplierId, bankId, invoice.total, TANGGAL, ACTOR.FINANCE],
  );
  const paymentId = hasil.pembayaran_id;
  await rpc(db, "verifikasi_pembayaran_pemasok", ["uuid", "uuid"], [
    paymentId,
    "f0080000-0000-4000-8100-000000000107",
  ]);
  await rpc(db, "catat_hasil_transfer_pemasok", ["uuid", "bigint", "boolean", "text", "text", "uuid"], [
    paymentId,
    await versi(paymentId),
    true,
    "siap-demo/pemasok-e.png",
    null,
    ACTOR.FINANCE,
  ]);
  return paymentId;
}

async function returGagal(receipt, supplierId) {
  const retur = await rpc(db, "ajukan_retur_pemasok", ["uuid", "jsonb", "text", "uuid"], [
    receipt.id,
    [{ penerimaan_item_id: receipt.itemId, qty: "1" }],
    "SIAP DEMO: retur dibatalkan setelah dokumen diperbaiki",
    ACTOR.PEMBELIAN,
  ]);
  await rpc(db, "batalkan_retur_pemasok", ["uuid", "bigint", "text", "uuid"], [
    retur.retur_id,
    await versi(retur.retur_id),
    "Dokumen pendukung sudah diperbaiki",
    ACTOR.PEMBELIAN,
  ]);
  pastikan(supplierId, "Supplier wajib tersedia.");
}

async function bkmBatal() {
  const open = await qa(
    db,
    `select f.id,f.pelanggan_id,f.sisa_piutang::text
     from public.faktur f join public.pelanggan p on p.id=f.pelanggan_id
     where p.kode_pelanggan like 'SIAP-DEMO-STATUS-%'
       and f.status in ('DITERBITKAN','SEBAGIAN_LUNAS') and f.sisa_piutang > 0
     order by f.created_at limit 1`,
  );
  if (!open) return null;
  const dok = await buatDokumen(db, "BKM", ACTOR.FINANCE, Number(open.sisa_piutang), TANGGAL);
  const bayar = await qa(
    db,
    `insert into public.pembayaran
       (dokumen_id,nomor,pelanggan_id,tanggal,nominal,metode,nomor_referensi,status,created_by,updated_by)
     values ($1,$2,$3,$4,$5,'Transfer','SIAP-DEMO-STATUS-BKM','DICATAT',$6,$6) returning id`,
    [dok.id, dok.nomor, open.pelanggan_id, TANGGAL, open.sisa_piutang, ACTOR.FINANCE],
  );
  await pindahStatus(db, dok.id, "DIBATALKAN", "BATAL", ACTOR.ACCOUNTING, "Penerimaan dibatalkan sebelum verifikasi");
  await db.query(
    `update public.pembayaran set status='DIBATALKAN',alasan_batal='Penerimaan dibatalkan sebelum verifikasi',
     dibatalkan_oleh=$2,dibatalkan_at=now(),updated_by=$2 where id=$1`,
    [bayar.id, ACTOR.ACCOUNTING],
  );
  return bayar.id;
}

try {
  await mulaiTransaksi(db, "siap-demo-procurement-statuses-v1");
  const sudah = await qa(db, "select count(*)::int n from public.pemasok where nama=$1", [SUPPLIER_NAME]);
  if (sudah.n > 0) {
    process.stdout.write("[seed:procurement-status] Status demo Pengeluaran sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }

  const { supplierId, bankId } = await master();

  // PR statuses that the existing chains do not show.
  const prRevisi = await buatPr(10, "PR contoh revisi");
  await pindahStatus(db, prRevisi.id, "REVISI", "REVISI", ACTOR.PEMBELIAN, "Spesifikasi bahan perlu diperbaiki");

  const prSetuju = await buatPr(10, "PR contoh disetujui");
  await periksa(prSetuju);
  await setujui(prSetuju);

  const prTolak = await buatPr(10, "PR contoh ditolak");
  await periksa(prTolak);
  await rpc(db, "tolak_dokumen", ["uuid", "bigint", "uuid", "text"], [
    prTolak.id,
    await versi(prTolak.id),
    ACTOR.MANAJEMEN,
    "Anggaran belum tersedia",
  ]);

  const prBatal = await buatPr(10, "PR contoh dibatalkan");
  await rpc(db, "batalkan_pr", ["uuid", "bigint", "text", "uuid"], [
    prBatal.id,
    await versi(prBatal.id),
    "Kebutuhan dibatalkan",
    ACTOR.GUDANG,
  ]);

  const prPemasok = await buatPr(10, "PR contoh pemasok ditetapkan");
  await periksa(prPemasok);
  await setujui(prPemasok);
  await tetapkanPemasok(prPemasok, supplierId);

  // PO DITERBITKAN + DITERIMA_SEBAGIAN + Penerimaan DITERIMA.
  const prPo = await buatPr(10, "PO contoh diterbitkan");
  await periksa(prPo);
  await setujui(prPo);
  await tetapkanPemasok(prPo, supplierId);
  const poTerbit = await terbitkanPo(prPo, 10);
  const terimaPertama = await terima(poTerbit, 5, "SEBAGIAN");

  // A second partial receipt is cancelled; the first receipt remains, so the
  // PO is still coherently DITERIMA_SEBAGIAN.
  const terimaKedua = await terima(poTerbit, 3, "SEBAGIAN");
  await rpc(db, "batalkan_penerimaan", ["uuid", "bigint", "text", "uuid"], [
    terimaKedua.id,
    await versi(terimaKedua.id),
    "Dokumen penerimaan salah input",
    ACTOR.GUDANG,
  ]);
  pastikan((await dokumen(db, terimaPertama.id)).status === "DITERIMA", "Penerimaan pertama harus tetap DITERIMA.");

  // PO DIBATALKAN.
  const prPoBatal = await buatPr(2, "PO contoh dibatalkan");
  await periksa(prPoBatal);
  await setujui(prPoBatal);
  await tetapkanPemasok(prPoBatal, supplierId);
  const poBatal = await terbitkanPo(prPoBatal, 2);
  await rpc(db, "batalkan_po", ["uuid", "bigint", "text", "uuid"], [
    poBatal.id,
    await versi(poBatal.id),
    "Pemasok tidak dapat memenuhi jadwal",
    ACTOR.PEMBELIAN,
  ]);

  // Invoice LUNAS.
  const prLunas = await buatPr(5, "Invoice lunas");
  await periksa(prLunas);
  await setujui(prLunas);
  await tetapkanPemasok(prLunas, supplierId);
  const poLunas = await terbitkanPo(prLunas, 5);
  const terimaLunas = await terima(poLunas, 5, "PENUH");
  await qc(terimaLunas, 5);
  const invoiceLunas = await fakturPemasok(terimaLunas, 5, supplierId);
  await sahkan(invoiceLunas);
  await bayarPenuh(invoiceLunas, bankId);
  pastikan((await dokumen(db, invoiceLunas.id)).status === "LUNAS", "Invoice harus LUNAS setelah dibayar penuh.");

  // Invoice DIBATALKAN.
  const prInvBatal = await buatPr(3, "Invoice dibatalkan");
  await periksa(prInvBatal);
  await setujui(prInvBatal);
  await tetapkanPemasok(prInvBatal, supplierId);
  const poInvBatal = await terbitkanPo(prInvBatal, 3);
  const terimaInvBatal = await terima(poInvBatal, 3, "PENUH");
  await qc(terimaInvBatal, 3);
  const invoiceBatal = await fakturPemasok(terimaInvBatal, 3, supplierId);
  await rpc(db, "batalkan_invoice_pemasok", ["uuid", "bigint", "text", "uuid"], [
    invoiceBatal.id,
    await versi(invoiceBatal.id),
    "Nomor invoice pemasok salah",
    ACTOR.ACCOUNTING,
  ]);

  // Retur pemasok DIBATALKAN after a failed QC.
  const prRetur = await buatPr(3, "Retur pemasok dibatalkan");
  await periksa(prRetur);
  await setujui(prRetur);
  await tetapkanPemasok(prRetur, supplierId);
  const poRetur = await terbitkanPo(prRetur, 3);
  const terimaRetur = await terima(poRetur, 3, "PENUH");
  await qc(terimaRetur, 0);
  await returGagal(terimaRetur, supplierId);

  // Pembayaran pemasok DIBATALKAN. This chain starts from TERCATAT and ends
  // with a cancelled payment; the invoice returns to TERCATAT.
  const prBayarBatal = await buatPr(3, "Pembayaran pemasok dibatalkan");
  await periksa(prBayarBatal);
  await setujui(prBayarBatal);
  await tetapkanPemasok(prBayarBatal, supplierId);
  const poBayarBatal = await terbitkanPo(prBayarBatal, 3);
  const terimaBayarBatal = await terima(poBayarBatal, 3, "PENUH");
  await qc(terimaBayarBatal, 3);
  const invoiceBayarBatal = await fakturPemasok(terimaBayarBatal, 3, supplierId);
  await sahkan(invoiceBayarBatal);
  const paymentBatal = await bayarPenuh(invoiceBayarBatal, bankId);
  await rpc(db, "batalkan_pembayaran_pemasok", ["uuid", "bigint", "text", "uuid"], [
    paymentBatal,
    await versi(paymentBatal),
    "Transfer dibatalkan karena rekening tujuan berubah",
    ACTOR.FINANCE,
  ]);

  await bkmBatal();

  const cekPr = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.permintaan_pembelian p on p.dokumen_id=d.id
     where p.keterangan like 'SIAP DEMO STATUS:%'`,
  );
  const cekPo = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.po p on p.dokumen_id=d.id join public.pemasok s on s.id=p.pemasok_id
     where s.nama=$1`,
    [SUPPLIER_NAME],
  );
  const cekTerima = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.penerimaan p on p.dokumen_id=d.id join public.po o on o.dokumen_id=p.po_id
     join public.pemasok s on s.id=o.pemasok_id where s.nama=$1`,
    [SUPPLIER_NAME],
  );
  const cekInvoice = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.invoice_pemasok i on i.dokumen_id=d.id join public.pemasok s on s.id=i.pemasok_id
     where s.nama=$1`,
    [SUPPLIER_NAME],
  );
  const cekBayar = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.pembayaran_pemasok p on p.dokumen_id=d.id join public.pemasok s on s.id=p.pemasok_id
     where s.nama=$1`,
    [SUPPLIER_NAME],
  );
  pastikan(cekPr.n >= 5, `Status PR demo hanya ${cekPr.n}, diharapkan minimal 5.`);
  pastikan(cekPo.n >= 3, `Status PO demo hanya ${cekPo.n}, diharapkan minimal 3.`);
  pastikan(cekTerima.n >= 2, `Status penerimaan demo hanya ${cekTerima.n}, diharapkan minimal 2.`);
  pastikan(cekInvoice.n >= 2, `Status invoice demo hanya ${cekInvoice.n}, diharapkan minimal 2.`);
  pastikan(cekBayar.n >= 1, `Status pembayaran pemasok demo hanya ${cekBayar.n}, diharapkan minimal 1.`);

  await tutupDatabase(db, dry);
  process.stdout.write(
    `[seed:procurement-status] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: PR revisi/disetujui/ditolak/dibatalkan/pemasok-ditetapkan; PO diterbitkan/diterima-sebagian/dibatalkan; penerimaan diterima/dibatalkan; invoice lunas/dibatalkan; retur dan pembayaran pemasok dibatalkan; BKM dibatalkan.\n`,
  );
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:procurement-status] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
