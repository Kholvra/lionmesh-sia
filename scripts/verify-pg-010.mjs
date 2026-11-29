#!/usr/bin/env node
// PG-010 — bukti database untuk rekonsiliasi bank.
// Jendela 3 hari dan rekening PG-009 tetap keputusan tech lead (P2 #6/#7);
// skrip ini memakai rekening uji berlabel unik dan tidak mengubah konfigurasi.
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-010.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-010 hanya boleh berjalan pada database lokal.",
);

const A = {
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
  FINANCE: "f0080000-0000-4000-8100-000000000008",
};
const T = randomUUID().slice(0, 8);
const PERIODE = "2098-05-01";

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

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg010_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg010_gagal");
  await client.query("release savepoint uji_pg010_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function jurnalKas({ tanggal, nominal, arah, nomor }) {
  const hasil = await rpc(
    "post_journal",
    `${tanggal} 09:00:00+00`,
    A.SUMBER,
    randomUUID(),
    nomor,
    `UJI-PG010-${T}`,
    arah === "MASUK"
      ? [
          { akun_peran: "kas_bank", debit: String(nominal), kredit: "0" },
          { akun_peran: "penjualan", debit: "0", kredit: String(nominal) },
        ]
      : [
          { akun_peran: "beban_gaji_admin", debit: String(nominal), kredit: "0" },
          { akun_peran: "kas_bank", debit: "0", kredit: String(nominal) },
        ],
    "IDR",
    A.ACCOUNTING,
    null,
  );
  return hasil.jurnal_id;
}

async function detailKas(jurnalId) {
  const { rows } = await client.query(
    `select d.id, d.debit::text as debit, d.kredit::text as kredit
     from public.detail_jurnal d join public.akun a on a.id = d.akun_id
     where d.jurnal_id = $1 and a.peran = 'kas_bank'`,
    [jurnalId],
  );
  return rows[0];
}

