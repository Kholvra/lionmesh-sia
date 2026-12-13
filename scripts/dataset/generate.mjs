#!/usr/bin/env node
// Build the six-month operational dataset. Run after a clean reset.

import { connect, scalar } from "./lib.mjs";
import { AS_OF, PERIODE } from "./config.mjs";
import { seedMaster, seedReference } from "./master.mjs";
import { seedOpening } from "./opening.mjs";
import { makeContext, loadStock, flushStock } from "./docs.mjs";
import { runProcurement, runProduction } from "./supply.mjs";
import { runSales } from "./sales.mjs";
import { runPayroll } from "./payroll.mjs";
import { runQueue } from "./queue.mjs";
import { runSalesReturns, runSupplierReturns, runBank } from "./extras.mjs";
import { verifyDataset } from "./verify.mjs";
import { clampTimeline } from "./timeline.mjs";
import { uploadBuktiTransfer } from "./storage.mjs";

const PASSWORD = process.env.FND_TEST_PASSWORD ?? "lionmesh-dev-2026";

const client = await connect();

try {
  const meta = await scalar(client, "select to_regclass('public._seed_meta')");
  if (meta) {
    const rows = await scalar(client, "select count(*)::int from public._seed_meta");
    if (rows > 0) {
      throw new Error("Database sudah berisi dataset. Jalankan `pnpm db:reset` dulu.");
    }
  }

  await client.query("begin");
  await client.query("select set_config('lionmesh.test_password', $1, true)", [PASSWORD]);

  process.stdout.write("[dataset] reference\n");
  await seedReference(client);

  process.stdout.write("[dataset] master\n");
  const master = await seedMaster(client);

  process.stdout.write("[dataset] saldo awal\n");
  const opening = await seedOpening(client, master);

  const accounts = new Map(
    (await client.query("select id, peran from public.akun")).rows.map((row) => [row.peran, row.id]),
  );
  const ctx = makeContext(client, { ...master, accounts });
  await loadStock(ctx);

  for (const [index, month] of PERIODE.entries()) {
    process.stdout.write(`[dataset] ${month} pengadaan\n`);
    await runProcurement(ctx, month, index);
    process.stdout.write(`[dataset] ${month} produksi\n`);
    await runProduction(ctx, month, index);
    process.stdout.write(`[dataset] ${month} penjualan\n`);
    await runSales(ctx, month, index);
    await flushStock(ctx);
    if (month !== "2026-12") {
      await client.query(
        "update public.periode_akuntansi set status = 'kunci', updated_at = now() where tahun = 2026 and bulan = $1",
        [Number(month.slice(5, 7))],
      );
    }
  }

  process.stdout.write("[dataset] retur\n");
  await runSalesReturns(ctx);
  await runSupplierReturns(ctx);
  await flushStock(ctx);

  process.stdout.write("[dataset] rekonsiliasi bank\n");
  await runBank(ctx);

  process.stdout.write("[dataset] payroll\n");
  await runPayroll(ctx, PERIODE.slice(0, 6));

  process.stdout.write("[dataset] antrean Desember\n");
  await runQueue(ctx);

  const timeline = await clampTimeline(client, AS_OF);
  process.stdout.write(
    `[dataset] timeline <= ${AS_OF}: ${timeline.mutasi} mutasi, ${timeline.dokumen} dokumen digeser\n`,
  );

  const counters = [...ctx.counters.entries()].map(([key, value]) => {
    const [tipe, month] = key.split("|");
    return { tipe, periode: `${month}-01`, value };
  });
  for (const counter of counters) {
    await client.query(
      `insert into public.dokumen_counter (tipe, periode, urut_terakhir, created_at, updated_at)
       values ($1, $2, $3, now(), now())
       on conflict (tipe, periode) do update set urut_terakhir = excluded.urut_terakhir, updated_at = now()`,
      [counter.tipe, counter.periode, counter.value],
    );
  }

  const verification = await verifyDataset(client);
  if (verification.failures.length) {
    throw new Error(`verifikasi dataset gagal: ${verification.failures.join("; ")}`);
  }

  await client.query("commit");

  process.stdout.write("[dataset] lampiran\n");
  const upload = await uploadBuktiTransfer(client).catch((error) => ({
    uploaded: 0,
    total: 0,
    failed: [error.message],
  }));

  const counts = await client.query(`
    select
      (select count(*) from public.produk) produk,
      (select count(*) from public.pelanggan) pelanggan,
      (select count(*) from public.pemasok) pemasok,
      (select count(*) from public.karyawan) karyawan,
      (select count(*) from public.dokumen) dokumen,
      (select count(*) from public.riwayat_status) riwayat,
      (select count(*) from public.pesanan) pesanan,
      (select count(*) from public.pengiriman) pengiriman,
      (select count(*) from public.faktur) faktur,
      (select count(*) from public.pembayaran) pembayaran,
      (select count(*) from public.perintah_produksi) spk,
      (select count(*) from public.hasil_produksi) hasil,
      (select count(*) from public.quality_check) qc,
      (select count(*) from public.mutasi_stok) mutasi,
      (select count(*) from public.jurnal) jurnal,
      (select count(*) from public.detail_jurnal) detail_jurnal
  `);

  process.stdout.write(
    `[dataset] selesai — ${JSON.stringify(counts.rows[0])}\n` +
      `[dataset] lampiran ${upload.uploaded}/${upload.total}` +
      (upload.failed.length ? ` (gagal: ${upload.failed[0]})` : "") +
      `\n` +
      `[dataset] saldo awal: bahan ${opening.nilaiBahan}, wip ${opening.nilaiWip}, jadi ${opening.nilaiJadi}, ekuitas ${opening.ekuitas}\n`,
  );
} catch (error) {
  await client.query("rollback").catch(() => {});
  process.stderr.write(`[dataset] gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await client.end();
}
