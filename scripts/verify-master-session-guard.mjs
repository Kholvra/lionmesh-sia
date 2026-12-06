#!/usr/bin/env node
// Regression guard for the master-data views that depend on the caller's JWT.
//
// `produk_master` and `pemasok_aman` filter with `is_active_staff()`, which reads
// `auth.uid()` and `is_session_current()`. A service-role request carries no
// user claims, so both views return zero rows; the app must read them with the
// session client. This script proves that contract against a real database and
// fails when a migration changes it.
//
// Runs inside one transaction and rolls back, so it can run against a clean
// database without a seed. Local only: the guard refuses a non-local host.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi master-session hanya boleh berjalan pada database lokal.",
);

const LABEL = "verify-master-session";
const suffix = randomUUID().slice(0, 8);
const userId = randomUUID();
const sessionId = randomUUID();
const client = new Client({ connectionString: DB_URL });
const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });

async function setClaims(claims) {
  await client.query(
    "select set_config('request.jwt.claims', $1, true)",
    [claims ? JSON.stringify(claims) : ""],
  );
}

async function countAs(table, role) {
  if (role === "authenticated") {
    await setClaims({
      sub: userId,
      session_id: sessionId,
      role: "authenticated",
    });
  } else {
    await setClaims(null);
  }

  await client.query(`set local role ${role}`);
  try {
    const { rows } = await client.query(
      `select count(*)::int as jumlah from public.${table}`,
    );
    return rows[0].jumlah;
  } finally {
    await client.query("reset role");
    await setClaims(null);
  }
}

async function insertFixtures() {
  const satuan = await client.query(
    `insert into public.satuan (kode, nama)
     values ($1, $2) returning id`,
    [`UJI-SATUAN-${suffix}`, `Satuan uji ${suffix}`],
  );
  const gudang = await client.query(
    `insert into public.gudang (kode, nama)
     values ($1, $2) returning id`,
    [`UJI-GUDANG-${suffix}`, `Gudang uji ${suffix}`],
  );
  const produk = await client.query(
    `insert into public.produk (kode, nama, satuan_dasar_id, tipe)
     values ($1, $2, $3, 'bahan') returning id`,
    [`UJI-PRODUK-${suffix}`, `Produk uji ${suffix}`, satuan.rows[0].id],
  );
  const pemasok = await client.query(
    `insert into public.pemasok (nama, termin_hari)
     values ($1, 30) returning id`,
    [`Pemasok uji ${suffix}`],
  );

  // auth.users only requires id; the profile is upserted in case a trigger
  // already created one.
  await client.query("insert into auth.users (id) values ($1)", [userId]);
  await client.query(
    `insert into public.profiles (id, display_name, peran, aktif)
     values ($1, $2, 'Gudang', true)
     on conflict (id) do update
       set peran = excluded.peran, aktif = true`,
    [userId, `Uji master session ${suffix}`],
  );
  await client.query(
    `insert into auth.sessions (id, user_id, created_at, updated_at)
     values ($1, $2, now(), now())`,
    [sessionId, userId],
  );

  return {
    gudangId: gudang.rows[0].id,
    produkId: produk.rows[0].id,
    pemasokId: pemasok.rows[0].id,
    satuanId: satuan.rows[0].id,
  };
}

try {
  await client.connect();
  await client.query("begin");
  await insertFixtures();

  const sesi = {
    gudang: await countAs("gudang", "authenticated"),
    pemasok_aman: await countAs("pemasok_aman", "authenticated"),
    produk_master: await countAs("produk_master", "authenticated"),
    satuan: await countAs("satuan", "authenticated"),
  };
  const layanan = {
    gudang: await countAs("gudang", "service_role"),
    pemasok_aman: await countAs("pemasok_aman", "service_role"),
    produk_master: await countAs("produk_master", "service_role"),
    satuan: await countAs("satuan", "service_role"),
  };

  assert.ok(sesi.produk_master > 0, "produk_master harus terlihat oleh sesi staf");
  assert.ok(sesi.pemasok_aman > 0, "pemasok_aman harus terlihat oleh sesi staf");
  assert.ok(sesi.satuan > 0, "tabel satuan harus terlihat oleh sesi staf");
  assert.ok(sesi.gudang > 0, "tabel gudang harus terlihat oleh sesi staf");

  assert.equal(
    layanan.produk_master,
    0,
    "produk_master tidak boleh terlihat tanpa JWT pengguna",
  );
  assert.equal(
    layanan.pemasok_aman,
    0,
    "pemasok_aman tidak boleh terlihat tanpa JWT pengguna",
  );
  assert.ok(
    layanan.satuan > 0,
    "tabel satuan tetap terlihat lewat service role; hanya view yang memfilter sesi",
  );
  assert.ok(
    layanan.gudang > 0,
    "tabel gudang tetap terlihat lewat service role; hanya view yang memfilter sesi",
  );

  laporan.pass(
    "M01",
    "produk_master memakai sesi staf",
    `${sesi.produk_master} baris dengan JWT, ${layanan.produk_master} tanpa JWT`,
  );
  laporan.pass(
    "M02",
    "pemasok_aman memakai sesi staf",
    `${sesi.pemasok_aman} baris dengan JWT, ${layanan.pemasok_aman} tanpa JWT`,
  );
  laporan.pass(
    "M03",
    "tabel dasar tidak memfilter sesi",
    `satuan ${sesi.satuan}/${layanan.satuan}, gudang ${sesi.gudang}/${layanan.gudang}`,
  );
} catch (error) {
  console.error(
    `\n[${LABEL}] GAGAL: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
} finally {
  await client.query("rollback").catch(() => {});
  await client.end().catch(() => {});
}
