#!/usr/bin/env node
// The procurement coverage chain turns every PO into a later state. Keep one
// PO at DITERBITKAN so the list/detail UI has an example of that status.
import {
  ACTOR,
  GUDANG_UTAMA,
  SATUAN,
  bukaDatabase,
  dokumen,
  mulaiTransaksi,
  pastikan,
  qa,
  rpc,
  tutupDatabase,
} from "./lib/demo-status.mjs";

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();
const SUPPLIER_NAME = "SIAP DEMO Status Supplier";
const PRODUK_KODE = "SIAP-DEMO-STATUS-BAHAN";
const MARK = "SIAP DEMO STATUS: PO diterbitkan tetap";

try {
  await mulaiTransaksi(db, "siap-demo-procurement-po-issued-v1");
  const existing = await qa(
    db,
    `select 1 from public.dokumen d join public.po p on p.dokumen_id=d.id
     join public.pemasok s on s.id=p.pemasok_id
     where s.nama=$1 and d.status='DITERBITKAN' limit 1`,
    [SUPPLIER_NAME],
  );
  if (existing) {
    process.stdout.write("[seed:po-issued] Contoh PO DITERBITKAN sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }
  const produk = await qa(db, "select id from public.produk where kode=$1", [PRODUK_KODE]);
  const supplier = await qa(db, "select id from public.pemasok where nama=$1", [SUPPLIER_NAME]);
  pastikan(produk && supplier, "Master status pengadaan belum tersedia.");
  const pr = await rpc(
    db,
    "ajukan_pr",
    ["uuid", "uuid", "date", "jsonb", "text"],
    [
      ACTOR.GUDANG,
      GUDANG_UTAMA,
      "2026-12-10",
      [{ produk_id: produk.id, satuan_id: SATUAN, qty: "2" }],
      MARK,
    ],
  );
  const prId = pr.permintaan_id;
  const item = await qa(db, "select id from public.permintaan_pembelian_item where permintaan_id=$1", [prId]);
  await rpc(db, "periksa_pr", ["uuid", "bigint", "uuid"], [prId, (await dokumen(db, prId)).versi, ACTOR.PEMBELIAN]);
  await rpc(db, "setujui_dokumen", ["uuid", "bigint", "uuid", "text"], [
    prId,
    (await dokumen(db, prId)).versi,
    ACTOR.MANAJEMEN,
    null,
  ]);
  await rpc(db, "simpan_penawaran_harga", ["uuid", "uuid", "uuid", "numeric", "date", "uuid"], [
    prId,
    item.id,
    supplier.id,
    10000,
    "2026-12-01",
    ACTOR.PEMBELIAN,
  ]);
  await rpc(db, "tetapkan_pemasok_pr_dengan_alasan", ["uuid", "bigint", "uuid", "text", "uuid"], [
    prId,
    (await dokumen(db, prId)).versi,
    supplier.id,
    null,
    ACTOR.PEMBELIAN,
  ]);
  await rpc(db, "terbitkan_po", ["uuid", "bigint", "jsonb", "date", "uuid"], [
    prId,
    (await dokumen(db, prId)).versi,
    [{ item_id: item.id, qty: "2" }],
    "2026-12-01",
    ACTOR.PEMBELIAN,
  ]);
  const po = await qa(
    db,
    `select d.status from public.dokumen d join public.po p on p.dokumen_id=d.id
     where p.permintaan_id=$1`,
    [prId],
  );
  pastikan(po.status === "DITERBITKAN", `PO contoh harus DITERBITKAN, bukan ${po.status}`);
  await tutupDatabase(db, dry);
  process.stdout.write(`[seed:po-issued] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: PO DITERBITKAN.\n`);
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:po-issued] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
