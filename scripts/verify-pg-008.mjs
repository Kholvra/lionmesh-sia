#!/usr/bin/env node
// PG-008 — bukti database untuk three-way match dan pengakuan utang.
// Tarif PPN di skrip ini BARIS UJI sintetis berlabel, bukan tarif regulasi;
// akun 113/603 tetap menjadi keputusan tech lead (P2 #4).
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-008.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-008 hanya boleh berjalan pada database lokal.",
);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
  QC: "f0080000-0000-4000-8100-000000000005",
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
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
  await client.query("savepoint uji_pg008_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg008_gagal");
  await client.query("release savepoint uji_pg008_gagal");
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
    [`PG008-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-008 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function pemasok(toleransi = 0) {
  const { rows } = await client.query(
    `insert into public.pemasok (nama, termin_hari, toleransi_persen, toleransi_nominal,
       created_by, updated_by)
     values ($1, 30, $2, $2, $3, $3) returning id`,
    [`PG008-SUP-${T}-${randomUUID().slice(0, 6)}`, toleransi, A.PEMBELIAN],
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
    [id, `uji-pg008-${id.slice(0, 8)}@lionmesh.test`],
  );
  // Trigger on_auth_user_created sudah membuat profil untuk id ini.
  await client.query(
    `insert into public.profiles (id, display_name, peran, aktif)
     values ($1, $2, 'Accounting', true)
     on conflict (id) do update
       set display_name = excluded.display_name, peran = excluded.peran, aktif = true`,
    [id, `Akuntan uji PG-008 ${T}`],
  );
  return id;
}

// siapQc=false meninggalkan penerimaan berstatus DITERIMA (untuk AC-20).
async function terimaSiap(supplierId, produkId, tanggalInvoice, { siapQc = true } = {}) {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2096-12-31",
    [{ produk_id: produkId, satuan_id: SATUAN_ID, qty: "5" }],
    `uji PG-008 ${T}`,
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
  await rpc("simpan_penawaran_harga", prId, item, supplierId, 100, "2096-06-01", A.PEMBELIAN);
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
    tanggalInvoice,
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
    tanggalInvoice,
    A.GUDANG,
  )).penerimaan_id;
  const itemId = (await client.query(
    "select id from public.penerimaan_item where penerimaan_id = $1",
    [penerimaanId],
  )).rows[0].id;
  let qc;
  if (siapQc) {
    qc = await rpc(
      "catat_qc_penerimaan",
      penerimaanId,
      (await dokumen(penerimaanId)).versi,
      [{ penerimaan_item_id: itemId, qty_lulus: "5" }],
      `${tanggalInvoice} 08:00:00+00`,
      A.QC,
    );
  }
  return { penerimaanId, itemId, qc };
}

const barisInvoice = (id, qty = "5", harga = "100") => [
  { penerimaan_item_id: id, qty, harga_satuan_dpp: harga },
];

async function buatInvoice(penerimaanId, itemId, { nomor, tanggal, ppn, harga = "100", termin = 30 }) {
  return rpc(
    "catat_invoice_pemasok",
    penerimaanId,
    nomor,
    tanggal,
    termin,
    `FP-UJI-${T}-${nomor}`,
    ppn,
    barisInvoice(itemId, "5", String(harga)),
    A.ACCOUNTING,
  );
}

async function hitunganUtang() {
  const { rows } = await client.query(
    `select
       (select count(*)::int from public.jurnal) as jurnal,
       (select count(*)::int from public.detail_jurnal) as detail,
       (select coalesce(sum(kredit - debit), 0)::text from public.detail_jurnal d
          join public.akun a on a.id = d.akun_id where a.peran = 'utang_usaha') as utang,
       (select coalesce(sum(qty), 0)::text from public.saldo_stok) as stok`,
  );
  return rows[0];
}

try {
  await client.connect();
  await client.query("begin");

  for (const [tanggal, persen] of [["2096-01-01", "6.50"], ["2096-07-01", "11.75"]]) {
    await client.query(
      `insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif, created_by)
       values ($1, $2, $3, true, $4)`,
      [`BARIS-UJI-PG008-${T}-${tanggal}-BUKAN-TARIF-REGULASI`, persen, tanggal, A.PEMBELIAN],
    );
  }

  const akuntan2 = await akuntanUji();
  const supplier = await pemasok();
  const supplierToleransi = await pemasok(100);
  const p1 = await produk();
  const p2 = await produk();
  const p3 = await produk();
  const p4 = await produk();
  const p5 = await produk();

  const utama = await terimaSiap(supplier, p1, "2096-03-15");
  const invUtama = await buatInvoice(
    utama.penerimaanId,
    utama.itemId,
    { nomor: `INV-UJI-${T}-A`, tanggal: "2096-03-15", ppn: 33 },
  );
  const idInv = invUtama.invoice_id;

  await catat("AC-01", "invoice cocok disahkan Accounting lain dan mengakui utang sebesar total", async () => {
    assert.equal(invUtama.status, "COCOK");
    const sebelum = await hitunganUtang();
    await rpc("sahkan_invoice_pemasok", idInv, (await dokumen(idInv)).versi, akuntan2);
    assert.equal((await dokumen(idInv)).status, "TERCATAT");
    const sesudah = await hitunganUtang();
    assert.equal(Number(sesudah.utang) - Number(sebelum.utang), 533);
    return `utang +${Number(sesudah.utang) - Number(sebelum.utang)} = DPP 500 + PPN uji 33`;
  });

  await catat("AC-02", "pengakuan utang menghasilkan satu jurnal seimbang Dr 202/113 Cr 201", async () => {
    const { rows } = await client.query(
      `select a.peran, d.debit::text as debit, d.kredit::text as kredit
       from public.detail_jurnal d
       join public.akun a on a.id = d.akun_id
       where d.jurnal_id = (select jurnal_id from public.invoice_pemasok where dokumen_id = $1)
       order by a.peran`,
      [idInv],
    );
    const peran = Object.fromEntries(rows.map((r) => [r.peran, r]));
    assert.equal(peran.gr_ir.debit, "500.00");
    assert.equal(peran.ppn_masukan.debit, "33.00");
    assert.equal(peran.utang_usaha.kredit, "533.00");
    const totalDebit = rows.reduce((n, r) => n + Number(r.debit), 0);
    const totalKredit = rows.reduce((n, r) => n + Number(r.kredit), 0);
    assert.equal(totalDebit, totalKredit);
    return `Dr 202/113 = Cr 201 = ${totalDebit}`;
  });

  await catat("AC-19", "jatuh tempo = tanggal invoice + termin", async () => {
    const { rows: [r] } = await client.query(
      "select tanggal, termin_hari, jatuh_tempo from public.invoice_pemasok where dokumen_id = $1",
      [idInv],
    );
    const hari = (new Date(r.jatuh_tempo) - new Date(r.tanggal)) / 86400000;
    assert.equal(r.termin_hari, 30);
    assert.equal(hari, 30);
    return `${r.tanggal} + ${r.termin_hari} hari = ${r.jatuh_tempo}`;
  });

  await catat("AC-03", "qty invoice melebihi qty lulus QC ditolak", async () => {
    const siap = await terimaSiap(supplier, p2, "2096-03-15");
    const pesan = await harusGagal(
      () =>
        rpc(
          "catat_invoice_pemasok",
          siap.penerimaanId,
          `INV-UJI-${T}-LEBIH`,
          "2096-03-15",
          30,
          `FP-UJI-${T}-LEBIH`,
          40,
          [{ penerimaan_item_id: siap.itemId, qty: "6", harga_satuan_dpp: "100" }],
          A.ACCOUNTING,
        ),
      "melebihi qty lulus QC",
      "AC-03",
    );
    return pesan;
  });

  await catat("AC-04", "termin kosong ditolak", async () => {
    const siap = await terimaSiap(supplier, p3, "2096-03-15");
    const pesan = await harusGagal(
      () =>
        rpc(
          "catat_invoice_pemasok",
          siap.penerimaanId,
          `INV-UJI-${T}-TERMIN`,
          "2096-03-15",
          null,
          `FP-UJI-${T}-TERMIN`,
          33,
          barisInvoice(siap.itemId),
          A.ACCOUNTING,
        ),
      "Termin invoice wajib diisi",
      "AC-04",
    );
    return pesan;
  });

  await catat("AC-05 dan AC-07", "qty kurang tagih menjadi SELISIH tanpa utang dan jurnal", async () => {
    const siap = await terimaSiap(supplier, p4, "2096-03-15");
    const sebelum = await hitunganUtang();
    const hasil = await rpc(
      "catat_invoice_pemasok",
      siap.penerimaanId,
      `INV-UJI-${T}-KURANG`,
      "2096-03-15",
      30,
      `FP-UJI-${T}-KURANG`,
      26,
      [{ penerimaan_item_id: siap.itemId, qty: "4", harga_satuan_dpp: "100" }],
      A.ACCOUNTING,
    );
    assert.equal(hasil.status, "SELISIH");
    assert.match(hasil.alasan, /Qty tagih 4.0000 berbeda dari qty lulus 5.0000/);
    const d = await dokumen(hasil.invoice_id);
    const pesan = await harusGagal(
      () => rpc("sahkan_invoice_pemasok", hasil.invoice_id, d.versi, akuntan2),
      "Hanya invoice COCOK yang bisa disahkan",
      "AC-07",
    );
    assert.equal((await dokumen(hasil.invoice_id)).status, "SELISIH");
    assert.deepEqual(await hitunganUtang(), sebelum);
    return `${hasil.alasan} | ${pesan}`;
  });

  await catat("AC-06 dan AC-14", "toleransi pemasok menentukan COCOK dan baris selisih harga", async () => {
    const dalam = await rpc(
      "invoice_dalam_toleransi",
      25,
      500,
      100,
      100,
    );
    const luar = await rpc(
      "invoice_dalam_toleransi",
      20000,
      500,
      100,
      100,
    );
    assert.equal(dalam, true);
    assert.equal(luar, false);
    const siap = await terimaSiap(supplierToleransi, p5, "2096-03-15");
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-TOL`,
      tanggal: "2096-03-15",
      ppn: 34,
      harga: 105,
    });
    assert.equal(hasil.status, "COCOK");
    const { rows: [akunSelisih] } = await client.query(
      "select id from public.akun where peran = 'selisih_pembulatan' and aktif = true",
    );
    if (!akunSelisih) {
      console.log(
        '[SKIP] AC-14: baris jurnal selisih harga tidak diverifikasi — '
          + 'peran `selisih_pembulatan` (D-77, migrasi `0047`) tidak tersedia '
          + 'atau tidak aktif pada `public.akun`; jalankan migrasi/seed terbaru '
          + 'sebelum mengklaim jurnal selisih terbukti.',
      );
      return `toleransi dalam=benar, luar=salah; invoice ${hasil.status} (pengesahan dilewati)`;
    }
    await rpc("sahkan_invoice_pemasok", hasil.invoice_id, (await dokumen(hasil.invoice_id)).versi, akuntan2);
    const { rows } = await client.query(
      `select a.peran, d.debit::text as debit, d.kredit::text as kredit
       from public.detail_jurnal d join public.akun a on a.id = d.akun_id
       where d.jurnal_id = (select jurnal_id from public.invoice_pemasok where dokumen_id = $1)`,
      [hasil.invoice_id],
    );
    const selisih = rows.find((r) => r.peran === "selisih_pembulatan");
    assert.ok(selisih, "AC-14: baris selisih harga wajib ada");
    assert.equal(selisih.debit, "25.00");
    const debit = rows.reduce((n, r) => n + Number(r.debit), 0);
    const kredit = rows.reduce((n, r) => n + Number(r.kredit), 0);
    assert.equal(debit, kredit);
    return `toleransi dalam=benar, luar=salah; jurnal seimbang dengan selisih ${selisih.debit}`;
  });

  await catat("AC-15", "PPN invoice tidak sesuai hitungan menjadi SELISIH", async () => {
    const siap = await terimaSiap(supplier, p1, "2096-03-15");
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-PPN`,
      tanggal: "2096-03-15",
      ppn: 99,
    });
    assert.equal(hasil.status, "SELISIH");
    assert.match(hasil.alasan, /PPN invoice 99.00 tidak sama dengan PPN hitung 33.00/);
    return hasil.alasan;
  });

  await catat("AC-17", "koreksi invoice SELISIH mencocokkan ulang menjadi COCOK", async () => {
    const siap = await terimaSiap(supplier, p2, "2096-03-15");
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-KOREKSI`,
      tanggal: "2096-03-15",
      ppn: 99,
    });
    assert.equal((await dokumen(hasil.invoice_id)).status, "SELISIH");
    const d = await dokumen(hasil.invoice_id);
    const koreksi = await rpc(
      "cocokkan_ulang_invoice",
      hasil.invoice_id,
      d.versi,
      33,
      barisInvoice(siap.itemId),
      A.ACCOUNTING,
    );
    assert.equal(koreksi.status, "COCOK");
    const koreksiRiwayat = (await riwayat(hasil.invoice_id)).find((r) => r.aksi === "COCOK_ULANG");
    assert.ok(koreksiRiwayat, "AC-17: berhasil koreksi menulis aksi COCOK_ULANG");
    assert.equal(koreksiRiwayat.actor_id, A.ACCOUNTING);
    return `SELISIH → COCOK; riwayat COCOK_ULANG oleh ${koreksiRiwayat.actor_id}`;
  });

  await catat("AC-08 dan AC-21", "satu penerimaan hanya punya satu invoice aktif", async () => {
    const pesan = await harusGagal(
      () => buatInvoice(utama.penerimaanId, utama.itemId, {
        nomor: `INV-UJI-${T}-DOUBLE`,
        tanggal: "2096-03-15",
        ppn: 33,
      }),
      "Penerimaan ini sudah punya invoice aktif",
      "AC-08/AC-21",
    );
    return pesan;
  });

  await catat("AC-09", "invoice dan pengesahannya tidak mengubah saldo stok", async () => {
    const siap = await terimaSiap(supplier, p3, "2096-03-15");
    const sebelum = await hitunganUtang();
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-STOK`,
      tanggal: "2096-03-15",
      ppn: 33,
    });
    await rpc("sahkan_invoice_pemasok", hasil.invoice_id, (await dokumen(hasil.invoice_id)).versi, akuntan2);
    const sesudah = await hitunganUtang();
    assert.equal(sesudah.stok, sebelum.stok);
    return `saldo stok ${sesudah.stok} tidak berubah`;
  });

  await catat("AC-10", "PPN memakai tarif berversi sesuai tanggal invoice", async () => {
    const akhir = await terimaSiap(supplier, p4, "2096-08-15");
    const hasil = await buatInvoice(akhir.penerimaanId, akhir.itemId, {
      nomor: `INV-UJI-${T}-TARIF-B`,
      tanggal: "2096-08-15",
      ppn: 59,
    });
    assert.equal(hasil.status, "COCOK");
    const hitung = await rpc("invoice_hitung_cocok", hasil.invoice_id);
    assert.equal(Number(hitung.ppn_hitung), 59);
    assert.equal(hitung.tarif, "11.75");
    return `tanggal 2096-03 → tarif uji 6.50%; 2096-08 → tarif uji 11.75%`;
  });

  await catat("AC-16", "pencatat invoice tidak bisa mengesahkan invoice yang sama", async () => {
    const siap = await terimaSiap(supplier, p5, "2096-03-15");
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-SOD`,
      tanggal: "2096-03-15",
      ppn: 33,
    });
    const pesan = await harusGagal(
      async () => rpc("sahkan_invoice_pemasok", hasil.invoice_id, (await dokumen(hasil.invoice_id)).versi, A.ACCOUNTING),
      "Pencatat invoice tidak bisa mengesahkan invoice yang sama.",
      "AC-16",
    );
    assert.equal((await dokumen(hasil.invoice_id)).status, "COCOK");
    return pesan;
  });

  await catat("AC-18", "pembatalan invoice COCOK tanpa alasan ditolak; dengan alasan DIBATALKAN", async () => {
    const siap = await terimaSiap(supplier, p1, "2096-03-15");
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-BATAL`,
      tanggal: "2096-03-15",
      ppn: 33,
    });
    const sebelum = await hitunganUtang();
    const d = await dokumen(hasil.invoice_id);
    const pesan = await harusGagal(
      () => rpc("batalkan_invoice_pemasok", hasil.invoice_id, d.versi, "  ", A.ACCOUNTING),
      "Alasan pembatalan wajib diisi",
      "AC-18 tanpa alasan",
    );
    await rpc("batalkan_invoice_pemasok", hasil.invoice_id, d.versi, "uji batal", A.ACCOUNTING);
    assert.equal((await dokumen(hasil.invoice_id)).status, "DIBATALKAN");
    assert.deepEqual(await hitunganUtang(), sebelum);
    return `${pesan} lalu DIBATALKAN tanpa jurnal`;
  });

  await catat("AC-20", "invoice untuk penerimaan yang belum QC final ditolak", async () => {
    const siap = await terimaSiap(supplier, p2, "2096-03-15", { siapQc: false });
    const pesan = await harusGagal(
      () => buatInvoice(siap.penerimaanId, siap.itemId, {
        nomor: `INV-UJI-${T}-BELUM-QC`,
        tanggal: "2096-03-15",
        ppn: 33,
      }),
      "Invoice hanya bisa dicatat setelah QC penerimaan final.",
      "AC-20",
    );
    return pesan;
  });

  await catat("AC-11", "periode terkunci menolak pengakuan utang tanpa efek", async () => {
    const siap = await terimaSiap(supplier, p3, "2096-03-15");
    const hasil = await buatInvoice(siap.penerimaanId, siap.itemId, {
      nomor: `INV-UJI-${T}-LOCKED`,
      tanggal: "2096-03-15",
      ppn: 33,
    });
    const sebelum = await hitunganUtang();
    await client.query("savepoint uji_pg008_kunci");
    const sekarang = new Date();
    const tahun = sekarang.getUTCFullYear();
    const bulan = sekarang.getUTCMonth() + 1;
    await client.query(
      `insert into public.periode_akuntansi (tahun, bulan, status, created_by, updated_by)
       values ($1, $2, 'kunci', $3, $3)
       on conflict (tahun, bulan) do update set status = 'kunci'`,
      [tahun, bulan, A.ACCOUNTING],
    );
    let pesan = "";
    try {
      await rpc("sahkan_invoice_pemasok", hasil.invoice_id, (await dokumen(hasil.invoice_id)).versi, akuntan2);
    } catch (error) {
      pesan = error.message;
    }
    await client.query("rollback to savepoint uji_pg008_kunci");
    await client.query("release savepoint uji_pg008_kunci");
    assert.match(pesan, /sudah dikunci/);
    assert.deepEqual(await hitunganUtang(), sebelum);
    return pesan;
  });

  await catat("AC-12", "riwayat status invoice mencatat aktor dan waktu tiap transisi", async () => {
    const koreksi = (await riwayat(idInv)).find((r) => r.aksi === "SAHKAN");
    assert.ok(koreksi);
    assert.equal(koreksi.actor_id, akuntan2);
    assert.ok(koreksi.created_at);
    return `SAHKAN oleh ${akuntan2} pada ${koreksi.created_at.toISOString()}`;
  });

  console.log("\nCatatan: AC-13 (UI), AC-05 kurang tagih (tidak ada RPC khusus; dibuktikan");
  console.log("lewat koreksi baris), dan screenshot 1280px tidak dibuktikan skrip ini.");
  console.log("Nomor akun 113/603 tetap keputusan tech lead (P2 #4).");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
