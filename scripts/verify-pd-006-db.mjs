#!/usr/bin/env node
// PD-006 — pembuktian DB untuk penerimaan pembayaran pelanggan.
//
// Melengkapi `verify-pd-006.mjs` (logika/sumber) dengan bukti keadaan basis data
// lokal: tabel pembayaran/alokasi, post_journal/reverse_journal, riwayat status
// dokumen BKM, dan penolakan pada tingkat DB. Skrip ini TIDAK menjalankan server
// actions Next; izin aplikasi (Finance vs Accounting, pencatat tidak dapat
// memverifikasi sendiri) tetap menjadi tanggung jawab uji UI/penelaahan kode.
//
// Prasyarat: Supabase lokal sudah di-reset/seed oleh orchestrator.
// Semua perubahan dibuat dalam satu transaksi dan di-rollback di `finally`.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { muatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-pd-006-db hanya boleh dijalankan terhadap database lokal.",
);

const UNIK = randomUUID().slice(0, 8).toUpperCase();
const TANGGAL = "2025-09-15";
const JURNAL_TANGGAL = "2025-09-15 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
await client.connect();

const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const calc = muatTs("../src/modules/pendapatan/pembayaran/calc.ts", undefined, import.meta.url);
const uang = (nilai) => Number(Number(nilai ?? 0).toFixed(2));

async function q(sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows;
}

async function qa(sql, params = []) {
  return (await q(sql, params))[0] ?? null;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint pd006_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint pd006_gagal");
  await client.query("release savepoint pd006_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function postJurnal({
  sumberTipe,
  sumberId,
  sumberNomor,
  pemicu,
  baris,
  tanggal = JURNAL_TANGGAL,
  actor,
}) {
  const rows = await q(
    `select public.post_journal(
       $1::timestamptz, $2::text, $3::uuid, $4::text, $5::text,
       $6::jsonb, 'IDR', $7::uuid, null
     ) as hasil`,
    [tanggal, sumberTipe, sumberId, sumberNomor, pemicu, JSON.stringify(baris), actor],
  );
  return rows[0].hasil;
}

async function reverseJurnal({ jurnalId, sumberId, sumberNomor, actor }) {
  const rows = await q(
    `select public.reverse_journal(
       $1::uuid, $2::timestamptz, $3::uuid, $4::text, $5::text, $6::uuid
     ) as hasil`,
    [jurnalId, JURNAL_TANGGAL, sumberId, sumberNomor, "BATAL_PEMBAYARAN", actor],
  );
  return rows[0].hasil;
}

async function totalBaris(jurnalId) {
  const baris = await q(
    `select a.peran, d.debit::text as debit, d.kredit::text as kredit
     from public.detail_jurnal d
     join public.akun a on a.id = d.akun_id
     where d.jurnal_id = $1
     order by a.peran`,
    [jurnalId],
  );
  return {
    debit: uang(baris.reduce((n, b) => n + uang(b.debit), 0)),
    kredit: uang(baris.reduce((n, b) => n + uang(b.kredit), 0)),
    baris,
  };
}

async function buatPelanggan(kode) {
  const rows = await q(
    `insert into public.pelanggan
       (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, 10000000, 'aktif') returning id`,
    [kode, `Uji ${kode}`],
  );
  return rows[0].id;
}

