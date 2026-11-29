#!/usr/bin/env node
// PG-009 — bukti database untuk pembayaran utang pemasok.
// Rekening bank placeholder milik seed tetap menjadi keputusan tech lead
// (P2 #6); skrip ini memakai rekening uji berlabel unik.
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-009.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-009 hanya boleh berjalan pada database lokal.",
);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
  QC: "f0080000-0000-4000-8100-000000000005",
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
  FINANCE: "f0080000-0000-4000-8100-000000000008",
};
const GUDANG_ID = "f0080000-0000-4000-8000-000000000002";
const SATUAN_ID = "f0080000-0000-4000-8000-000000000001";
const T = randomUUID().slice(0, 8);

const client = new Client({ connectionString: DB_URL });
const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

async function rpc(fn, ...args) {
  // pg mengirim array JS sebagai array Postgres; jsonb butuh teks JSON + cast.
  const adalahJson = (arg) =>
    Array.isArray(arg) || (arg !== null && typeof arg === "object");
  const params = args
    .map((arg, i) => `$${i + 1}${adalahJson(arg) ? "::jsonb" : ""}`)
    .join(", ");
  const values = args.map((arg) => (adalahJson(arg) ? JSON.stringify(arg) : arg));
  const { rows } = await client.query(
    `select public.${fn}(${params}) as hasil`,
    values,
  );
  return rows[0].hasil;
}

async function nilai(fn, ...args) {
  const params = args.map((_, i) => `$${i + 1}`).join(", ");
  const { rows } = await client.query(
    `select public.${fn}(${params}) as nilai`,
    args,
  );
  return rows[0].nilai;
}

async function dokumen(id) {
  const { rows } = await client.query(
    "select id, nomor, status, versi, pembuat_id from public.dokumen where id = $1",
    [id],
  );
  return rows[0] ?? null;
}

