#!/usr/bin/env node
// Separate route smoke check. Not part of the seed gate.
// Usage: start `pnpm dev`, then run `node scripts/dataset/verify-ui.mjs`.

import { execFileSync } from "node:child_process";
import { masukSesi } from "../lib/session-login.mjs";
import { buatVerifikasiUi } from "../lib/ui-verify.mjs";

const BASE = process.env.SIAP_BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.FND_TEST_PASSWORD ?? "lionmesh-dev-2026";
const FORBIDDEN = [
  "Layanan belum tersedia",
  "Terjadi kesalahan",
  "Application error",
  "This page could not be found",
];

function stackEnv() {
  const output = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
    encoding: "utf8",
  });
  const read = (name) => output.match(new RegExp(`^${name}="([^"]+)"$`, "m"))?.[1];
  return { url: read("API_URL"), key: read("PUBLISHABLE_KEY") };
}

const { url, key } = stackEnv();
if (!url || !key) {
  process.stderr.write("[verify:ui] Supabase lokal tidak tersedia.\n");
  process.exit(1);
}
const ui = buatVerifikasiUi(BASE);

const CHECKS = [
  ["dashboard", "accounting", "/", ["Lionmesh"]],
  ["piutang", "accounting", "/pendapatan/piutang", ["Piutang"]],
  ["laporan penjualan", "accounting", "/pendapatan/laporan/penjualan", ["Penjualan"]],
  ["invoice pemasok", "accounting", "/pengeluaran/invoice-pemasok", ["Invoice"]],
  ["payroll", "hr", "/penggajian/payroll", ["gaji"]],
  ["laporan produksi", "produksi", "/produksi/laporan", ["Produksi"]],
];

const failures = [];
for (const [label, role, path, markers] of CHECKS) {
  try {
    const { cookie } = await masukSesi({
      url,
      key,
      email: `${role}@lionmesh.test`,
      password: PASSWORD,
      pesanGagal: `login ${role} gagal`,
    });
    const page = await ui.ambil(cookie, path);
    if (page.status !== 200) throw new Error(`HTTP ${page.status}`);
    for (const text of FORBIDDEN) {
      if (page.teks.includes(text)) throw new Error(`teks error "${text}"`);
    }
    const missing = markers.filter((marker) => !page.teks.includes(marker));
    if (missing.length) throw new Error(`penanda tidak ada: ${missing.join(", ")}`);
    process.stdout.write(`PASS ${label} (${path})\n`);
  } catch (error) {
    failures.push(`${label}: ${error.message}`);
    process.stdout.write(`FAIL ${label}: ${error.message}\n`);
  }
}

if (failures.length) {
  process.stderr.write(`[verify:ui] ${failures.length} rute gagal\n`);
  process.exitCode = 1;
} else {
  process.stdout.write("[verify:ui] semua rute lulus\n");
}