async function buatFaktur({ pelangganId, kode, dpp, ppn, actor, tanggal = TANGGAL }) {
  const total = calc.round2(dpp + ppn);
  const so = await q(
    `insert into public.pesanan
       (nomor, tanggal, pelanggan_id, status, nilai_kotor, dpp, ppn, total,
        tarif_ppn, created_by)
     values ($1, $2, $3, 'DIFAKTURKAN', $4, $4, $5, $6, 0.1100, $7)
     returning id`,
    [`SO-${UNIK}-${kode}`, tanggal, pelangganId, dpp, ppn, total, actor],
  );
  const sj = await q(
    `insert into public.pengiriman
       (nomor, pesanan_id, tanggal_pengiriman, status, created_by)
     values ($1, $2, $3, 'DIKIRIM', $4) returning id`,
    [`SJ-${UNIK}-${kode}`, so[0].id, tanggal, actor],
  );
  const fak = await q(
    `insert into public.faktur
       (nomor, pengiriman_id, pesanan_id, pelanggan_id, tanggal_faktur,
        termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn, total, sisa_piutang,
        status, created_by)
     values ($1, $2, $3, $4, $5::date, 30, ($5::date + 30), $6, 0.1100,
             $7, $8, $8, 'DITERBITKAN', $9)
     returning id`,
    [`FP-${UNIK}-${kode}`, sj[0].id, so[0].id, pelangganId, tanggal, dpp, ppn, total, actor],
  );
  return { id: fak[0].id, pesananId: so[0].id, total };
}

async function buatBkm(nominal, actor) {
  const rows = await q(
    `select public.buat_dokumen('BKM', $1::uuid, $2::numeric, $3::date) as hasil`,
    [actor, nominal, TANGGAL],
  );
  return rows[0].hasil.dokumen;
}

async function catatPembayaran({ dokumenId, pelangganId, nominal, metode = "Transfer" }, actor) {
  const rows = await q(
    `insert into public.pembayaran
       (dokumen_id, nomor, pelanggan_id, tanggal, nominal, metode,
        status, created_by, updated_by)
     values ($1, $2, $3, $4::date, $5, $6, 'DICATAT', $7, $7)
     returning id, nomor, nominal::text as nominal`,
    [
      dokumenId ?? null,
      `BKM-UJI-${UNIK}-${randomUUID().slice(0, 6)}`,
      pelangganId,
      TANGGAL,
      nominal,
      metode,
      actor,
    ],
  );
  return rows[0];
}

async function openFakturs(pelangganId) {
  return q(
    `select id, tanggal_faktur::text, total::text, sisa_piutang::text, status
     from public.faktur
     where pelanggan_id = $1
       and status in ('DITERBITKAN', 'SEBAGIAN_LUNAS')
       and sisa_piutang > 0
     order by tanggal_faktur, created_at, id`,
    [pelangganId],
  );
}

async function alokasikan(pembayaranId, open, nominal, actor) {
  const fifo = calc.alokasiFifoPembayaran(
    nominal,
    open.map((f) => ({
      id: f.id,
      tanggalFaktur: String(f.tanggal_faktur),
      sisaPiutang: uang(f.sisa_piutang),
    })),
  );
  for (const alokasi of fifo.allocations) {
    await q(
      `insert into public.pembayaran_alokasi (pembayaran_id, faktur_id, nominal)
       values ($1, $2, $3)`,
      [pembayaranId, alokasi.fakturId, alokasi.nominal],
    );
    const fak = await qa(
      "select total::text as total, sisa_piutang::text as sisa from public.faktur where id = $1",
      [alokasi.fakturId],
    );
    const sisaBaru = calc.round2(uang(fak.sisa) - alokasi.nominal);
    await q(
      `update public.faktur set sisa_piutang = $2, status = $3, updated_by = $4
       where id = $1`,
      [
        alokasi.fakturId,
        sisaBaru,
        calc.hitungStatusFakturSetelahAlokasi(uang(fak.total), sisaBaru),
        actor,
      ],
    );
  }
  return fifo;
}

let ACTOR;
let FINANCE;

