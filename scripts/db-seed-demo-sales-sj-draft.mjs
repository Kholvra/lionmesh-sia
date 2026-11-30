#!/usr/bin/env node
// A draft shipment is the only reachable SJ status still absent after the
// coverage chains (cancelled shipments pass through DRAFT but end DIBATALKAN).
import {
  ACTOR,
  GUDANG_UTAMA,
  buatDokumen,
  bukaDatabase,
  dokumen,
  mulaiTransaksi,
  pastikan,
  qa,
  tutupDatabase,
} from "./lib/demo-status.mjs";

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();

try {
  await mulaiTransaksi(db, "siap-demo-sales-sj-draft-v1");
  const existing = await qa(
    db,
    `select 1 from public.pengiriman p join public.pesanan s on s.id=p.pesanan_id
     join public.pelanggan c on c.id=s.pelanggan_id
     where c.kode_pelanggan like 'SIAP-DEMO-STATUS-%' and p.status='DRAFT' limit 1`,
  );
  if (existing) {
    process.stdout.write("[seed:sj-draft] Contoh SJ DRAFT sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }
  const order = await qa(
    db,
    `select s.id,s.dokumen_id,s.status,si.id item_id,si.produk_id,si.qty::text
     from public.pesanan s
     join public.pesanan_item si on si.pesanan_id=s.id
     join public.pelanggan c on c.id=s.pelanggan_id
     where c.kode_pelanggan='SIAP-DEMO-STATUS-PLG' and s.status='SIAP_KIRIM'
     order by s.created_at limit 1`,
  );
  pastikan(order, "Pesanan SIAP_KIRIM untuk contoh SJ DRAFT tidak ditemukan.");
  pastikan((await dokumen(db, order.dokumen_id)).status === "SIAP_KIRIM", "Pesanan contoh harus SIAP_KIRIM.");
  const dok = await buatDokumen(db, "SJ", ACTOR.PENGIRIMAN, null, "2026-11-30");
  const sj = await qa(
    db,
    `insert into public.pengiriman (dokumen_id,nomor,pesanan_id,tanggal_pengiriman,status,created_by,updated_by)
     values ($1,$2,$3,'2026-11-30','DRAFT',$4,$4) returning id`,
    [dok.id, dok.nomor, order.id, ACTOR.PENGIRIMAN],
  );
  await db.query(
    "insert into public.pengiriman_item (pengiriman_id,pesanan_item_id,produk_id,gudang_id,qty) values ($1,$2,$3,$4,$5)",
    [sj.id, order.item_id, order.produk_id, GUDANG_UTAMA, order.qty],
  );
  pastikan((await dokumen(db, dok.id)).status === "DRAFT", "SJ contoh harus DRAFT.");
  await tutupDatabase(db, dry);
  process.stdout.write(`[seed:sj-draft] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: SJ DRAFT.\n`);
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:sj-draft] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
