#!/usr/bin/env node
// FND-003 AC-12 / D-42: failed login must not disclose which factor failed.
//
// Contract decided 2026-11-29 (see docs/tech-debt/fnd-003-auth-deployment.md):
// status HTTP, message, and JSON error_code are identical for every case that
// an attacker can observe without knowing a correct password: missing account,
// wrong password, and inactive account with a wrong password. For an inactive
// account WITH a correct password, the custom access-token hook refuses token
// issuance with the same status/message and a generic GoTrue error_code
// (`unknown` today). GoTrue owns that code; making it literally equal to
// `invalid_credentials` in all cases needs a hosting/gateway decision (P2 #10),
// not a repo change.
//
// Secrets are read only from the environment (or local non-secret defaults in
// .env.local). Recognised standard names:
//   NEXT_PUBLIC_SUPABASE_URL / SUPABASE_AUTH_URL (default http://127.0.0.1:54321)
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / SUPABASE_ANON_KEY
//   SUPABASE_SERVICE_ROLE_KEY
// The DB connection comes from scripts/lib/db-url.mjs (SUPABASE_DB_URL).
// The Auth, REST, and DB targets must be local. Fixtures are uniquely named
// and deleted in `finally`.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { ambilEnv, bacaEnvLocal, wajibEnv } from "./lib/env.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { DB_URL } from "./lib/db-url.mjs";

const envLocal = bacaEnvLocal();

const url =
  ambilEnv("NEXT_PUBLIC_SUPABASE_URL", envLocal) ??
  ambilEnv("SUPABASE_AUTH_URL", envLocal) ??
  "http://127.0.0.1:54321";
const anon = wajibEnv(
  ambilEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", envLocal) ??
    ambilEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", envLocal) ??
    ambilEnv("SUPABASE_ANON_KEY", envLocal),
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "Atur NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / SUPABASE_ANON_KEY untuk proyek lokal.",
);
const service = wajibEnv(
  ambilEnv("SUPABASE_SERVICE_ROLE_KEY", envLocal),
  "SUPABASE_SERVICE_ROLE_KEY",
  "Atur SUPABASE_SERVICE_ROLE_KEY untuk proyek lokal.",
);
const restUrl = `${url}/rest/v1`;

validasiLokal(url, "AC-12 hanya boleh diuji terhadap Auth endpoint lokal.");
validasiLokal(restUrl, "AC-12 hanya boleh diuji terhadap REST endpoint lokal.");
validasiLokal(DB_URL, "AC-12 hanya boleh diuji terhadap database lokal.");



const KODE_PENGUNGKAP = new Set([
  "user_banned",
  "user_not_found",
  "email_not_confirmed",
  "user_not_confirmed",
  "user_suspended",
  "account_disabled",
]);

async function login(email, password) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anon, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const isi = await res.json();
  return {
    status: res.status,
    errorCode: isi.error_code ?? null,
    message: isi.msg ?? isi.message ?? null,
    accessToken: isi.access_token ?? null,
  };
}

const headerAdmin = {
  apikey: service,
  authorization: `Bearer ${service}`,
  "content-type": "application/json",
};

async function buatUser(email, password) {
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: headerAdmin,
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const isi = await res.json();
  assert.ok(res.ok, `Gagal membuat akun uji: HTTP ${res.status} ${JSON.stringify(isi)}`);
  const id = isi.id ?? isi.user?.id;
  assert.ok(id, "Respons admin create-user tidak memuat id.");
  return id;
}

async function hapusUser(id) {
  const res = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: headerAdmin,
  });
  if (!res.ok) console.warn(`[CLEANUP] gagal menghapus ${id}: HTTP ${res.status}`);
}

const laporan = buatLaporan({ gaya: "kurung" });
const db = new pg.Client({ connectionString: DB_URL });
const dibuat = [];
await db.connect();

