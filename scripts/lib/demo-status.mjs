import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./db-url.mjs";
import { validasiLokal } from "./local-host.mjs";

export const ACTOR = {
  PENJUALAN: "f0080000-0000-4000-8100-000000000001",
  PENGIRIMAN: "f0080000-0000-4000-8100-000000000002",
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  QC: "f0080000-0000-4000-8100-000000000005",
  PRODUKSI: "f0080000-0000-4000-8100-000000000006",
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
  FINANCE: "f0080000-0000-4000-8100-000000000008",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
  DIREKSI: "f0080000-0000-4000-8100-000000000010",
  HR: "f0080000-0000-4000-8100-000000000011",
  SUPERVISOR: "f0080000-0000-4000-8100-000000000012",
};

export const GUDANG_UTAMA = "f0080000-0000-4000-8000-000000000002";
export const SATUAN = "f0080000-0000-4000-8000-000000000001";

export async function bukaDatabase() {
  validasiLokal(DB_URL, "Seed demo status hanya untuk database lokal.");
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  return db;
}

export async function mulaiTransaksi(db, kunci) {
  await db.query("begin");
  await db.query("select pg_advisory_xact_lock(hashtext($1))", [kunci]);
}

export async function q(db, sql, params = []) {
  return (await db.query(sql, params)).rows;
}

export async function qa(db, sql, params = []) {
  return (await q(db, sql, params))[0] ?? null;
}

export async function rpc(db, fn, types, args) {
  const values = args.map((arg, index) => {
    const tipe = String(types[index] ?? "").toLowerCase();
    return (tipe === "json" || tipe === "jsonb") && arg !== null && typeof arg === "object"
      ? JSON.stringify(arg)
      : arg;
  });
  const placeholders = args.map((_, index) => `$${index + 1}::${types[index]}`).join(", ");
  return (await qa(db, `select public.${fn}(${placeholders}) as hasil`, values)).hasil;
}

export async function buatDokumen(db, tipe, aktor, nominal, tanggal) {
  const hasil = await rpc(
    db,
    "buat_dokumen",
    ["text", "uuid", "numeric", "date"],
    [tipe, aktor, nominal, tanggal],
  );
  return hasil.dokumen;
}

export async function dokumen(db, id) {
  return qa(db, "select id,nomor,status,versi,tipe,pembuat_id from public.dokumen where id=$1", [id]);
}

export async function pindahStatus(db, dokumenId, ke, aksi, aktor, alasan = null) {
  const current = await dokumen(db, dokumenId);
  if (!current) throw new Error(`Dokumen ${dokumenId} tidak ditemukan.`);
  return rpc(
    db,
    "pindah_status_dokumen",
    ["uuid", "bigint", "text", "text", "uuid", "text", "boolean", "boolean"],
    [dokumenId, current.versi, ke, aksi, aktor, alasan, false, false],
  );
}

export async function postJurnal(db, { tanggal, tipe, id, nomor, pemicu, baris, aktor }) {
  const hasil = await rpc(
    db,
    "post_journal",
    ["timestamptz", "text", "uuid", "text", "text", "jsonb", "text", "uuid", "uuid"],
    [tanggal, tipe, id, nomor, pemicu, baris, "IDR", aktor, null],
  );
  if (!hasil?.jurnal_id) throw new Error(`post_journal ${tipe}/${pemicu} gagal.`);
  return hasil;
}

export async function catatMutasi(db, args) {
  return rpc(
    db,
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [
      args.produkId,
      args.gudangId,
      args.tanggal,
      args.jenis,
      args.qty,
      args.harga ?? null,
      args.sumberTipe,
      args.sumberId ?? randomUUID(),
      args.keterangan ?? null,
      args.aktor,
    ],
  );
}

export async function asActor(db, aktor, fn) {
  const session = randomUUID();
  await db.query(
    "insert into auth.sessions (id,user_id,created_at,updated_at) values ($1,$2,now(),now())",
    [session, aktor],
  );
  await db.query(
    "select set_config('request.jwt.claims',$1,true), set_config('request.jwt.claim.sub',$2,true), set_config('request.jwt.claim.role','authenticated',true)",
    [JSON.stringify({ sub: aktor, session_id: session, role: "authenticated" }), aktor],
  );
  await db.query("set local role authenticated");
  try {
    return await fn();
  } finally {
    await db.query("reset role");
    await db.query(
      "select set_config('request.jwt.claims','',true), set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claim.role','',true)",
    );
    await db.query("delete from auth.sessions where id=$1", [session]);
  }
}

export async function pastikan(condition, message) {
  if (!condition) throw new Error(message);
}

export async function tutupDatabase(db, dry) {
  await db.query(dry ? "rollback" : "commit");
  await db.end();
}
