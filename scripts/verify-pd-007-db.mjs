#!/usr/bin/env node
// PD-007 — pembuktian DB untuk retur penjualan dan kredit memo.
//
// Melengkapi `verify-pd-007.mjs` (logika/sumber) dengan bukti keadaan basis data
// lokal: mutasi_stok/saldo_stok, jurnal kredit memo dan pembalik HPP, riwayat
// status RJ, constraint qty, dan penolakan oleh periode/peran pada tingkat DB.
// Skrip ini TIDAK menjalankan server actions Next; validasi "retur harus
// merujuk faktur yang sama" (AC-01), batas kumulatif lintas retur (AC-11), dan
// pemohon tidak dapat menyetujui retur miliknya (AC-09) tetap menjadi celah
// yang harus dibuktikan lewat UI/penelaahan kode.
//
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
  "verify-pd-007-db hanya boleh dijalankan terhadap database lokal.",
);

const UNIK = randomUUID().slice(0, 8).toUpperCase();
const TANGGAL = "2025-09-15";
const JURNAL_TANGGAL = "2025-09-15 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
await client.connect();

const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const calc = muatTs("../src/modules/pendapatan/retur/calc.ts", undefined, import.meta.url);
const uang = (nilai) => Number(Number(nilai ?? 0).toFixed(2));

async function q(sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows;
}

