#!/usr/bin/env node
// Issue 01 — end-to-end invoice creation through the real server action.
//
// Prasyarat: `pnpm dev` berjalan dengan ISSUE_VERIFY_PROBE=1 dan database lokal
// sudah di-reset + seed. Skrip ini membatalkan satu faktur terbuka yang belum
// dibayar lewat admin client, lalu memanggil createFakturAction lewat sesi
// Accounting. Database sebaiknya di-reset setelah skrip ini.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { masukSesi } from "./lib/session-login.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-01-aksi hanya boleh dijalankan terhadap database lokal.",
);

const APP = process.env.ISSUE_APP_URL ?? "http://localhost:3100";
const API = process.env.ISSUE_API_URL ?? "http://127.0.0.1:54321";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const anon = env
  .match(/^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m)?.[1]
  ?.trim();
assert.ok(anon, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY tidak ditemukan.");

const login = await masukSesi({
  url: API,
  key: anon,
  email: "accounting@lionmesh.test",
  password: "lionmesh-dev-2026",
  pesanGagal: "Gagal masuk sebagai Accounting.",
});

const response = await fetch(`${APP}/api/dev/issue-01`, {
  method: "POST",
  headers: { cookie: login.cookie },
});
const body = await response.json();
assert.equal(response.status, 200, JSON.stringify(body));
assert.equal(body.ok, true, JSON.stringify(body));

const fakturId = body.hasil.data.id;
const client = new Client({ connectionString: DB_URL });
await client.connect();

try {
  const faktur = await client.query(
    `select id, nomor, tanggal_faktur::text, tarif_ppn::text, dpp::text,
            ppn::text, total::text, status
     from public.faktur where id = $1`,
    [fakturId],
  );
  assert.equal(faktur.rows.length, 1);

  const baris = await client.query(
    `select coalesce(sum(dpp), 0)::text as dpp,
            coalesce(sum(ppn), 0)::text as ppn,
            coalesce(sum(total), 0)::text as total
     from public.faktur_item where faktur_id = $1`,
    [fakturId],
  );

  const f = faktur.rows[0];
  const b = baris.rows[0];
  assert.equal(f.status, "DRAFT");
  assert.equal(Number(f.tarif_ppn), 0.11);
  assert.equal(Number(f.dpp), Number(b.dpp));
  assert.equal(Number(f.ppn), Number(b.ppn));
  assert.equal(Number(f.total), Number(b.total));
  assert.ok(Math.abs(Number(f.ppn) - Number(f.dpp) * Number(f.tarif_ppn)) < 0.01);

  const lama = await client.query(
    "select status from public.faktur where nomor = $1",
    [body.fakturLama],
  );
  assert.equal(lama.rows[0]?.status, "DIBATALKAN");

  console.log(
    `[PASS] faktur ${f.nomor} dibuat lewat aksi: tarif ${f.tarif_ppn}, DPP ${f.dpp}, PPN ${f.ppn}`,
  );
  console.log("[PASS] header = penjumlahan baris dan PPN = DPP x tarif");
  console.log("[PASS] faktur lama yang dibatalkan untuk uji tercatat DIBATALKAN");
  console.log("[dataset] verifikasi aksi issue 01 lulus");
} finally {
  await client.end();
}