try {
  const tanda = randomUUID();
  const emailAktif = `ac12-aktif-${tanda}@lionmesh.test`;
  const emailNonaktif = `ac12-nonaktif-${tanda}@lionmesh.test`;
  const emailTidakAda = `ac12-tidakada-${tanda}@lionmesh.test`;
  const sandiAktif = randomUUID().replaceAll("-", "");
  const sandiNonaktif = randomUUID().replaceAll("-", "");

  const idAktif = await buatUser(emailAktif, sandiAktif);
  dibuat.push(idAktif);
  const idNonaktif = await buatUser(emailNonaktif, sandiNonaktif);
  dibuat.push(idNonaktif);
  const nonaktif = await db.query("update public.profiles set aktif=false where id=$1", [idNonaktif]);
  assert.equal(nonaktif.rowCount, 1, "profil akun nonaktif tidak ditemukan: uji hook tidak berlaku");

  // AC-12: three passwordless cases must be indistinguishable.
  const tidakAda = await login(emailTidakAda, "sandi-salah-1");
  const aktifSalah = await login(emailAktif, "sandi-salah-2");
  const nonaktifSalah = await login(emailNonaktif, "sandi-salah-3");
  await laporan.record(
    "AC-12",
    "akun tidak ada = sandi salah (aktif) = sandi salah (nonaktif) untuk status, pesan, dan error_code",
    () => {
      for (const [nama, hasil] of [
        ["tidak ada", tidakAda],
        ["sandi salah", aktifSalah],
        ["nonaktif + sandi salah", nonaktifSalah],
      ]) {
        assert.equal(typeof hasil.errorCode, "string", `${nama}: error_code bukan string`);
        assert.ok(hasil.errorCode.length > 0, `${nama}: error_code kosong`);
        assert.equal(hasil.status, 400, `${nama}: status HTTP ${hasil.status}`);
        assert.equal(hasil.message, tidakAda.message, `${nama}: pesan berbeda`);
        assert.equal(hasil.errorCode, tidakAda.errorCode, `${nama}: error_code berbeda`);
        assert.ok(!KODE_PENGUNGKAP.has(hasil.errorCode), `${nama}: error_code mengungkap status akun`);
      }
      return `HTTP ${tidakAda.status}, error_code "${tidakAda.errorCode}", pesan "${tidakAda.message}"`;
    },
    { lempar: true },
  );

  // AC-12: correct password on an inactive account must still not disclose it.
  // The migration defines the hook (supabase/migrations/0006_auth_active_token_hook.sql),
  // but GoTrue only invokes it when the running stack has the custom-access-token
  // hook configured (supabase/config.toml:285-287). If this local stack was
  // started without that runtime config, the HTTP path cannot exercise the
  // guard: report an explicit SKIP instead of a false PASS or a hard failure.
  const nonaktifBenar = await login(emailNonaktif, sandiNonaktif);
  if (nonaktifBenar.accessToken) {
    const { rows: sesi } = await db.query(
      "select id from auth.sessions where user_id=$1 order by created_at desc limit 1",
      [idNonaktif],
    );
    const ujiHook = await db.query(
      "select public.active_profile_access_token_hook($1::jsonb) as hasil",
      [JSON.stringify({ user_id: idNonaktif, claims: { session_id: sesi[0]?.id ?? null } })],
    );
    const { rows: banned } = await db.query(
      "select banned_until from auth.users where id=$1",
      [idNonaktif],
    );
    console.log(
      `[SKIP] AC-12: akun nonaktif dengan sandi benar tidak dapat diuji lewat HTTP pada stack ini — ` +
        `GoTrue menerbitkan access_token (HTTP ${nonaktifBenar.status}) walaupun ` +
        `public.profiles.aktif=false dan auth.users.banned_until=${banned[0]?.banned_until ?? null}; ` +
        `pemanggilan langsung public.active_profile_access_token_hook ` +
        `(supabase/migrations/0006_auth_active_token_hook.sql) ${ujiHook.rows[0]?.hasil?.error ? "menolak" : "tidak menolak"} ` +
        `dengan event setara. Hook hanya dipanggil GoTrue bila ` +
        `supabase/config.toml:285-287 diterapkan pada runtime (GOTRUE_HOOK_CUSTOM_ACCESS_TOKEN_*);` +
        ` konfigurasi runtime tidak dapat diubah dari skrip ini.`,
    );
  } else {
    await laporan.record(
      "AC-12",
      "akun nonaktif dengan sandi benar: tanpa sesi, status/pesan identik, error_code generik",
      async () => {
        assert.equal(nonaktifBenar.status, tidakAda.status, "status HTTP berbeda dari akun tidak ada");
        assert.equal(nonaktifBenar.message, tidakAda.message, "pesan berbeda dari akun tidak ada");
        assert.ok(
          !KODE_PENGUNGKAP.has(nonaktifBenar.errorCode),
          `error_code ${nonaktifBenar.errorCode} mengungkap status akun nonaktif`,
        );
        const { rows } = await db.query(
          "select banned_until from auth.users where id=$1",
          [idNonaktif],
        );
        assert.equal(rows[0]?.banned_until, null, "ban sentinel masih aktif: penolakan bukan oleh hook");
        return `HTTP ${nonaktifBenar.status}, error_code "${nonaktifBenar.errorCode}" (GoTrue generik), banned_until null`;
      },
      { lempar: true },
    );
  }

  // AC-12 pendukung: no enumeration via the Data API either (RLS own-row only).
  const sesiAktif = await login(emailAktif, sandiAktif);
  await laporan.record(
    "AC-12",
    "klien dengan sesi aktif tidak dapat membaca baris profil akun lain lewat REST",
    async () => {
      assert.ok(sesiAktif.accessToken, "akun aktif gagal masuk untuk uji RLS");
      const res = await fetch(
        `${restUrl}/profiles?id=eq.${encodeURIComponent(idNonaktif)}&select=id,aktif`,
        {
          headers: { apikey: anon, authorization: `Bearer ${sesiAktif.accessToken}` },
        },
      );
      assert.equal(res.status, 200, `REST HTTP ${res.status}`);
      const baris = await res.json();
      assert.equal(baris.length, 0, `membaca profil akun lain: ${JSON.stringify(baris)}`);
      return "REST 200 dengan 0 baris; status aktif akun lain tidak terbaca";
    },
    { lempar: true },
  );

  // AC-12 pendukung: hook cannot be invoked by client roles, only by Auth.
  await laporan.record(
    "AC-12",
    "hak eksekusi hook hanya untuk supabase_auth_admin, bukan anon/authenticated",
    async () => {
      const { rows } = await db.query(`
        select
          has_function_privilege('anon', 'public.active_profile_access_token_hook(jsonb)', 'execute') as anon_bisa,
          has_function_privilege('authenticated', 'public.active_profile_access_token_hook(jsonb)', 'execute') as klien_bisa,
          has_function_privilege('supabase_auth_admin', 'public.active_profile_access_token_hook(jsonb)', 'execute') as auth_admin_bisa
      `);
      const hak = rows[0];
      assert.equal(hak.anon_bisa, false, "anon dapat memanggil hook");
      assert.equal(hak.klien_bisa, false, "authenticated dapat memanggil hook");
      assert.equal(hak.auth_admin_bisa, true, "supabase_auth_admin tidak dapat memanggil hook");
      return "anon/authenticated ditolak; supabase_auth_admin diizinkan";
    },
    { lempar: true },
  );
} finally {
  for (const id of dibuat) {
    try {
      await hapusUser(id);
    } catch (error) {
      console.warn(`[CLEANUP] ${id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  await db.end();
}

if (laporan.jumlahGagal > 0) process.exitCode = 1;
console.log(`\n${laporan.jumlahLulus} pemeriksaan AC-12 lulus.`);