async function riwayat(id) {
  const { rows } = await client.query(
    `select aksi, status_asal, status_tujuan, actor_id, alasan, created_at
     from public.riwayat_status where dokumen_id = $1 order by created_at, ctid`,
    [id],
  );
  return rows;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg009_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg009_gagal");
  await client.query("release savepoint uji_pg009_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function produk() {
  const { rows } = await client.query(
    `insert into public.produk (kode, nama, satuan_dasar_id, tipe, created_by, updated_by)
     values ($1, $2, $3, 'bahan', $4, $4) returning id`,
    [`PG009-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-009 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function pemasok() {
  const { rows } = await client.query(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [`PG009-SUP-${T}-${randomUUID().slice(0, 6)}`, A.PEMBELIAN],
  );
  return rows[0].id;
}

async function akuntanUji() {
  const id = randomUUID();
  await client.query(
    `insert into auth.users (
       instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
       raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
       confirmation_token, recovery_token, email_change_token_new, email_change
     ) values (
       '00000000-0000-0000-0000-000000000000'::uuid, $1, 'authenticated', 'authenticated', $2,
       '', '2026-01-01 00:00:00+00'::timestamptz,
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '2026-01-01 00:00:00+00'::timestamptz, '2026-01-01 00:00:00+00'::timestamptz,
       '', '', '', ''
     )`,
    [id, `uji-pg009-${id.slice(0, 8)}@lionmesh.test`],
  );
  // Trigger on_auth_user_created sudah membuat profil untuk id ini.
  await client.query(
    `insert into public.profiles (id, display_name, peran, aktif)
     values ($1, $2, 'Accounting', true)
     on conflict (id) do update
       set display_name = excluded.display_name, peran = excluded.peran, aktif = true`,
    [id, `Akuntan uji PG-009 ${T}`],
  );
  return id;
}

async function rekeningUji() {
  const { rows } = await client.query(
    `insert into public.rekening_bank (nama_bank, nomor, nama_pemilik, aktif)
     values ($1, $2, $3, true) returning id`,
    [`Bank Uji PG-009 ${T}`, "9" + BigInt("0x" + T).toString().padStart(20, "0"), `PT Uji ${T}`],
  );
  return rows[0].id;
}

async function invoiceTercatat(supplierId, produkId, tanggal, actorVerifikator) {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2097-12-31",
    [{ produk_id: produkId, satuan_id: SATUAN_ID, qty: "5" }],
    `uji PG-009 ${T} ${tanggal}`,
  );
  const prId = hasil.permintaan_id;
  let d = await dokumen(prId);
  await rpc("periksa_pr", prId, d.versi, A.PEMBELIAN);
  d = await dokumen(prId);
  await rpc("setujui_dokumen", prId, d.versi, A.MANAJEMEN);
  const item = (await client.query(
    "select id from public.permintaan_pembelian_item where permintaan_id = $1",
    [prId],
  )).rows[0].id;
  await rpc("simpan_penawaran_harga", prId, item, supplierId, 100, "2097-06-01", A.PEMBELIAN);
  await rpc(
    "tetapkan_pemasok_pr_dengan_alasan",
    prId,
    (await dokumen(prId)).versi,
    supplierId,
    null,
    A.PEMBELIAN,
  );
  const poId = (await rpc(
    "terbitkan_po",
    prId,
    (await dokumen(prId)).versi,
    [{ item_id: item, qty: "5" }],
    tanggal,
    A.PEMBELIAN,
  )).po_id;
  const poItem = (await client.query(
    "select id from public.po_item where po_id = $1",
    [poId],
  )).rows[0].id;
  const penerimaanId = (await rpc(
    "catat_penerimaan",
    poId,
    (await dokumen(poId)).versi,
    GUDANG_ID,
    "PENUH",
    [{ po_item_id: poItem, qty_diterima: "5" }],
    tanggal,
    A.GUDANG,
  )).penerimaan_id;
  const itemId = (await client.query(
    "select id from public.penerimaan_item where penerimaan_id = $1",
    [penerimaanId],
  )).rows[0].id;
  await rpc(
    "catat_qc_penerimaan",
    penerimaanId,
    (await dokumen(penerimaanId)).versi,
    [{ penerimaan_item_id: itemId, qty_lulus: "5" }],
    `${tanggal} 08:00:00+00`,
    A.QC,
  );
  const invoice = await rpc(
    "catat_invoice_pemasok",
    penerimaanId,
    `INV-PG009-${T}-${tanggal}`,
    tanggal,
    30,
    `FP-PG009-${T}-${tanggal}`,
    25, // DPP 500 × tarif uji 5% = 25
    [{ penerimaan_item_id: itemId, qty: "5", harga_satuan_dpp: "100" }],
    A.ACCOUNTING,
  );
  assert.equal(invoice.status, "COCOK", `invoice uji ${tanggal} harus COCOK`);
  await rpc(
    "sahkan_invoice_pemasok",
    invoice.invoice_id,
    (await dokumen(invoice.invoice_id)).versi,
    actorVerifikator,
  );
  return { invoiceId: invoice.invoice_id, prId, penerimaanId };
}

async function bayarBaru(supplierId, rekeningId, nominal, tanggal, actor = A.FINANCE) {
  const hasil = await rpc(
    "catat_pembayaran_pemasok",
    supplierId,
    rekeningId,
    nominal,
    tanggal,
    actor,
  );
  return { bayarId: hasil.pembayaran_id, alokasi: hasil.alokasi };
}

async function verifikasiDanSukses(bayarId, tanggal, bukti = `uji://bukti/${T}/${bayarId}`) {
  await rpc("verifikasi_pembayaran_pemasok", bayarId, A.ACCOUNTING);
  return rpc(
    "catat_hasil_transfer_pemasok",
    bayarId,
    (await dokumen(bayarId)).versi,
    true,
    bukti,
    null,
    A.FINANCE,
  );
}

async function hitunganJurnal() {
  const { rows } = await client.query(
    `select (select count(*)::int from public.jurnal) as jurnal,
            (select count(*)::int from public.detail_jurnal) as detail`,
  );
  return rows[0];
}

async function saldoUtang() {
  const { rows } = await client.query(
    `select coalesce(sum(kredit - debit), 0)::text as saldo
     from public.detail_jurnal d join public.akun a on a.id = d.akun_id
     where a.peran = 'utang_usaha'`,
  );
  return rows[0].saldo;
}

try {
  await client.connect();
  await client.query("begin");

  await client.query(
    `insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif, created_by)
     values ($1, 5.00, '2097-01-01', true, $2)`,
    [`BARIS-UJI-PG009-2097-BUKAN-TARIF-REGULASI-${T}`, A.PEMBELIAN],
  );

  const akuntan2 = await akuntanUji();
  const rekening = await rekeningUji();
  const supplier = await pemasok();
  const supplierUrut = await pemasok();
  const supplierLain = await pemasok();
  const p1 = await produk();
  const p2 = await produk();
  const p3 = await produk();
  const p4 = await produk();
  const p5 = await produk();
  const p6 = await produk();
  const p7 = await produk();

  const inv1 = await invoiceTercatat(supplier, p1, "2097-01-15", akuntan2);
  const inv2 = await invoiceTercatat(supplier, p2, "2097-02-15", akuntan2);
  const invUrut1 = await invoiceTercatat(supplierUrut, p3, "2097-01-15", akuntan2);
  const invUrut2 = await invoiceTercatat(supplierUrut, p4, "2097-02-15", akuntan2);
  const invUrut3 = await invoiceTercatat(supplierUrut, p5, "2097-03-15", akuntan2);
  const invLain = await invoiceTercatat(supplierLain, p6, "2097-04-15", akuntan2);

  const bayarPenuh = await bayarBaru(supplier, rekening, 525, "2097-05-15");
  const jurnalSebelum = await hitunganJurnal();
  await catat("AC-01 dan AC-06", "pembayaran penuh, verifikasi, transfer berhasil: invoice LUNAS dan jurnal 201/102", async () => {
    const sebelumVerifikasi = await dokumen(bayarPenuh.bayarId);
    assert.equal(sebelumVerifikasi.status, "DIAJUKAN");
    const hasil = await verifikasiDanSukses(bayarPenuh.bayarId, "2097-05-15");
    assert.equal(hasil.status, "DIPOSTING");
    assert.equal((await dokumen(inv1.invoiceId)).status, "LUNAS");
    assert.equal(Number(await nilai("invoice_pemasok_sisa", inv1.invoiceId)), 0);
    const jurnalSesudah = await hitunganJurnal();
    assert.equal(jurnalSesudah.jurnal - jurnalSebelum.jurnal, 1);
    assert.equal(jurnalSesudah.detail - jurnalSebelum.detail, 2);
    const { rows } = await client.query(
      `select a.peran, d.debit::text as debit, d.kredit::text as kredit
       from public.detail_jurnal d join public.akun a on a.id = d.akun_id
       where d.jurnal_id = $1 order by a.peran`,
      [hasil.jurnal_id],
    );
    const debit = rows.find((r) => r.peran === "utang_usaha");
    const kredit = rows.find((r) => r.peran === "kas_bank");
    assert.equal(debit.debit, "525.00");
    assert.equal(kredit.kredit, "525.00");
    return `invoice LUNAS; Dr 201 525 = Cr 102 525`;
  });

  await catat("AC-07", "sisa invoice sama dengan selisih total dan alokasi", async () => {
    const { rows: [i] } = await client.query(
      "select total::text as total from public.invoice_pemasok where dokumen_id = $1",
      [inv2.invoiceId],
    );
    const sisa = Number(await nilai("invoice_pemasok_sisa", inv2.invoiceId));
    assert.equal(sisa, Number(i.total));
    const bayar = await bayarBaru(supplier, rekening, 100, "2097-05-16");
    await verifikasiDanSukses(bayar.bayarId, "2097-05-16");
    const sisaSesudah = Number(await nilai("invoice_pemasok_sisa", inv2.invoiceId));
    assert.equal(sisaSesudah, Number(i.total) - 100);
    assert.equal((await dokumen(inv2.invoiceId)).status, "DIBAYAR_SEBAGIAN");
    return `sisa ${sisa} → ${sisaSesudah} setelah alokasi 100`;
  });

  await catat("AC-02 dan AC-09", "pembayaran kedua melunasi invoice yang sebelumnya sebagian", async () => {
    const bayar = await bayarBaru(supplier, rekening, 425, "2097-05-17");
    await verifikasiDanSukses(bayar.bayarId, "2097-05-17");
    assert.equal((await dokumen(inv2.invoiceId)).status, "LUNAS");
    assert.equal(Number(await nilai("invoice_pemasok_sisa", inv2.invoiceId)), 0);
    return "DIBAYAR_SEBAGIAN → LUNAS setelah pembayaran kedua";
  });

  await catat("AC-03", "satu pembayaran dialokasikan ke tiga invoice tertua", async () => {
    const bayar = await bayarBaru(supplierUrut, rekening, 1150, "2097-05-18");
    const alokasi = bayar.alokasi;
    assert.equal(alokasi.length, 3);
    assert.equal(alokasi[0].invoice_id, invUrut1.invoiceId);
    assert.equal(alokasi[1].invoice_id, invUrut2.invoiceId);
    assert.equal(alokasi[2].invoice_id, invUrut3.invoiceId);
    assert.deepEqual(alokasi.map((a) => Number(a.nominal)), [525, 525, 100]);
    await verifikasiDanSukses(bayar.bayarId, "2097-05-18");
    assert.equal((await dokumen(invUrut1.invoiceId)).status, "LUNAS");
    assert.equal((await dokumen(invUrut2.invoiceId)).status, "LUNAS");
    assert.equal((await dokumen(invUrut3.invoiceId)).status, "DIBAYAR_SEBAGIAN");
    return `urutan alokasi ${alokasi.map((a) => a.nominal).join(" + ")} = 1150`;
  });

  await catat("AC-04", "nominal melebihi total sisa utang ditolak", async () => {
    const pesan = await harusGagal(
      () => bayarBaru(supplierLain, rekening, 526, "2097-05-19"),
      "melebihi total sisa utang pemasok",
      "AC-04",
    );
    return pesan;
  });

  await catat("AC-05", "nominal nol, negatif, dan pecahan ditolak", async () => {
    const nol = await harusGagal(() => bayarBaru(supplierLain, rekening, 0, "2097-05-19"), "bilangan bulat lebih dari nol", "AC-05 nol");
    const negatif = await harusGagal(() => bayarBaru(supplierLain, rekening, -1, "2097-05-19"), "bilangan bulat lebih dari nol", "AC-05 negatif");
    const pecahan = await harusGagal(() => bayarBaru(supplierLain, rekening, 12.5, "2097-05-19"), "bilangan bulat lebih dari nol", "AC-05 pecahan");
    return `${nol} | ${negatif} | ${pecahan}`;
  });

  await catat("AC-15", "hasil transfer tidak bisa dicatat sebelum verifikasi", async () => {
    const bayar = await bayarBaru(supplierLain, rekening, 200, "2097-05-20");
    const d = await dokumen(bayar.bayarId);
    const pesan = await harusGagal(
      () => rpc("catat_hasil_transfer_pemasok", bayar.bayarId, d.versi, true, `uji://${T}`, null, A.FINANCE),
      "Pembayaran belum diverifikasi Accounting",
      "AC-15",
    );
    return pesan;
  });

  await catat("AC-10", "bukti transfer wajib saat hasil berhasil", async () => {
    const bayar = await bayarBaru(supplierLain, rekening, 200, "2097-05-21");
    await rpc("verifikasi_pembayaran_pemasok", bayar.bayarId, A.ACCOUNTING);
    const d = await dokumen(bayar.bayarId);
    const pesan = await harusGagal(
      () => rpc("catat_hasil_transfer_pemasok", bayar.bayarId, d.versi, true, "  ", null, A.FINANCE),
      "Bukti transfer wajib dilampirkan",
      "AC-10",
    );
    const hasil = await rpc(
      "catat_hasil_transfer_pemasok",
      bayar.bayarId,
      d.versi,
      true,
      `uji://bukti-transfer/${T}.pdf`,
      null,
      A.FINANCE,
    );
    const { rows: [r] } = await client.query(
      "select bukti_transfer_path from public.pembayaran_pemasok where dokumen_id = $1",
      [bayar.bayarId],
    );
    assert.equal(r.bukti_transfer_path, `uji://bukti-transfer/${T}.pdf`);
    assert.ok(hasil.jurnal_id);
    return `${pesan} lalu path tersimpan: ${r.bukti_transfer_path}`;
  });

  await catat("AC-16", "Finance tidak bisa memverifikasi; akun Accounting lain bisa", async () => {
    const bayar = await bayarBaru(supplierLain, rekening, 100, "2097-05-22");
    const pesan = await harusGagal(
      () => rpc("verifikasi_pembayaran_pemasok", bayar.bayarId, A.FINANCE),
      "Peran Anda tidak berwenang melakukan tindakan ini.",
      "AC-16",
    );
    await rpc("verifikasi_pembayaran_pemasok", bayar.bayarId, akuntan2);
    const { rows: [r] } = await client.query(
      "select diverifikasi_oleh from public.pembayaran_pemasok where dokumen_id = $1",
      [bayar.bayarId],
    );
    assert.equal(r.diverifikasi_oleh, akuntan2);
    return `${pesan} | diverifikasi oleh ${akuntan2}`;
  });

  await catat("AC-08", "transfer gagal tanpa jurnal; pembayaran ulang mengurangi utang sekali", async () => {
    const sisaSebelum = await nilai("invoice_pemasok_sisa", invLain.invoiceId);
    const sisaBulat = Math.trunc(Number(sisaSebelum));
    assert.ok(sisaBulat > 0, "AC-08: sisa utang uji harus bulat lebih dari nol");
    const bayar = await bayarBaru(supplierLain, rekening, sisaBulat, "2097-05-23");
    await rpc("verifikasi_pembayaran_pemasok", bayar.bayarId, A.ACCOUNTING);
    const sebelum = await hitunganJurnal();
    let d = await dokumen(bayar.bayarId);
    const gagal = await rpc(
      "catat_hasil_transfer_pemasok",
      bayar.bayarId,
      d.versi,
      false,
      null,
      "uji gagal transfer",
      A.FINANCE,
    );
    assert.equal(gagal.status, "GAGAL_TRANSFER");
    assert.deepEqual(await hitunganJurnal(), sebelum);
    assert.equal(await nilai("invoice_pemasok_sisa", invLain.invoiceId), sisaSebelum);
    const bayar2 = await bayarBaru(supplierLain, rekening, sisaBulat, "2097-05-24");
    await verifikasiDanSukses(bayar2.bayarId, "2097-05-24");
    assert.equal(
      Number(await nilai("invoice_pemasok_sisa", invLain.invoiceId)),
      Number(sisaSebelum) - sisaBulat,
    );
    return `GAGAL_TRANSFER tanpa jurnal; utang berkurang sekali (${sisaSebelum} → ${Number(sisaSebelum) - sisaBulat})`;
  });

  await catat("AC-13", "riwayat pembayaran mencatat aktor dan waktu tiap transisi", async () => {
    const riwayatBayar = await riwayat(bayarPenuh.bayarId);
    assert.deepEqual(riwayatBayar.map((r) => r.aksi), ["BUAT", "POSTING"]);
    assert.equal(riwayatBayar[1].actor_id, A.FINANCE);
    assert.ok(riwayatBayar[1].created_at);
    const riwayatInvoice = await riwayat(inv1.invoiceId);
    assert.ok(riwayatInvoice.some((r) => r.aksi === "BAYAR"));
    return "BUAT → POSTING pada pembayaran; BAYAR pada invoice";
  });

  await catat("AC-17", "pembatalan posted payment membuat jurnal pembalik dan memulihkan sisa", async () => {
    const bayar = await bayarBaru(supplierUrut, rekening, 100, "2097-05-25");
    await verifikasiDanSukses(bayar.bayarId, "2097-05-25");
    const sebelum = await nilai("invoice_pemasok_sisa", invUrut3.invoiceId);
    const d = await dokumen(bayar.bayarId);
    const pesan = await harusGagal(
      () => rpc("batalkan_pembayaran_pemasok", bayar.bayarId, d.versi, "  ", A.FINANCE),
      "Alasan pembatalan wajib diisi",
      "AC-17 tanpa alasan",
    );
    await rpc("batalkan_pembayaran_pemasok", bayar.bayarId, d.versi, "uji batal bayar", A.FINANCE);
    assert.equal((await dokumen(bayar.bayarId)).status, "DIBATALKAN");
    assert.equal(Number(await nilai("invoice_pemasok_sisa", invUrut3.invoiceId)), Number(sebelum) + 100);
    const jurnalAsal = (await client.query(
      "select jurnal_id from public.pembayaran_pemasok where dokumen_id = $1",
      [bayar.bayarId],
    )).rows[0].jurnal_id;
    const { rows: [pembalik] } = await client.query(
      "select count(*)::int as jumlah from public.jurnal where jurnal_asal_id = $1",
      [jurnalAsal],
    );
    assert.equal(pembalik.jumlah, 1);
    const batal = (await riwayat(bayar.bayarId)).find((r) => r.aksi === "BATAL");
    assert.equal(batal.alasan, "uji batal bayar");
    return `${pesan} | jurnal pembalik 1, sisa +100`;
  });

  await catat("AC-18 dan AC-11", "tanggal mundur di periode terbuka diterima; periode terkunci ditolak", async () => {
    const bayar = await bayarBaru(supplierUrut, rekening, 50, "2097-06-15");
    await verifikasiDanSukses(bayar.bayarId, "2097-06-15");
    const { rows: [j] } = await client.query(
      `select j.tanggal from public.jurnal j
       where j.sumber_tipe = 'PEMBAYARAN_PEMASOK' and j.sumber_id = $1`,
      [bayar.bayarId],
    );
    const tanggalJurnal = new Date(j.tanggal).toISOString().slice(0, 10);
    assert.equal(tanggalJurnal, "2097-06-15");
    const bayarTerkunci = await bayarBaru(supplierUrut, rekening, 50, "2097-07-15");
    await rpc("verifikasi_pembayaran_pemasok", bayarTerkunci.bayarId, A.ACCOUNTING);
    const sebelum = await hitunganJurnal();
    const saldoSebelum = await saldoUtang();
    await client.query("savepoint uji_pg009_kunci");
    await client.query(
      `insert into public.periode_akuntansi (tahun, bulan, status, created_by, updated_by)
       values (2097, 7, 'kunci', $1, $1)
       on conflict (tahun, bulan) do update set status = 'kunci'`,
      [A.ACCOUNTING],
    );
    const d = await dokumen(bayarTerkunci.bayarId);
    let pesan = "";
    try {
      await rpc("catat_hasil_transfer_pemasok", bayarTerkunci.bayarId, d.versi, true, `uji://${T}`, null, A.FINANCE);
    } catch (error) {
      pesan = error.message;
    }
    await client.query("rollback to savepoint uji_pg009_kunci");
    await client.query("release savepoint uji_pg009_kunci");
    assert.match(pesan, /sudah dikunci/);
    assert.deepEqual(await hitunganJurnal(), sebelum);
    assert.equal(await saldoUtang(), saldoSebelum);
    return `jurnal memakai 2097-06-15; ${pesan}`;
  });

  await catat("AC-12", "invoice yang belum TERCATAT tidak bisa dialokasikan", async () => {
    const hasil = await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      "2097-12-31",
      [{ produk_id: p7, satuan_id: SATUAN_ID, qty: "5" }],
      `uji PG-009 belum tercatat ${T}`,
    );
    const prId = hasil.permintaan_id;
    let d = await dokumen(prId);
    await rpc("periksa_pr", prId, d.versi, A.PEMBELIAN);
    d = await dokumen(prId);
    await rpc("setujui_dokumen", prId, d.versi, A.MANAJEMEN);
    const item = (await client.query(
      "select id from public.permintaan_pembelian_item where permintaan_id = $1",
      [prId],
    )).rows[0].id;
    await rpc("simpan_penawaran_harga", prId, item, supplierLain, 100, "2097-06-01", A.PEMBELIAN);
    await rpc("tetapkan_pemasok_pr_dengan_alasan", prId, (await dokumen(prId)).versi, supplierLain, null, A.PEMBELIAN);
    const poId = (await rpc("terbitkan_po", prId, (await dokumen(prId)).versi, [{ item_id: item, qty: "5" }], "2097-04-15", A.PEMBELIAN)).po_id;
    const poItem = (await client.query("select id from public.po_item where po_id = $1", [poId])).rows[0].id;
    const penerimaanId = (await rpc("catat_penerimaan", poId, (await dokumen(poId)).versi, GUDANG_ID, "PENUH", [{ po_item_id: poItem, qty_diterima: "5" }], "2097-04-15", A.GUDANG)).penerimaan_id;
    const itemId = (await client.query("select id from public.penerimaan_item where penerimaan_id = $1", [penerimaanId])).rows[0].id;
    await rpc(
      "catat_qc_penerimaan",
      penerimaanId,
      (await dokumen(penerimaanId)).versi,
      [{ penerimaan_item_id: itemId, qty_lulus: "5" }],
      "2097-04-15 08:00:00+00",
      A.QC,
    );
    const inv = await rpc("catat_invoice_pemasok", penerimaanId, `INV-PG009-${T}-COCOK`, "2097-04-15", 30, `FP-PG009-${T}-COCOK`, 25, [{ penerimaan_item_id: itemId, qty: "5", harga_satuan_dpp: "100" }], A.ACCOUNTING);
    assert.equal((await dokumen(inv.invoice_id)).status, "COCOK");
    const pesan = await harusGagal(
      () => bayarBaru(supplierLain, rekening, 50, "2097-05-26"),
      "Pemasok ini tidak punya utang yang bisa dibayar",
      "AC-12",
    );
    return `${pesan} (invoice COCOK belum TERCATAT)`;
  });

  await catat("AC-19", "pemohon PR tidak boleh membayar invoice dari permintaannya sendiri", async () => {
    await client.query("savepoint uji_pg009_sod");
    await client.query(
      "update public.profiles set peran = 'Finance' where id = $1",
      [A.GUDANG],
    );
    let pesan = "";
    try {
      await bayarBaru(supplierUrut, rekening, 25, "2097-05-27", A.GUDANG);
    } catch (error) {
      pesan = error.message;
    }
    assert.match(pesan, /Pemohon permintaan pembelian tidak boleh membayar/);
    await client.query("rollback to savepoint uji_pg009_sod");
    await client.query("release savepoint uji_pg009_sod");
    return pesan;
  });

  console.log("\nCatatan: AC-14 (alur UI) dan bukti signed URL Storage (AC-10) tidak");
  console.log("dibuktikan skrip ini; rekening placeholder tetap keputusan tech lead (P2 #6).");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
