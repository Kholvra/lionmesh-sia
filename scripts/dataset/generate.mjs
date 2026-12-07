#!/usr/bin/env node
// Build the six-month operational dataset. Run after a clean reset.
// This is the first stage: reference data, realistic master, opening balance.

import { connect, scalar } from "./lib.mjs";
import { seedMaster, seedReference } from "./master.mjs";
import { seedOpening } from "./opening.mjs";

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

  await client.query("commit");

  const counts = await client.query(`
    select
      (select count(*) from public.produk) produk,
      (select count(*) from public.pelanggan) pelanggan,
      (select count(*) from public.pemasok) pemasok,
      (select count(*) from public.karyawan) karyawan,
      (select count(*) from public.bom_versi) bom,
      (select count(*) from public.mutasi_stok) mutasi,
      (select count(*) from public.jurnal) jurnal,
      (select count(*) from public.detail_jurnal) detail_jurnal
  `);

  process.stdout.write(
    `[dataset] selesai — ${JSON.stringify(counts.rows[0])}\n` +
      `[dataset] saldo awal: bahan ${opening.nilaiBahan}, wip ${opening.nilaiWip}, jadi ${opening.nilaiJadi}, ekuitas ${opening.ekuitas}\n`,
  );
} catch (error) {
  await client.query("rollback").catch(() => {});
  process.stderr.write(`[dataset] gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await client.end();
}
