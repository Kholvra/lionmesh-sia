#!/usr/bin/env node
// PG-012 acceptance checks against the running dev stack.
// Usage: `pnpm dev` (local Supabase), then `node scripts/dataset/verify-ui-pg012.mjs`.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

import { masukSesi } from "../lib/session-login.mjs";
import { buatVerifikasiUi } from "../lib/ui-verify.mjs";

const BASE = process.env.SIAP_BASE_URL ?? "http://localhost:3001";
const PASSWORD = process.env.FND_TEST_PASSWORD ?? "lionmesh-dev-2026";
// Streamed HTML always carries the parent loading fallback, so "Memuat halaman"
// is not an error marker here; the positive assertions below carry the proof.
const FORBIDDEN = [
  "Layanan belum tersedia",
  "Terjadi kesalahan",
  "Application error",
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
  process.stderr.write("[verify:pg012] Supabase lokal tidak tersedia.\n");
  process.exit(1);
}
const ui = buatVerifikasiUi(BASE);

const sesi = async (peran) =>
  (
    await masukSesi({
      url,
      key,
      email: `${peran}@lionmesh.test`,
      password: PASSWORD,
      pesanGagal: `login ${peran} gagal`,
    })
  ).cookie;

function tegas(teks, potongan, label) {
  assert.ok(teks.includes(potongan), `${label}: tidak menemukan teks "${potongan}"`);
}