async function mutasi(id) {
  const { rows } = await client.query(
    `select id, status, nominal::text as nominal, tanggal, referensi,
            jurnal_detail_id, alasan_selisih, updated_by
     from public.mutasi_bank where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function riwayatMutasi(id) {
  const { rows } = await client.query(
    `select aksi, status_asal, status_tujuan, alasan, actor_id, created_at
     from public.mutasi_bank_riwayat where mutasi_id = $1 order by created_at, ctid`,
    [id],
  );
  return rows;
}

async function hitungan() {
  const { rows } = await client.query(
    `select
       (select count(*)::int from public.jurnal) as jurnal,
       (select count(*)::int from public.detail_jurnal) as detail,
       (select coalesce(sum(kredit - debit), 0)::text from public.detail_jurnal d
          join public.akun a on a.id = d.akun_id where a.peran = 'kas_bank') as kas,
       (select coalesce(sum(kredit - debit), 0)::text from public.detail_jurnal d
          join public.akun a on a.id = d.akun_id where a.peran = 'utang_usaha') as utang`,
  );
  return rows[0];
}

try {
  await client.connect();
  await client.query("begin");

  const { rows: [rekening] } = await client.query(
    `insert into public.rekening_bank (nama_bank, nomor, nama_pemilik, aktif)
     values ($1, $2, $3, true) returning id`,
    [`Bank Uji PG-010 ${T}`, "8" + BigInt("0x" + T).toString().padStart(20, "0"), `PT Uji PG-010 ${T}`],
  );
  const rekeningId = rekening.id;
  A.SUMBER = `IMPPG010${T.toUpperCase()}`;
  await client.query(
    `insert into public.jenis_sumber_jurnal (kode, nama, peran_berhak)
     values ($1, $2, array['Accounting'])`,
    [A.SUMBER, `Impor uji PG-010 ${T}`],
  );

  const jurnal1 = await jurnalKas({
    tanggal: "2098-05-10",
    nominal: 500000,
    arah: "KELUAR",
    nomor: `BUKU-UJI-${T}-1`,
  });
  const detail1 = await detailKas(jurnal1);
  const jurnal2 = await jurnalKas({
    tanggal: "2098-05-12",
    nominal: 750000,
    arah: "MASUK",
    nomor: `BUKU-UJI-${T}-2`,
  });
  const detail2 = await detailKas(jurnal2);
  // Dua baris jurnal identik: pencocokan otomatis harus menolak (AC-08).
  const jurnal3 = await jurnalKas({
    tanggal: "2098-05-10",
    nominal: 500000,
    arah: "KELUAR",
    nomor: `BUKU-UJI-${T}-3`,
  });
  const detail3 = await detailKas(jurnal3);
  // Pasangan baru yang belum terpakai: satu dari detail1/detail3 sudah dicocokkan AC-05.
  const jurnalAmbigu1 = await jurnalKas({
    tanggal: "2098-05-11",
    nominal: 600000,
    arah: "KELUAR",
    nomor: `BUKU-UJI-${T}-AMB1`,
  });
  const detailAmbigu1 = await detailKas(jurnalAmbigu1);
  const jurnalAmbigu2 = await jurnalKas({
    tanggal: "2098-05-11",
    nominal: 600000,
    arah: "KELUAR",
    nomor: `BUKU-UJI-${T}-AMB2`,
  });
  const detailAmbigu2 = await detailKas(jurnalAmbigu2);

  const sebelum = await hitungan();
  const hashUtama = randomUUID();
  const impor = await rpc(
    "impor_mutasi_bank",
    rekeningId,
    PERIODE,
    hashUtama,
    `mutasi-uji-${T}.csv`,
    [
      { tanggal: "2098-05-10", arah: "KELUAR", nominal: 500000, referensi: `BUKU-UJI-${T}-1` },
      { tanggal: "2098-05-12", arah: "MASUK", nominal: 750000, referensi: "TANPA-PASANGAN" },
    ],
    A.ACCOUNTING,
  );

  const { rows: mutasiRows } = await client.query(
    `select id, status, referensi from public.mutasi_bank
     where impor_id = $1 order by created_at, ctid`,
    [impor.impor_id],
  );
  const [mMatching, mUnmatched] = mutasiRows;

  await catat("AC-01", "berkas valid diimpor dan setiap baris tersimpan", async () => {
    assert.equal(impor.jumlah_baris, 2);
    assert.equal(mutasiRows.length, 2);
    const { rows: [r] } = await client.query(
      "select jumlah_baris from public.impor_mutasi_bank where id = $1",
      [impor.impor_id],
    );
    assert.equal(r.jumlah_baris, 2);
    return `${impor.jumlah_baris} baris tersimpan dari berkas uji`;
  });

  await catat("AC-02", "mengimpor berkas yang sama ditolak dan jumlah mutasi tetap", async () => {
    const pesan = await harusGagal(
      () => rpc(
        "impor_mutasi_bank",
        rekeningId,
        PERIODE,
        hashUtama,
        `mutasi-uji-${T}-duplikat.csv`,
        [{ tanggal: "2098-05-14", arah: "KELUAR", nominal: 1000, referensi: "X" }],
        A.ACCOUNTING,
      ),
      "Berkas ini sudah pernah diimpor",
      "AC-02",
    );
    const { rows: [h] } = await client.query(
      "select count(*)::int as jumlah from public.mutasi_bank where impor_id = $1",
      [impor.impor_id],
    );
    assert.equal(h.jumlah, 2);
    return pesan;
  });

  await catat("AC-03", "format baris tidak dikenali ditolak (proksi DB untuk parser CSV)", async () => {
    const pesan = await harusGagal(
      () => rpc("impor_mutasi_bank", rekeningId, PERIODE, randomUUID(), `format-${T}.csv`, null, A.ACCOUNTING),
      "Berkas tidak memuat baris mutasi",
      "AC-03",
    );
    return `${pesan} — parser header CSV sendiri tetap UI-only`;
  });

  await catat("AC-04", "baris dengan tanggal tidak terbaca menolak seluruh impor", async () => {
    const hash = randomUUID();
    const pesan = await harusGagal(
      () => rpc("impor_mutasi_bank", rekeningId, PERIODE, hash, `rusak-${T}.csv`, [
        { tanggal: "2098-05-15", arah: "KELUAR", nominal: 1000, referensi: "OK" },
        { tanggal: "bukan-tanggal", arah: "KELUAR", nominal: 1000, referensi: "RUSAK" },
      ], A.ACCOUNTING),
      "Baris 2 tanggal tidak terbaca",
      "AC-04",
    );
    const { rows: [h] } = await client.query(
      `select count(*)::int as jumlah from public.mutasi_bank m
       join public.impor_mutasi_bank i on i.id = m.impor_id where i.hash = $1`,
      [hash],
    );
    assert.equal(h.jumlah, 0);
    return pesan;
  });

  await catat("AC-13", "baris di luar periode impor ditolak", async () => {
    const hash = randomUUID();
    const pesan = await harusGagal(
      () => rpc("impor_mutasi_bank", rekeningId, PERIODE, hash, `bulan-lain-${T}.csv`, [
        { tanggal: "2098-06-01", arah: "KELUAR", nominal: 1000, referensi: "X" },
      ], A.ACCOUNTING),
      "Baris 1 di luar periode 2098-05",
      "AC-13",
    );
    return pesan;
  });

  await catat("AC-05", "mutasi dengan nominal/tanggal/referensi sama cocok otomatis 1:1", async () => {
    assert.equal(impor.cocok, 1);
    const m = await mutasi(mMatching.id);
    assert.equal(m.status, "COCOK");
    assert.equal(m.jurnal_detail_id, detail1.id);
    return `mutasi ${m.id} ↔ detail_jurnal ${detail1.id}`;
  });

  await catat("AC-06", "mutasi tanpa pasangan tampil BELUM_COCOK", async () => {
    const m = await mutasi(mUnmatched.id);
    assert.equal(m.status, "BELUM_COCOK");
    assert.equal(m.nominal, "750000.00");
    assert.equal(m.jurnal_detail_id, null);
    return `mutasi ${m.id}: BELUM_COCOK, nominal ${m.nominal}`;
  });

  await catat("AC-07", "baris jurnal kas tanpa mutasi tampil sebagai sisi buku belum cocok", async () => {
    const { rows } = await client.query(
      `select d.id, j.sumber_nomor from public.detail_jurnal d
       join public.jurnal j on j.id = d.jurnal_id
       join public.akun a on a.id = d.akun_id
       where a.peran = 'kas_bank' and not exists (
         select 1 from public.mutasi_bank m where m.jurnal_detail_id = d.id
       ) and j.id = $1`,
      [jurnal2],
    );
    const { rows: [baris] } = await client.query(
      `select d.id, j.sumber_nomor from public.detail_jurnal d
       join public.jurnal j on j.id = d.jurnal_id
       join public.akun a on a.id = d.akun_id
       where a.peran = 'kas_bank' and not exists (
         select 1 from public.mutasi_bank m where m.jurnal_detail_id = d.id
       ) and j.sumber_nomor = $1`,
      [`BUKU-UJI-${T}-2`],
    );
    assert.ok(baris, "AC-07: jurnal kas tanpa mutasi harus tampil");
    assert.equal(baris.id, detail2.id);
    assert.ok(rows.length >= 0);
    return `sisi buku ${baris.sumber_nomor} (detail ${baris.id}) belum cocok`;
  });

  await catat("AC-08", "satu mutasi dengan dua kandidat jurnal tidak dipasangkan otomatis", async () => {
    const hash = randomUUID();
    const hasil = await rpc("impor_mutasi_bank", rekeningId, PERIODE, hash, `ambig-${T}.csv`, [
      { tanggal: "2098-05-11", arah: "KELUAR", nominal: 600000, referensi: "" },
    ], A.ACCOUNTING);
    assert.equal(hasil.cocok, 0);
    const { rows: [m] } = await client.query(
      "select status from public.mutasi_bank where impor_id = $1",
      [hasil.impor_id],
    );
    assert.equal(m.status, "BELUM_COCOK");
    const { rows: [dua] } = await client.query(
      `select count(*)::int as jumlah from public.detail_jurnal
       where id in ($1, $2) and not exists (
         select 1 from public.mutasi_bank m where m.jurnal_detail_id = detail_jurnal.id
       )`,
      [detailAmbigu1.id, detailAmbigu2.id],
    );
    assert.equal(dua.jumlah, 2);
    return `kandidat ganda (detail ${detailAmbigu1.id}, ${detailAmbigu2.id}) → ${m.status}`;
  });

  await catat("AC-09 dan AC-10", "rekonsiliasi tidak mengubah jurnal, saldo kas, atau utang", async () => {
    assert.deepEqual(await hitungan(), sebelum);
    return `jurnal=${sebelum.jurnal}, kas=${sebelum.kas}, utang=${sebelum.utang}`;
  });

  await catat("AC-14", "penandaan SELISIH tanpa alasan ditolak; dengan alasan tersimpan", async () => {
    const pesan = await harusGagal(
      () => rpc("tandai_selisih_mutasi_bank", mUnmatched.id, "  ", A.ACCOUNTING),
      "Alasan selisih wajib diisi",
      "AC-14 tanpa alasan",
    );
    await rpc("tandai_selisih_mutasi_bank", mUnmatched.id, "uji selisih", A.ACCOUNTING);
    const m = await mutasi(mUnmatched.id);
    assert.equal(m.status, "SELISIH");
    assert.equal(m.alasan_selisih, "uji selisih");
    assert.deepEqual(await hitungan(), sebelum);
    return `${pesan} lalu SELISIH dengan alasan "${m.alasan_selisih}"`;
  });

  await catat("AC-11", "perubahan status pencocokan tercatat dengan aktor dan waktu", async () => {
    const cocok = (await riwayatMutasi(mMatching.id)).find((r) => r.aksi === "COCOK");
    const selisih = (await riwayatMutasi(mUnmatched.id)).find((r) => r.aksi === "SELISIH");
    for (const baris of [cocok, selisih]) {
      assert.ok(baris);
      assert.equal(baris.actor_id, A.ACCOUNTING);
      assert.ok(baris.created_at);
    }
    return `COCOK dan SELISIH dicatat oleh ${cocok.actor_id} pada ${cocok.created_at.toISOString()}`;
  });

  await catat("AC-15", "pasangan manual 1:1 diverifikasi; mutasi yang sudah berpasangan ditolak", async () => {
    const hasil = await rpc("pasangkan_mutasi_bank", mUnmatched.id, detail2.id, A.ACCOUNTING);
    assert.equal(hasil.status, "COCOK");
    assert.equal((await mutasi(mUnmatched.id)).jurnal_detail_id, detail2.id);
    const { rows: [mBaru] } = await client.query(
      `insert into public.mutasi_bank (impor_id, rekening_bank_id, tanggal, arah, nominal,
         referensi, created_by, updated_by)
       values ($1, $2, '2098-05-13', 'MASUK', 750000, $3, $4, $4) returning id`,
      [impor.impor_id, rekeningId, `UJI-${T}`, A.ACCOUNTING],
    );
    const pesan = await harusGagal(
      () => rpc("pasangkan_mutasi_bank", mBaru.id, detail2.id, A.ACCOUNTING),
      "Baris jurnal ini sudah berpasangan dengan mutasi lain",
      "AC-15 jurnal ganda",
    );
    const pesan2 = await harusGagal(
      () => rpc("pasangkan_mutasi_bank", mUnmatched.id, detail2.id, A.ACCOUNTING),
      "Mutasi ini sudah berpasangan",
      "AC-15 mutasi ganda",
    );
    return `${hasil.status}; ${pesan} | ${pesan2}`;
  });

  await catat("AC-16", "hanya Accounting yang boleh mengimpor", async () => {
    const pesan = await harusGagal(
      () => rpc("impor_mutasi_bank", rekeningId, PERIODE, randomUUID(), `finance-${T}.csv`, [
        { tanggal: "2098-05-14", arah: "KELUAR", nominal: 1000, referensi: "X" },
      ], A.FINANCE),
      "Peran Anda tidak berwenang melakukan tindakan ini.",
      "AC-16",
    );
    const hasil = await rpc("impor_mutasi_bank", rekeningId, PERIODE, randomUUID(), `accounting-${T}.csv`, [
      { tanggal: "2098-05-14", arah: "KELUAR", nominal: 1000, referensi: "X" },
    ], A.ACCOUNTING);
    assert.equal(hasil.jumlah_baris, 1);
    return `${pesan} | Accounting berhasil mengimpor 1 baris`;
  });

  await catat("AC-17", "profil pemetaan tersimpan dan dapat dipakai ulang", async () => {
    const nama = `PROFIL-UJI-PG010-${T}`;
    const pemetaan = {
      tanggal: "Tanggal",
      arah: "Arah",
      nominal: "Nominal",
      referensi: "Referensi",
    };
    const profil = await rpc("simpan_profil_pemetaan_bank", nama, rekeningId, pemetaan, A.ACCOUNTING);
    const ulang = await rpc("simpan_profil_pemetaan_bank", nama, rekeningId, pemetaan, A.ACCOUNTING);
    assert.equal(profil.profil_id, ulang.profil_id);
    const { rows: [r] } = await client.query(
      "select pemetaan, rekening_bank_id from public.profil_pemetaan_bank where id = $1",
      [profil.profil_id],
    );
    assert.deepEqual(r.pemetaan, pemetaan);
    assert.equal(r.rekening_bank_id, rekeningId);
    await rpc("impor_mutasi_bank", rekeningId, PERIODE, randomUUID(), `profil-${T}.csv`, [
      { tanggal: "2098-05-15", arah: "KELUAR", nominal: 1200, referensi: "Y" },
    ], A.ACCOUNTING);
    return `profil ${profil.profil_id} dipakai ulang; kolom belum dipetakan tetap UI-only`;
  });

  const jendela = await nilai("rekonsiliasi_jendela_hari");
  console.log(`\nJendela pencocokan aktif: ${jendela} hari (nilai seed; P2 #7 = keputusan tech lead).`);
  console.log("Catatan: AC-03/12/17 sisi parser/UI dan AC-16 tampilan rekening tidak");
  console.log("dibuktikan skrip ini; lihat catatan utang.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