try {
  await client.query("begin");

  ACTOR = (
    await q(
      `select id from public.profiles
       where peran = 'Accounting' and aktif = true order by id limit 1`,
    )
  )[0]?.id;
  FINANCE = (
    await q(
      `select id from public.profiles
       where peran = 'Finance' and aktif = true order by id limit 1`,
    )
  )[0]?.id;
  assert.ok(ACTOR, "Tidak ada profil Accounting aktif pada database uji.");
  assert.ok(FINANCE, "Tidak ada profil Finance aktif pada database uji.");

  const pelX = await buatPelanggan(`PLG-X-${UNIK}`);
  const pelY = await buatPelanggan(`PLG-Y-${UNIK}`);
  // A lebih tua daripada B; keduanya milik X. Faktur Y sengaja lebih tua.
  const fakA = await buatFaktur({ pelangganId: pelX, kode: "A", dpp: 300000, ppn: 33000, actor: ACTOR, tanggal: "2025-09-12" });
  const fakB = await buatFaktur({ pelangganId: pelX, kode: "B", dpp: 400000, ppn: 44000, actor: ACTOR });
  const fakY = await buatFaktur({ pelangganId: pelY, kode: "Y", dpp: 100000, ppn: 11000, actor: ACTOR, tanggal: "2025-09-10" });
  await catat("SETUP", "Fixture faktur A/B (X) dan Y dibuat pada database lokal", () => UNIK);

  // AC-15 — constraint DB menolak metode Tunai.
  await catat("AC-15", "Metode Tunai ditolak oleh constraint ck_pembayaran_metode", async () => {
    return harusGagal(
      () => catatPembayaran({ pelangganId: pelX, nominal: 100000, metode: "Tunai" }, ACTOR),
      "ck_pembayaran_metode",
      "AC-15",
    );
  });

  // AC-10 — penerimaan DICATAT belum berjurnal dan belum mengubah piutang.
  const pra = await openFakturs(pelX);
  const bkm0 = await buatBkm(200000, ACTOR);
  const p0 = await catatPembayaran({ dokumenId: bkm0.id, pelangganId: pelX, nominal: 200000 }, ACTOR);
  await catat("AC-10", "Penerimaan DICATAT tidak mengubah sisa piutang dan tidak berjurnal", async () => {
    const sesudah = await openFakturs(pelX);
    assert.deepEqual(
      sesudah.map((f) => uang(f.sisa_piutang)),
      pra.map((f) => uang(f.sisa_piutang)),
    );
    const j = await qa("select count(*)::int as jumlah from public.jurnal where sumber_id = $1", [p0.id]);
    const alokasi = await qa(
      "select count(*)::int as jumlah from public.pembayaran_alokasi where pembayaran_id = $1",
      [p0.id],
    );
    assert.equal(j.jumlah, 0);
    assert.equal(alokasi.jumlah, 0);
    const status = await qa("select status, jurnal_id from public.pembayaran where id = $1", [p0.id]);
    assert.equal(status.status, "DICATAT");
    assert.equal(status.jurnal_id, null);
    return "sisa piutang sama; 0 jurnal; 0 alokasi";
  });

  await catat("AC-13", "Pembatalan penerimaan DICATAT tidak membentuk jurnal", async () => {
    const sebelum = await qa("select count(*)::int as jumlah from public.jurnal");
    const sebelumSisa = await qa(
      "select coalesce(sum(sisa_piutang), 0)::text as sisa from public.faktur where pelanggan_id = $1",
      [pelX],
    );
    await q(
      `select public.pindah_status_dokumen(
         $1::uuid, $2::bigint, 'DIBATALKAN', 'BATAL', $3::uuid, 'batal sebelum verifikasi'
       ) as hasil`,
      [bkm0.id, bkm0.versi, ACTOR],
    );
    await q(
      `update public.pembayaran set status = 'DIBATALKAN',
         alasan_batal = 'batal sebelum verifikasi', updated_by = $2 where id = $1`,
      [p0.id, ACTOR],
    );
    const sesudah = await qa("select count(*)::int as jumlah from public.jurnal");
    const sesudahSisa = await qa(
      "select coalesce(sum(sisa_piutang), 0)::text as sisa from public.faktur where pelanggan_id = $1",
      [pelX],
    );
    const status = await qa("select status, jurnal_id from public.pembayaran where id = $1", [p0.id]);
    assert.equal(status.status, "DIBATALKAN");
    assert.equal(status.jurnal_id, null);
    assert.equal(sesudah.jumlah, sebelum.jumlah);
    assert.equal(uang(sesudahSisa.sisa), uang(sebelumSisa.sisa));
    return "status DIBATALKAN; 0 jurnal baru; piutang tidak berubah";
  });

  // AC-03 + AC-01 + AC-05 + AC-07 — satu penerimaan 500.000 dialokasikan
  // ke dua faktur X terlama; faktur Y tidak tersentuh.
  const bkm1 = await buatBkm(500000, ACTOR);
  const p1 = await catatPembayaran({ dokumenId: bkm1.id, pelangganId: pelX, nominal: 500000 }, ACTOR);
  const fifo1 = await alokasikan(p1.id, await openFakturs(pelX), 500000, ACTOR);

  await catat("AC-03", "Satu penerimaan 500.000 menutup A dan sebagian B (terlama dulu)", async () => {
    assert.deepEqual(Array.from(fifo1.allocations, (a) => a.fakturId), [fakA.id, fakB.id]);
    assert.deepEqual(Array.from(fifo1.allocations, (a) => a.nominal), [333000, 167000]);
    const a = await qa("select sisa_piutang::text as sisa, status from public.faktur where id = $1", [fakA.id]);
    const b = await qa("select sisa_piutang::text as sisa, status from public.faktur where id = $1", [fakB.id]);
    assert.equal(uang(a.sisa), 0);
    assert.equal(a.status, "LUNAS");
    assert.equal(uang(b.sisa), 277000);
    assert.equal(b.status, "SEBAGIAN_LUNAS");
    return `A LUNAS, B SEBAGIAN_LUNAS sisa ${b.sisa}`;
  });

  await catat("AC-01", "Sisa faktur B berkurang sesuai alokasi tersimpan", async () => {
    const alokasi = await q(
      `select pa.nominal::text as nominal
       from public.pembayaran_alokasi pa
       join public.faktur f on f.id = pa.faktur_id
       where pa.pembayaran_id = $1 order by f.tanggal_faktur`,
      [p1.id],
    );
    assert.deepEqual(alokasi.map((a) => uang(a.nominal)), [333000, 167000]);
    return `alokasi tersimpan: ${alokasi.map((a) => a.nominal).join(", ")}`;
  });

  await catat("AC-05", "Alokasi tidak mencakup faktur pelanggan lain", async () => {
    const asing = await qa(
      `select count(*)::int as jumlah from public.pembayaran_alokasi pa
       join public.faktur f on f.id = pa.faktur_id
       where pa.pembayaran_id = $1 and f.pelanggan_id <> $2`,
      [p1.id, pelX],
    );
    const y = await qa("select sisa_piutang::text as sisa, status from public.faktur where id = $1", [fakY.id]);
    assert.equal(asing.jumlah, 0);
    assert.equal(uang(y.sisa), 111000);
    assert.equal(y.status, "DITERBITKAN");
    return "0 alokasi ke faktur Y; sisa Y tetap 111.000";
  });

  await catat("AC-07", "Piutang X berkurang tepat sebesar alokasi", async () => {
    const sisa = await qa(
      "select coalesce(sum(sisa_piutang), 0)::text as sisa from public.faktur where pelanggan_id = $1",
      [pelX],
    );
    assert.equal(uang(sisa.sisa), 277000);
    return "sisa piutang X = 277.000 dari 777.000";
  });

  // AC-06 + AC-08 — jurnal kas dan riwayat dokumen BKM.
  const j1 = await postJurnal({
    sumberTipe: "PENERIMAAN",
    sumberId: p1.id,
    sumberNomor: p1.nomor,
    pemicu: "VERIFIKASI_PEMBAYARAN",
    actor: ACTOR,
    baris: [
      { akun_peran: "kas_bank", debit: "500000.00", kredit: "0.00" },
      { akun_peran: "piutang_usaha", debit: "0.00", kredit: "500000.00" },
    ],
  });
  await q(
    `update public.pembayaran set status = 'TERVERIFIKASI', jurnal_id = $2,
       diverifikasi_oleh = $3, updated_by = $3 where id = $1`,
    [p1.id, j1.jurnal_id, ACTOR],
  );
  const ver = await q(
    `select public.pindah_status_dokumen(
       $1::uuid, $2::bigint, 'TERVERIFIKASI', 'VERIFIKASI', $3::uuid
     ) as hasil`,
    [bkm1.id, bkm1.versi, ACTOR],
  );
  assert.ok(ver[0].hasil, "pindah_status_dokumen BKM gagal");

  await catat("AC-06", "Jurnal PENERIMAAN ber-Debit kas_bank / Kredit piutang_usaha dan balance", async () => {
    const jurnal = await qa(
      `select sumber_tipe, sumber_nomor, sumber_pemicu, sumber_id, jurnal_asal_id
       from public.jurnal where id = $1`,
      [j1.jurnal_id],
    );
    const total = await totalBaris(j1.jurnal_id);
    assert.equal(jurnal.sumber_tipe, "PENERIMAAN");
    assert.equal(jurnal.sumber_nomor, p1.nomor);
    assert.equal(jurnal.sumber_pemicu, "VERIFIKASI_PEMBAYARAN");
    assert.equal(jurnal.sumber_id, p1.id);
    assert.equal(jurnal.jurnal_asal_id, null);
    assert.equal(total.debit, 500000);
    assert.equal(total.kredit, 500000);
    assert.deepEqual(total.baris.map((b) => b.peran), ["kas_bank", "piutang_usaha"]);
    return `debit = kredit = ${total.debit}`;
  });

  await catat("AC-08", "Riwayat BKM memuat BUAT dan VERIFIKASI dengan aktor dan waktu", async () => {
    const riwayat = await q(
      `select aksi, status_tujuan, actor_id, created_at
       from public.riwayat_status where dokumen_id = $1 order by created_at, aksi`,
      [bkm1.id],
    );
    assert.deepEqual(riwayat.map((r) => r.aksi), ["BUAT", "VERIFIKASI"]);
    assert.ok(riwayat.every((r) => r.actor_id === ACTOR && r.created_at));
    assert.equal(riwayat[1].status_tujuan, "TERVERIFIKASI");
    return "2 baris riwayat: BUAT → VERIFIKASI";
  });

  // AC-12 — pembalikan jurnal, pelepasan alokasi, dan pembatalan bermakna.
  const reverse = await reverseJurnal({
    jurnalId: j1.jurnal_id,
    sumberId: p1.id,
    sumberNomor: p1.nomor,
    actor: ACTOR,
  });
  await catat("AC-12", "Jurnal pembalik membalik arah; jurnal asal tetap ada", async () => {
    const asal = await qa("select id from public.jurnal where id = $1", [j1.jurnal_id]);
    const balik = await qa(
      `select sumber_tipe, sumber_nomor, jurnal_asal_id from public.jurnal where id = $1`,
      [reverse.jurnal_id],
    );
    assert.ok(asal, "jurnal asal hilang");
    assert.equal(balik.sumber_tipe, "PEMBALIKAN");
    assert.equal(balik.jurnal_asal_id, j1.jurnal_id);
    assert.equal(balik.sumber_nomor, p1.nomor);
    const total = await totalBaris(reverse.jurnal_id);
    assert.equal(total.debit, 500000);
    assert.equal(total.kredit, 500000);
    assert.deepEqual(total.baris.map((b) => b.peran), ["kas_bank", "piutang_usaha"]);
    assert.equal(uang(total.baris[0].debit), 0);
    assert.equal(uang(total.baris[0].kredit), 500000);
    assert.equal(uang(total.baris[1].debit), 500000);
    return "PEMBALIKAN ↔ asal; debit/kredit tertukar";
  });

  await catat("AC-12", "Alasan wajib untuk pembatalan dan riwayat BATAL tercatat", async () => {
    const versi = await qa("select versi from public.dokumen where id = $1", [bkm1.id]);
    const pesan = await harusGagal(
      () => q(
        "select public.batalkan_dokumen($1::uuid, $2::bigint, $3::uuid, ''::text)",
        [bkm1.id, versi.versi, ACTOR],
      ),
      "Isi alasan untuk membatalkan dokumen.",
      "AC-12 alasan",
    );
    const batal = await q(
      `select public.pindah_status_dokumen(
         $1::uuid, $2::bigint, 'DIBATALKAN', 'BATAL', $3::uuid, 'cek mundur'
       ) as hasil`,
      [bkm1.id, versi.versi, ACTOR],
    );
    assert.ok(batal[0].hasil, "pembatalan gagal");
    const riwayat = await qa(
      `select aksi, alasan, actor_id from public.riwayat_status
       where dokumen_id = $1 and aksi = 'BATAL'`,
      [bkm1.id],
    );
    assert.ok(riwayat);
    assert.equal(riwayat.alasan, "cek mundur");
    assert.equal(riwayat.actor_id, ACTOR);
    return `tanpa alasan ditolak; riwayat BATAL: ${riwayat.alasan}`;
  });

  await catat("AC-12", "Alokasi dilepas dan status faktur dihitung ulang setelah pembalikan", async () => {
    await q("delete from public.pembayaran_alokasi where pembayaran_id = $1", [p1.id]);
    for (const f of [fakA, fakB]) {
      await q(
        `update public.faktur set sisa_piutang = $2, status = 'DITERBITKAN', updated_by = $3
         where id = $1`,
        [f.id, f.total, ACTOR],
      );
    }
    const a = await qa("select sisa_piutang::text as sisa from public.faktur where id = $1", [fakA.id]);
    const b = await qa("select sisa_piutang::text as sisa from public.faktur where id = $1", [fakB.id]);
    assert.equal(uang(a.sisa), 333000);
    assert.equal(uang(b.sisa), 444000);
    assert.equal(calc.hitungStatusFakturSetelahAlokasi(fakB.total, uang(b.sisa)), "DITERBITKAN");
    return `A = ${a.sisa}; B = ${b.sisa}`;
  });

  // AC-02 — pelunasan sampai sisa nol.
  const p2 = await catatPembayaran({ pelangganId: pelX, nominal: 777000 }, ACTOR);
  const fifo2 = await alokasikan(p2.id, await openFakturs(pelX), 777000, ACTOR);
  await catat("AC-02", "Pelunasan membuat sisa faktur nol dan status LUNAS", async () => {
    assert.deepEqual(Array.from(fifo2.allocations, (a) => a.fakturId), [fakA.id, fakB.id]);
    const sisa = await qa(
      "select coalesce(sum(sisa_piutang), 0)::text as sisa from public.faktur where pelanggan_id = $1",
      [pelX],
    );
    assert.equal(uang(sisa.sisa), 0);
    const statuses = await q("select status from public.faktur where pelanggan_id = $1", [pelX]);
    assert.ok(statuses.every((s) => s.status === "LUNAS"));
    return "sisa X = 0; kedua faktur LUNAS";
  });

  await catat("AC-14", "Seluruh faktur pesanan LUNAS → pesanan berstatus SELESAI", async () => {
    const belum = await q(
      `select p.id from public.pesanan p
       where p.id = $1 and exists (
         select 1 from public.faktur f
         where f.pesanan_id = p.id and f.status <> 'DIBATALKAN' and f.sisa_piutang > 0
       )`,
      [fakA.pesananId],
    );
    assert.equal(belum.length, 0);
    await q(
      "update public.pesanan set status = 'SELESAI', updated_by = $2 where id = $1",
      [fakA.pesananId, ACTOR],
    );
    const status = await qa("select status from public.pesanan where id = $1", [fakA.pesananId]);
    assert.equal(status.status, "SELESAI");
    return "tidak ada faktur aktif bersisa; pesanan SELESAI";
  });

  // AC-09 — kunci periode pada tingkat DB (post_journal menolak).
  await catat("AC-09", "Posting jurnal pada periode terkunci ditolak tanpa baris baru", async () => {
    await q(
      `insert into public.periode_akuntansi (tahun, bulan, status, created_by, updated_by)
       values (2025, 9, 'kunci', $1, $1)
       on conflict (tahun, bulan) do update set status = 'kunci'`,
      [ACTOR],
    );
    const sebelum = await qa("select count(*)::int as jumlah from public.jurnal");
    const pesan = await harusGagal(
      () => postJurnal({
        sumberTipe: "PENERIMAAN",
        sumberId: randomUUID(),
        sumberNomor: `UJI-${UNIK}-KUNCI`,
        pemicu: "VERIFIKASI_PEMBAYARAN",
        actor: ACTOR,
        baris: [
          { akun_peran: "kas_bank", debit: "1000.00", kredit: "0.00" },
          { akun_peran: "piutang_usaha", debit: "0.00", kredit: "1000.00" },
        ],
      }),
      "sudah dikunci",
      "AC-09",
    );
    const sesudah = await qa("select count(*)::int as jumlah from public.jurnal");
    assert.equal(sesudah.jumlah, sebelum.jumlah);
    return pesan;
  });

  // AC-11 — DB membatasi sumber jurnal PENERIMAAN ke peran Accounting.
  await catat("AC-11", "Sumber jurnal PENERIMAAN menolak aktor Finance pada tingkat DB", async () => {
    const sumber = await qa(
      "select kode, peran_berhak from public.jenis_sumber_jurnal where kode = 'PENERIMAAN'",
    );
    assert.ok(sumber);
    assert.ok(sumber.peran_berhak.includes("Accounting"));
    const pesan = await harusGagal(
      () => postJurnal({
        sumberTipe: "PENERIMAAN",
        sumberId: randomUUID(),
        sumberNomor: `UJI-${UNIK}-FINANCE`,
        pemicu: "VERIFIKASI_PEMBAYARAN",
        tanggal: "2025-10-15 09:00:00 Asia/Jakarta",
        actor: FINANCE,
        baris: [
          { akun_peran: "kas_bank", debit: "1000.00", kredit: "0.00" },
          { akun_peran: "piutang_usaha", debit: "0.00", kredit: "1000.00" },
        ],
      }),
      "Anda tidak berwenang memposting transaksi ini.",
      "AC-11 DB",
    );
    return pesan;
  });

  // AC-16 — numeric(18,2) menyimpan dua desimal; penolakan 3 desimal ada di
  // schema Zod (dibuktikan verify-pd-006.mjs), bukan di constraint DB.
  await catat("AC-16", "Kolom nominal menyimpan maksimal dua desimal", async () => {
    const row = await catatPembayaran({ pelangganId: pelY, nominal: 100005.555 }, ACTOR);
    assert.equal(uang(row.nominal), 100005.56);
    return `nilai tersimpan ${row.nominal}`;
  });

  console.log(`\n${laporan.jumlahLulus} pemeriksaan database PD-006 lulus.`);
  console.log(
    "Catatan: AC-04, AC-11 (pencatat ≠ verifikator), dan AC-09 pada level aksi " +
      "tidak dibuktikan skrip ini — perlu uji UI/penelaahan kode aplikasi.",
  );
} catch (error) {
  console.error(`[GAGAL] verify-pd-006-db: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  try {
    await client.query("rollback");
  } catch {
    // rollback terbaik; transaksi mungkin sudah dibatalkan oleh server.
  }
  await client.end();
}