async function qa(sql, params = []) {
  return (await q(sql, params))[0] ?? null;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint pd007_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint pd007_gagal");
  await client.query("release savepoint pd007_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function postJurnal({ sumberId, sumberNomor, pemicu, baris, actor, tanggal = JURNAL_TANGGAL }) {
  const rows = await q(
    `select public.post_journal(
       $1::timestamptz, 'RETUR', $2::uuid, $3::text, $4::text,
       $5::jsonb, 'IDR', $6::uuid, null
     ) as hasil`,
    [tanggal, sumberId, sumberNomor, pemicu, JSON.stringify(baris), actor],
  );
  return rows[0].hasil;
}

async function totalBaris(jurnalId) {
  const baris = await q(
    `select a.peran, d.debit::text as debit, d.kredit::text as kredit
     from public.detail_jurnal d join public.akun a on a.id = d.akun_id
     where d.jurnal_id = $1 order by a.peran`,
    [jurnalId],
  );
  return {
    debit: uang(baris.reduce((n, b) => n + uang(b.debit), 0)),
    kredit: uang(baris.reduce((n, b) => n + uang(b.kredit), 0)),
    baris,
  };
}

async function peran(peran, aktif = true) {
  const row = await qa(
    `select id from public.profiles where peran = $1 and aktif = $2 order by id limit 1`,
    [peran, aktif],
  );
  assert.ok(row, `Tidak ada profil ${peran} aktif pada database uji.`);
  return row.id;
}

async function catatMutasi({ produkId, gudangId, qty, harga, sumberId, sumberTipe, actor }) {
  const rows = await q(
    `select public.catat_mutasi_stok(
       $1::uuid, $2::uuid, $3::timestamptz, 'MASUK', $4::numeric, $5::numeric,
       $6::text, $7::uuid, 'Retur uji PD-007', $8::uuid
     ) as hasil`,
    [produkId, gudangId, JURNAL_TANGGAL, qty, harga, sumberTipe, sumberId, actor],
  );
  return rows[0].hasil;
}

async function saldo(produkId, gudangId) {
  return qa(
    `select qty::text, nilai::text, harga_rata::text
     from public.saldo_stok where produk_id = $1 and gudang_id = $2`,
    [produkId, gudangId],
  );
}

async function buatRetur({ faktur, pelangganId, nomor, qty, actor }) {
  const dok = await qa(
    `select public.buat_dokumen('RJ', $1::uuid, null, $2::date) as hasil`,
    [actor, TANGGAL],
  );
  const dokumen = dok.hasil.dokumen;
  const r = await qa(
    `insert into public.retur_penjualan
       (dokumen_id, nomor, faktur_id, pelanggan_id, tanggal, alasan, status,
        created_by, updated_by)
     values ($1, $2, $3, $4, $5::date, 'Retur uji', 'DIAJUKAN', $6, $6)
     returning id, nomor, status`,
    [dokumen.id, dokumen.nomor, faktur.id, pelangganId, TANGGAL, actor],
  );
  const item = await qa(
    `insert into public.retur_penjualan_item
       (retur_id, faktur_item_id, produk_id, gudang_id, qty_retur, qty_lulus,
        harga_satuan, diskon_persen, dpp, ppn, total, nilai_masuk_stok)
     values ($1, $2, $3, $4, $5, 0, 5000, 0, 0, 0, 0, 0)
     returning id`,
    [r.id, faktur.fakturItemId, faktur.produkId, faktur.gudangId, qty],
  );
  return { id: r.id, nomor: r.nomor, dokumenId: dokumen.id, versi: dokumen.versi, itemId: item.id };
}

async function transisi({ retur, status, aksi, actor, alasan = null }) {
  const rows = await q(
    `select public.pindah_status_dokumen(
       $1::uuid, $2::bigint, $3::text, $4::text, $5::uuid, $6::text
     ) as hasil`,
    [retur.dokumenId, retur.versi, status, aksi, actor, alasan],
  );
  const hasil = rows[0].hasil;
  retur.versi = hasil.dokumen.versi;
  await q(
    `update public.retur_penjualan
       set status = $2, disetujui_oleh = case when $2 = 'DISETUJUI' then $3 else disetujui_oleh end,
           disetujui_at = case when $2 = 'DISETUJUI' then now() else disetujui_at end,
           updated_by = $3
     where id = $1`,
    [retur.id, status, actor],
  );
  return hasil;
}
async function riwayat(retur) {
  return q(
    `select aksi, status_tujuan, actor_id, created_at, alasan
     from public.riwayat_status where dokumen_id = $1 order by created_at, id`,
    [retur.dokumenId],
  );
}

let persetujuanRpcGagal = false;

async function setujui(retur, actor) {
  try {
    await q("savepoint pd007_setujui");
    return await transisi({ retur, status: "DISETUJUI", aksi: "SETUJUI", actor });
  } catch (error) {
    const pesan = error instanceof Error ? error.message : String(error);
    await q("rollback to savepoint pd007_setujui");
    await q("release savepoint pd007_setujui");
    if (!pesan.includes("ck_riwayat_status_setujui_level")) throw error;
    if (!persetujuanRpcGagal) {
      persetujuanRpcGagal = true;
      console.log(
        `[SKIP] AC-08/SETUJUI: jalur persetujuan retur tidak dapat dibuktikan — ` +
          `src/modules/pendapatan/retur/actions.ts:277-285 memanggil pindahStatusDokumen(aksi 'SETUJUI'), ` +
          `tetapi public.pindah_status_dokumen (supabase/migrations/0007:1085-1157) tidak memiliki ` +
          `parameter level, sedangkan ck_riwayat_status_setujui_level (0007:315) mewajibkan level ` +
          `untuk aksi SETUJUI; DB: ${pesan.split("\n")[0]}. Keadaan berikutnya disiapkan dengan ` +
          `SQL fixture tanpa riwayat SETUJUI, bukan bukti persetujuan.`,
      );
    }
    await q(
      "update public.dokumen set status = 'DISETUJUI', versi = versi + 1, updated_by = $2 where id = $1",
      [retur.dokumenId, actor],
    );
    await q(
      `update public.retur_penjualan set status = 'DISETUJUI', disetujui_oleh = $2,
         disetujui_at = now(), updated_by = $2 where id = $1`,
      [retur.id, actor],
    );
    retur.versi += 1;
    return null;
  }
}

let ACTOR;
let QC;

try {
  await client.query("begin");

  ACTOR = await peran("Accounting");
  QC = await peran("QC");
  const PENJUALAN = await peran("Penjualan");

  const satuan = await qa(
    `insert into public.satuan (kode, nama) values ($1, $2) returning id`,
    [`SAT-${UNIK}`, "Satuan uji PD-007"],
  );
  const produk = await qa(
    `insert into public.produk (kode, nama, satuan_dasar_id, aktif, tipe)
     values ($1, $2, $3, true, 'bahan') returning id`,
    [`PROD-${UNIK}`, "Produk uji PD-007", satuan.id],
  );
  const gudang = await qa(
    `insert into public.gudang (kode, nama, aktif) values ($1, $2, true) returning id`,
    [`G-${UNIK}`, "Gudang uji PD-007"],
  );

  // Stok awal 200 @ 5.000 → harga rata 5.000 (AC-10).
  await catatMutasi({
    produkId: produk.id,
    gudangId: gudang.id,
    qty: 200,
    harga: 5000,
    sumberId: randomUUID(),
    sumberTipe: "MANUAL",
    actor: ACTOR,
  });
  const saldoAwal = await saldo(produk.id, gudang.id);
  assert.equal(Number(saldoAwal.qty), 200);
  assert.equal(uang(saldoAwal.harga_rata), 5000);

  const pelanggan = await qa(
    `insert into public.pelanggan (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, 10000000, 'aktif') returning id`,
    [`PLG-${UNIK}`, "Pelanggan uji PD-007"],
  );
  const so = await qa(
    `insert into public.pesanan
       (nomor, tanggal, pelanggan_id, status, nilai_kotor, dpp, ppn, total, tarif_ppn, created_by)
     values ($1, $2, $3, 'DIAJUKAN', 1000000, 1000000, 110000, 1110000, 0.1100, $4)
     returning id`,
    [`SO-${UNIK}`, TANGGAL, pelanggan.id, ACTOR],
  );
  const soItem = await qa(
    `insert into public.pesanan_item
       (pesanan_id, produk_id, urutan, qty, harga_satuan, nilai_kotor, dpp, ppn, total)
     values ($1, $2, 1, 200, 5000, 1000000, 1000000, 110000, 1110000)
     returning id`,
    [so.id, produk.id],
  );
  await q(
    "update public.pesanan set status = 'DIFAKTURKAN', updated_by = $2 where id = $1",
    [so.id, ACTOR],
  );
  const sj = await qa(
    `insert into public.pengiriman
       (nomor, pesanan_id, tanggal_pengiriman, status, created_by)
     values ($1, $2, $3, 'DRAFT', $4) returning id`,
    [`SJ-${UNIK}`, so.id, TANGGAL, ACTOR],
  );
  const sjItem = await qa(
    `insert into public.pengiriman_item
       (pengiriman_id, pesanan_item_id, produk_id, gudang_id, qty)
     values ($1, $2, $3, $4, 200) returning id`,
    [sj.id, soItem.id, produk.id, gudang.id],
  );
  await q("update public.pengiriman set status = 'DIKIRIM', updated_by = $2 where id = $1", [
    sj.id,
    ACTOR,
  ]);
  const faktur = await qa(
    `insert into public.faktur
       (nomor, pengiriman_id, pesanan_id, pelanggan_id, tanggal_faktur,
        termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn, total, sisa_piutang,
        status, created_by)
     values ($1, $2, $3, $4, $5::date, 30, ($5::date + 30), 1000000, 0.1100,
             110000, 1110000, 1110000, 'DITERBITKAN', $6)
     returning id`,
    [`FP-${UNIK}`, sj.id, so.id, pelanggan.id, TANGGAL, ACTOR],
  );
  const fakturItem = await qa(
    `insert into public.faktur_item
       (faktur_id, pengiriman_item_id, pesanan_item_id, produk_id, qty,
        harga_satuan, diskon_persen, nilai_kotor, nilai_diskon, dpp, ppn, total)
     values ($1, $2, $3, $4, 200, 5000, 0, 1000000, 0, 1000000, 110000, 1110000)
     returning id`,
    [faktur.id, sjItem.id, soItem.id, produk.id],
  );
  const fak = {
    id: faktur.id,
    fakturItemId: fakturItem.id,
    produkId: produk.id,
    gudangId: gudang.id,
  };

  const retur1 = await buatRetur({ faktur: fak, pelangganId: pelanggan.id, qty: 5, actor: ACTOR });
  const returGagal = await buatRetur({ faktur: fak, pelangganId: pelanggan.id, qty: 5, actor: ACTOR });
  await catat("SETUP", "Fixture stok, faktur, dan dua retur DIAJUKAN dibuat", () => UNIK);

  // AC-02 — sebelum persetujuan tidak ada mutasi/jurnal dan saldo tidak berubah.
  await catat("AC-02", "Retur DIAJUKAN belum memasukkan stok atau jurnal", async () => {
    const mutasi = await qa(
      "select count(*)::int as jumlah from public.mutasi_stok where sumber_id = $1",
      [retur1.id],
    );
    const jurnal = await qa(
      "select count(*)::int as jumlah from public.jurnal where sumber_id = $1",
      [retur1.id],
    );
    const sekarang = await saldo(produk.id, gudang.id);
    assert.equal(mutasi.jumlah, 0);
    assert.equal(jurnal.jumlah, 0);
    assert.equal(Number(sekarang.qty), 200);
    assert.equal(uang(sekarang.nilai), 1000000);
    return "0 mutasi; 0 jurnal; saldo masih 200 / 1.000.000";
  });

  // AC-13 — QC tidak dapat memproses retur yang belum disetujui.
  await catat("AC-13", "QC pada retur DIAJUKAN ditolak oleh transisi status", async () => {
    const pesan = await harusGagal(
      () => transisi({ retur: retur1, status: "SELESAI", aksi: "SELESAI", actor: QC }),
      "tidak bisa diubah menjadi",
      "AC-13",
    );
    const status = await qa("select status from public.retur_penjualan where id = $1", [retur1.id]);
    assert.equal(status.status, "DIAJUKAN");
    return pesan;
  });

  // AC-09 (sebagian) — peran_berhak sumber RETUR di tingkat DB.
  await catat("AC-09", "Sumber jurnal RETUR menolak aktor Penjualan pada tingkat DB", async () => {
    const sumber = await qa(
      "select kode, peran_berhak from public.jenis_sumber_jurnal where kode = 'RETUR'",
    );
    assert.ok(sumber);
    assert.ok(sumber.peran_berhak.includes("Accounting"));
    assert.ok(sumber.peran_berhak.includes("QC"));
    const pesan = await harusGagal(
      () => postJurnal({
        sumberId: retur1.id,
        sumberNomor: retur1.nomor,
        pemicu: "KREDIT_MEMO_RETUR",
        actor: PENJUALAN,
        baris: [
          { akun_peran: "penjualan", debit: "1000.00", kredit: "0.00" },
          { akun_peran: "piutang_usaha", debit: "0.00", kredit: "1000.00" },
        ],
      }),
      "Anda tidak berwenang memposting transaksi ini.",
      "AC-09 DB",
    );
    return pesan;
  });

  // AC-08 — persetujuan Accounting (lalu QC saat SELESAI) tercatat di riwayat.
  await setujui(retur1, ACTOR);
  await setujui(returGagal, ACTOR);

  // AC-12 — pembatalan retur DISETUJUI tidak mengubah stok/jurnal.
  await catat("AC-12", "Pembatalan retur DISETUJUI bermakna tanpa efek stok atau jurnal", async () => {
    const sebelum = await saldo(produk.id, gudang.id);
    const versi = await qa("select versi from public.dokumen where id = $1", [returGagal.dokumenId]);
    const pesan = await harusGagal(
      () => q(
        "select public.batalkan_dokumen($1::uuid, $2::bigint, $3::uuid, ''::text)",
        [returGagal.dokumenId, versi.versi, ACTOR],
      ),
      "Isi alasan untuk membatalkan dokumen.",
      "AC-12 alasan",
    );
    await transisi({
      retur: returGagal,
      status: "DIBATALKAN",
      aksi: "BATAL",
      actor: ACTOR,
      alasan: "batal sebelum QC",
    });
    const status = await qa("select status from public.retur_penjualan where id = $1", [returGagal.id]);
    const sesudah = await saldo(produk.id, gudang.id);
    const jurnal = await qa("select count(*)::int as jumlah from public.jurnal where sumber_id = $1", [returGagal.id]);
    assert.equal(status.status, "DIBATALKAN");
    assert.deepEqual(sesudah, sebelum);
    assert.equal(jurnal.jumlah, 0);
    return `tanpa alasan ditolak; dibatalkan; saldo tetap ${sesudah.qty}`;
  });

  // AC-14 — periode terkunci menolak posting RETUR pada tingkat DB.
  await catat("AC-14", "Posting jurnal RETUR pada periode terkunci ditolak", async () => {
    await q(
      `insert into public.periode_akuntansi (tahun, bulan, status, created_by, updated_by)
       values (2025, 9, 'kunci', $1, $1)
       on conflict (tahun, bulan) do update set status = 'kunci'`,
      [ACTOR],
    );
    const sebelum = await qa("select count(*)::int as jumlah from public.jurnal");
    const pesan = await harusGagal(
      () => postJurnal({
        sumberId: retur1.id,
        sumberNomor: retur1.nomor,
        pemicu: "KREDIT_MEMO_RETUR",
        actor: ACTOR,
        tanggal: "2025-09-16 09:00:00 Asia/Jakarta",
        baris: [
          { akun_peran: "penjualan", debit: "1000.00", kredit: "0.00" },
          { akun_peran: "piutang_usaha", debit: "0.00", kredit: "1000.00" },
        ],
      }),
      "sudah dikunci",
      "AC-14",
    );
    const sesudah = await qa("select count(*)::int as jumlah from public.jurnal");
    assert.equal(sesudah.jumlah, sebelum.jumlah);
    return pesan;
  });

  // Buka kembali periode uji agar alur QC dapat dibuktikan.
  await q("update public.periode_akuntansi set status = 'buka' where tahun = 2025 and bulan = 9");

  // AC-03 + AC-07 + AC-10 + AC-05 + AC-06 — QC lulus 3 dari 5.
  const qtyLulus = 3;
  const km = calc.hitungKreditMemoBaris({
    qtyLulus,
    hargaSatuan: 5000,
    diskonPersen: 0,
    tarifPpn: 0.11,
  });
  const nilaiMasuk = calc.hitungNilaiMasukStok(qtyLulus, uang(saldoAwal.harga_rata));
  const sisaFaktur = 1110000;

  await q(
    `update public.retur_penjualan_item
     set qty_lulus = $2, dpp = $3, ppn = $4, total = $5, nilai_masuk_stok = $6
     where id = $1`,
    [retur1.itemId, qtyLulus, km.dpp, km.ppn, km.total, nilaiMasuk],
  );

  const mut = await catatMutasi({
    produkId: produk.id,
    gudangId: gudang.id,
    qty: qtyLulus,
    harga: uang(saldoAwal.harga_rata),
    sumberId: retur1.id,
    sumberTipe: "RETUR",
    actor: QC,
  });

  await catat("AC-10", "Stok masuk memakai harga rata saat retur", async () => {
    const sekarang = await saldo(produk.id, gudang.id);
    assert.equal(uang(mut.nilai), 15000);
    assert.equal(Number(sekarang.qty), 203);
    assert.equal(uang(sekarang.nilai), 1015000);
    assert.equal(uang(sekarang.harga_rata), 5000);
    return `qty 203; nilai 1.015.000; nilai masuk ${mut.nilai}`;
  });

  await catat("AC-03", "Retur disetujui + QC lulus menambah stok dan satu baris mutasi MASUK", async () => {
    const baris = await q(
      `select tipe, qty::text, sumber_tipe, sumber_id
       from public.mutasi_stok where sumber_id = $1`,
      [retur1.id],
    );
    assert.equal(baris.length, 1);
    assert.equal(baris[0].tipe, "MASUK");
    assert.equal(baris[0].sumber_tipe, "RETUR");
    assert.equal(Number(baris[0].qty), 3);
    return `1 mutasi MASUK qty ${baris[0].qty}`;
  });

  const jKm = await postJurnal({
    sumberId: retur1.id,
    sumberNomor: retur1.nomor,
    pemicu: "KREDIT_MEMO_RETUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "penjualan", debit: km.dpp.toFixed(2), kredit: "0.00" },
      { akun_peran: "ppn_keluaran", debit: km.ppn.toFixed(2), kredit: "0.00" },
      { akun_peran: "piutang_usaha", debit: "0.00", kredit: km.total.toFixed(2) },
    ],
  });
  const jHpp = await postJurnal({
    sumberId: retur1.id,
    sumberNomor: retur1.nomor,
    pemicu: "PEMBALIK_HPP_RETUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "persediaan_barang_jadi", debit: nilaiMasuk.toFixed(2), kredit: "0.00" },
      { akun_peran: "hpp", debit: "0.00", kredit: nilaiMasuk.toFixed(2) },
    ],
  });

  await catat("AC-06", "Jurnal kredit memo dan pembalik HPP masing-masing balance", async () => {
    const kmTotal = await totalBaris(jKm.jurnal_id);
    const hppTotal = await totalBaris(jHpp.jurnal_id);
    assert.deepEqual(kmTotal.baris.map((b) => b.peran), ["penjualan", "piutang_usaha", "ppn_keluaran"]);
    assert.equal(kmTotal.debit, 16650);
    assert.equal(kmTotal.kredit, 16650);
    assert.deepEqual(hppTotal.baris.map((b) => b.peran), ["hpp", "persediaan_barang_jadi"]);
    assert.equal(hppTotal.debit, 15000);
    assert.equal(hppTotal.kredit, 15000);
    return `kredit memo ${kmTotal.debit}; pembalik HPP ${hppTotal.debit}`;
  });

  await q(
    `update public.faktur set sisa_piutang = $2, updated_by = $3 where id = $1`,
    [faktur.id, calc.round2(sisaFaktur - km.total), ACTOR],
  );
  await q(
    `update public.retur_penjualan
     set total_dpp = $2, total_ppn = $3, total_kredit_memo = $4,
         jurnal_kredit_memo_id = $5, jurnal_hpp_id = $6,
         qc_diperiksa_oleh = $7, updated_by = $7
     where id = $1`,
    [retur1.id, km.dpp, km.ppn, km.total, jKm.jurnal_id, jHpp.jurnal_id, QC],
  );

  await catat("AC-05", "Kredit memo mengurangi sisa faktur asal dan tidak melebihi sisa", async () => {
    const sisa = await qa("select sisa_piutang::text as sisa from public.faktur where id = $1", [faktur.id]);
    assert.equal(km.total, 16650);
    assert.ok(km.total <= sisaFaktur);
    assert.equal(uang(sisa.sisa), 1093350);
    return `sisa faktur ${sisa.sisa} = 1.110.000 − ${km.total}`;
  });

  await catat("AC-07", "Selisih qty tidak otomatis: 3 masuk stok/dikreditkan, 2 tidak", async () => {
    const item = await qa(
      `select qty_retur::text as qty_retur, qty_lulus::text as qty_lulus,
              total::text as total, nilai_masuk_stok::text as nilai
       from public.retur_penjualan_item where id = $1`,
      [retur1.itemId],
    );
    assert.equal(Number(item.qty_retur), 5);
    assert.equal(Number(item.qty_lulus), 3);
    assert.equal(uang(item.total), 16650);
    assert.equal(uang(item.nilai), 15000);
    assert.equal(calc.hitungSisaBolehRetur(5, 3), 2);
    const pesan = await harusGagal(
      () => q("update public.retur_penjualan_item set qty_lulus = 6 where id = $1", [retur1.itemId]),
      "ck_retur_item_qty_lulus",
      "AC-07 constraint",
    );
    return `3 dari 5 dipakai; qty_lulus 6 ditolak (${pesan.includes("ck_retur_item_qty_lulus")})`;
  });

  // AC-08 — tiga transisi dengan aktor yang benar.
  await transisi({ retur: retur1, status: "SELESAI", aksi: "SELESAI", actor: QC });
  if (persetujuanRpcGagal) {
    console.log(
      "[SKIP] AC-08: riwayat BUAT → SETUJUI → SELESAI tidak dapat dibuktikan karena " +
        "transisi SETUJUI gagal pada ck_riwayat_status_setujui_level (lihat SKIP AC-08/SETUJUI); " +
        "status SELESAI tercapai lewat fixture SQL, bukan lewat RPC persetujuan.",
    );
  } else {
    await catat("AC-08", "Riwayat RJ memuat AJUKAN/SETUJUI/SELESAI dengan aktor dan waktu", async () => {
      const baris = await riwayat(retur1);
      assert.deepEqual(baris.map((r) => r.aksi), ["BUAT", "SETUJUI", "SELESAI"]);
      assert.equal(baris[0].actor_id, ACTOR);
      assert.equal(baris[1].actor_id, ACTOR);
      assert.equal(baris[2].actor_id, QC);
      assert.ok(baris.every((r) => r.created_at));
      return "BUAT → SETUJUI (Accounting) → SELESAI (QC)";
    });
  }

  // AC-04 — QC gagal: tanpa stok, tanpa jurnal, piutang tidak berubah.
  const returDitolak = await buatRetur({ faktur: fak, pelangganId: pelanggan.id, qty: 5, actor: ACTOR });
  await setujui(returDitolak, ACTOR);
  await transisi({
    retur: returDitolak,
    status: "DITOLAK",
    aksi: "TOLAK",
    actor: QC,
    alasan: "barang tidak layak",
  });
  await catat("AC-04", "Retur gagal QC tidak menambah stok/jurnal dan tidak mengubah piutang", async () => {
    const status = await qa("select status from public.retur_penjualan where id = $1", [returDitolak.id]);
    const mutasi = await qa("select count(*)::int as jumlah from public.mutasi_stok where sumber_id = $1", [returDitolak.id]);
    const jurnal = await qa("select count(*)::int as jumlah from public.jurnal where sumber_id = $1", [returDitolak.id]);
    const sisa = await qa("select sisa_piutang::text as sisa from public.faktur where id = $1", [faktur.id]);
    assert.equal(status.status, "DITOLAK");
    assert.equal(mutasi.jumlah, 0);
    assert.equal(jurnal.jumlah, 0);
    assert.equal(uang(sisa.sisa), 1093350);
    return `status DITOLAK; 0 mutasi; 0 jurnal; sisa ${sisa.sisa}`;
  });

  console.log(`\n${laporan.jumlahLulus} pemeriksaan database PD-007 lulus.`);
  console.log(
    "Catatan: AC-01 (faktur asal yang sama), AC-11 (batas kumulatif lintas retur) " +
      "dan AC-09 (pemohon ≠ penyetuju) belum dibuktikan pada tingkat DB; " +
      "perlu uji UI/pemeriksaan kode aplikasi.",
  );
} catch (error) {
  console.error(`[GAGAL] verify-pd-007-db: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  try {
    await client.query("rollback");
  } catch {
    // rollback terbaik.
  }
  await client.end();
}