// The shell always lists every cycle in the sidebar, so scope content checks to
// the table body instead of the whole page text.
function teksTabel(html) {
  const tabel = (html.match(/<table[\s\S]*?<\/table>/i) ?? [""])[0];
  return tabel
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bersih(teks, label) {
  for (const text of FORBIDDEN) {
    assert.ok(!teks.includes(text), `${label}: muncul teks error "${text}"`);
  }
}

const hasil = [];
async function cek(label, fn) {
  try {
    await fn();
    hasil.push(`PASS ${label}`);
  } catch (error) {
    hasil.push(`FAIL ${label}: ${error.message}`);
  }
}

const cookieAccounting = await sesi("accounting");
const cookieKaryawan = await sesi("karyawan");

// AC-01 / AC-02: list only carries the Pengeluaran sources, filters narrow it.
await cek("AC-01 daftar hanya memuat sumber pengeluaran", async () => {
  const page = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal");
  assert.equal(page.status, 200, `HTTP ${page.status}`);
  bersih(page.teks, "daftar");
  tegas(page.teks, "Daftar jurnal pengeluaran", "daftar");
  for (const kolom of ["Tanggal", "Sumber", "Nomor Transaksi Asal", "Pemicu", "Total Debit", "Total Kredit"]) {
    tegas(page.teks, kolom, "kolom daftar");
  }
  const baris = teksTabel(page.html);
  for (const sumber of ["Penerimaan barang", "Invoice pemasok", "Pembayaran pemasok"]) {
    tegas(baris, sumber, "sumber daftar");
  }
  for (const asing of ["Jurnal penjualan", "Payroll", "Perintah produksi"]) {
    assert.ok(!baris.includes(asing), `daftar: tabel memuat sumber siklus lain "${asing}"`);
  }
});

await cek("AC-02 filter sumber mempersempit daftar", async () => {
  const semua = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal");
  const invoice = await ui.ambil(
    cookieAccounting,
    "/pengeluaran/jurnal?sumber=INVOICE_PEMASOK",
  );
  assert.equal(invoice.status, 200, `HTTP ${invoice.status}`);
  const jml = (teks) => Number((teks.match(/(\d+) jurnal/) ?? [])[1] ?? -1);
  assert.ok(jml(invoice.teks) > 0, "filter: hasil kosong");
  assert.ok(
    jml(invoice.teks) < jml(semua.teks),
    `filter: ${jml(invoice.teks)} tidak lebih kecil dari ${jml(semua.teks)}`,
  );
});

// AC-03 / AC-04 / AC-05: detail shows account rows and the totals agree.
let idJurnal = null;
await cek("AC-03 detail menampilkan akun, peran, debit, kredit", async () => {
  const daftar = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal");
  idJurnal = (daftar.html.match(/href="\/pengeluaran\/jurnal\/([0-9a-f-]{36})"/) ?? [])[1];
  assert.ok(idJurnal, "detail: tidak menemukan tautan jurnal di daftar");
  const page = await ui.ambil(cookieAccounting, `/pengeluaran/jurnal/${idJurnal}`);
  assert.equal(page.status, 200, `HTTP ${page.status}`);
  bersih(page.teks, "detail");
  for (const potongan of ["Baris Jurnal", "Akun", "Peran Akun", "Debit", "Kredit"]) {
    tegas(page.teks, potongan, "detail");
  }
});

await cek("AC-04 total debit sama dengan total kredit", async () => {
  const page = await ui.ambil(cookieAccounting, `/pengeluaran/jurnal/${idJurnal}`);
  const total = [...page.teks.matchAll(/Total (?:debit|kredit)\s*(Rp [\d.]+,\d{2})/gi)].map(
    (m) => m[1],
  );
  assert.equal(total.length, 2, `detail: total terbaca ${total.length}, bukan 2`);
  assert.equal(total[0], total[1], `detail: debit ${total[0]} != kredit ${total[1]}`);
});

await cek("AC-05 nomor transaksi asal menuju dokumen sumber yang benar", async () => {
  const daftar = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal");
  const pasangan = [
    ["PENERIMAAN_BARANG/", /href="\/pengeluaran\/penerimaan\?penerimaan=[0-9a-f-]{36}"/],
    ["INVOICE_PEMASOK/", /href="\/pengeluaran\/invoice-pemasok\?invoice=[0-9a-f-]{36}"/],
    ["PEMBAYARAN_PEMASOK/", /href="\/pengeluaran\/pembayaran\?bayar=[0-9a-f-]{36}"/],
  ];
  for (const [awalan, pola] of pasangan) {
    if (!daftar.html.includes(awalan)) continue;
    const id = (daftar.html.match(
      new RegExp(`href="\\/pengeluaran\\/jurnal\\/([0-9a-f-]{36})"[^>]*>\\s*${awalan}`),
    ) ?? [])[1];
    assert.ok(id, `tautan sumber: tidak menemukan jurnal ${awalan} di daftar`);
    const detail = await ui.ambil(cookieAccounting, `/pengeluaran/jurnal/${id}`);
    assert.ok(pola.test(detail.html), `tautan sumber: ${awalan} tidak menuju dokumen sumbernya`);
  }
});

await cek("AC-09 daftar kosong memakai empty state", async () => {
  const page = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal?q=zzz-tidak-ada");
  assert.equal(page.status, 200, `HTTP ${page.status}`);
  tegas(page.teks, "Tidak ada jurnal", "empty state");
});

await cek("AC-10 id tidak valid menghasilkan not found", async () => {
  let page = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal/bukan-uuid?cek=1");
  if (!page.teks.includes("Jurnal tidak ditemukan")) {
    // Next dev can serve a stale RSC payload right after a route edit; retry once.
    await new Promise((selesai) => setTimeout(selesai, 1500));
    page = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal/bukan-uuid?cek=2");
  }
  // The not-found boundary resolves after the shell, so Next streams it inside
  // the RSC payload; check the raw response, not the tag-stripped text.
  tegas(page.html, "Jurnal tidak ditemukan", "not found");
  assert.ok(
    !teksTabel(page.html).includes("Baris Jurnal"),
    "not found: halaman masih merender tabel jurnal",
  );
});

await cek("AC-07 peran tanpa izin ditolak sebelum query", async () => {
  for (const path of ["/pengeluaran/jurnal", `/pengeluaran/jurnal/${idJurnal}`]) {
    const page = await ui.ambil(cookieKaryawan, path);
    tegas(page.teks, "tidak berwenang", `tanpa izin ${path}`);
  }
});

// AC-08: read-only screen; no write path is reachable from the page.
await cek("AC-08 halaman tidak menawarkan aksi tulis", async () => {
  const daftar = await ui.ambil(cookieAccounting, "/pengeluaran/jurnal");
  const detail = await ui.ambil(cookieAccounting, `/pengeluaran/jurnal/${idJurnal}`);
  for (const [label, page] of [["daftar", daftar], ["detail", detail]]) {
    assert.ok(
      !/<form[^>]+method="post"/i.test(page.html),
      `${label}: ada form POST`,
    );
    assert.ok(!/name="(?:debit|kredit|akun_id)"/i.test(page.html), `${label}: ada input jurnal`);
  }
});

process.stdout.write(`${hasil.join("\n")}\n`);
const gagal = hasil.filter((baris) => baris.startsWith("FAIL"));
process.stdout.write(`[verify:pg012] ${hasil.length - gagal.length}/${hasil.length} lulus\n`);
process.exit(gagal.length === 0 ? 0 : 1);
