#!/usr/bin/env node
// Adds one coherent example for every SO/SJ status that the existing demo
// chains do not cover. Every transition goes through core/dokumen; stock and
// journal effects use the same core services as the application.
import {
  ACTOR,
  GUDANG_UTAMA,
  buatDokumen,
  bukaDatabase,
  catatMutasi,
  dokumen,
  mulaiTransaksi,
  pastikan,
  pindahStatus,
  postJurnal,
  qa,
  rpc,
  tutupDatabase,
} from "./lib/demo-status.mjs";

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();

const PRODUK = "DEMO2026-F-FG";
const HARGA = 20000;
const QTY = 2;
const TARIF_PPN = 0.11;
const TANGGAL = "2026-11-30";

function nilai(qty) {
  const dpp = qty * HARGA;
  const ppn = Math.round(dpp * TARIF_PPN * 100) / 100;
  return { dpp, ppn, total: dpp + ppn };
}

async function produk() {
  const row = await qa(db, "select id from public.produk where kode=$1", [PRODUK]);
  pastikan(row, `Produk ${PRODUK} belum tersedia. Jalankan seed demo lengkap dulu.`);
  return row.id;
}

async function pelanggan(kode, batas) {
  const row = await qa(
    db,
    `insert into public.pelanggan (kode_pelanggan,nama,termin_hari,batas_kredit,status)
     values ($1,$2,30,$3,'aktif') returning id`,
    [kode, `Pelanggan status ${kode}`, batas],
  );
  return row.id;
}

async function pesanan(pelangganId, produkId, status, qty = QTY) {
  const n = nilai(qty);
  const dok = await buatDokumen(db, "SO", ACTOR.PENJUALAN, n.total, TANGGAL);
  const header = await qa(
    db,
    `insert into public.pesanan
       (dokumen_id,nomor,tanggal,pelanggan_id,termin_hari,status,nilai_kotor,diskon_total,dpp,ppn,total,tarif_ppn,created_by,updated_by)
     values ($1,$2,$3,$4,30,'DRAFT',$5,0,$5,$6,$7,$8,$9,$9) returning id`,
    [dok.id, dok.nomor, TANGGAL, pelangganId, n.dpp, n.ppn, n.total, TARIF_PPN, ACTOR.PENJUALAN],
  );
  const item = await qa(
    db,
    `insert into public.pesanan_item
       (pesanan_id,produk_id,urutan,qty,harga_satuan,diskon_persen,nilai_kotor,diskon_nilai,dpp,ppn,total)
     values ($1,$2,1,$3,$4,0,$5,0,$5,$6,$7) returning id`,
    [header.id, produkId, qty, HARGA, n.dpp, n.ppn, n.total],
  );
  return { dok, id: header.id, itemId: item.id, qty, ...n, status };
}

async function ubahPesanan(id, status) {
  await db.query("update public.pesanan set status=$2,updated_by=$3 where id=$1", [
    id,
    status,
    ACTOR.PENJUALAN,
  ]);
}

async function verifikasi(so) {
  await pindahStatus(db, so.dok.id, "VERIFIED", "VERIFIKASI", ACTOR.MANAJEMEN);
  await db.query(
    "update public.pesanan set status='VERIFIED',verified_by=$2,verified_at=now(),updated_by=$2 where id=$1",
    [so.id, ACTOR.MANAJEMEN],
  );
}

async function alokasi(so) {
  await db.query(
    `insert into public.alokasi_stok
       (pesanan_id,pesanan_item_id,produk_id,gudang_id,qty,status,created_by,updated_by)
     values ($1,$2,$3,$4,$5,'teralokasi',$6,$6)`,
    [so.id, so.itemId, (await produk()), GUDANG_UTAMA, so.qty, ACTOR.GUDANG],
  );
}

async function lepasAlokasi(so) {
  await db.query(
    `update public.alokasi_stok set status='dilepas',updated_by=$2,updated_at=now()
     where pesanan_item_id=$1 and status='teralokasi'`,
    [so.itemId, ACTOR.GUDANG],
  );
}

async function kirim(so, produkId) {
  await pindahStatus(db, so.dok.id, "SIAP_KIRIM", "CEK_STOK", ACTOR.GUDANG);
  await ubahPesanan(so.id, "SIAP_KIRIM");
  await alokasi(so);

  const sjDok = await buatDokumen(db, "SJ", ACTOR.PENGIRIMAN, null, TANGGAL);
  const sj = await qa(
    db,
    `insert into public.pengiriman (dokumen_id,nomor,pesanan_id,tanggal_pengiriman,status,created_by,updated_by)
     values ($1,$2,$3,$4,'DRAFT',$5,$5) returning id`,
    [sjDok.id, sjDok.nomor, so.id, TANGGAL, ACTOR.PENGIRIMAN],
  );
  const sjItem = await qa(
    db,
    `insert into public.pengiriman_item (pengiriman_id,pesanan_item_id,produk_id,gudang_id,qty)
     values ($1,$2,$3,$4,$5) returning id`,
    [sj.id, so.itemId, produkId, GUDANG_UTAMA, so.qty],
  );

  await pindahStatus(db, sjDok.id, "DIKIRIM", "KIRIM", ACTOR.PENGIRIMAN);
  const mutasi = await catatMutasi(db, {
    produkId,
    gudangId: GUDANG_UTAMA,
    tanggal: `${TANGGAL} 09:00:00 Asia/Jakarta`,
    jenis: "KELUAR",
    qty: so.qty,
    sumberTipe: "PENGIRIMAN",
    sumberId: sj.id,
    keterangan: `Pengiriman ${sjDok.nomor}`,
    aktor: ACTOR.PENGIRIMAN,
  });
  const hpp = Math.abs(Number(mutasi.nilai));
  const jurnal = await postJurnal(db, {
    tanggal: `${TANGGAL} 09:00:00 Asia/Jakarta`,
    tipe: "PENGIRIMAN",
    id: sj.id,
    nomor: sjDok.nomor,
    pemicu: "KIRIM_PENGIRIMAN",
    baris: [
      { akun_peran: "hpp", debit: String(hpp), kredit: "0" },
      { akun_peran: "persediaan_barang_jadi", debit: "0", kredit: String(hpp) },
    ],
    aktor: ACTOR.PENGIRIMAN,
  });
  await db.query("update public.pengiriman set status='DIKIRIM',jurnal_hpp_id=$2 where id=$1", [
    sj.id,
    jurnal.jurnal_id,
  ]);
  await lepasAlokasi(so);

  await pindahStatus(db, so.dok.id, "TERKIRIM", "KIRIM", ACTOR.PENGIRIMAN);
  await ubahPesanan(so.id, "TERKIRIM");
  return { sj, sjDok, sjItem, hpp };
}

async function faktur(so, kirim, pelangganId) {
  const dok = await buatDokumen(db, "FP", ACTOR.ACCOUNTING, so.total, TANGGAL);
  const header = await qa(
    db,
    `insert into public.faktur
       (dokumen_id,nomor,pengiriman_id,pesanan_id,pelanggan_id,tanggal_faktur,termin_hari,jatuh_tempo,
        dpp,tarif_ppn,ppn,total,sisa_piutang,status,created_by,updated_by)
     values ($1,$2,$3,$4,$5,$6,30,($6::date+30),$7,$8,$9,$10,$10,'DRAFT',$11,$11) returning id`,
    [dok.id, dok.nomor, kirim.sj.id, so.id, pelangganId, TANGGAL, so.dpp, TARIF_PPN, so.ppn, so.total, ACTOR.ACCOUNTING],
  );
  await db.query(
    `insert into public.faktur_item
       (faktur_id,pengiriman_item_id,pesanan_item_id,produk_id,qty,harga_satuan,diskon_persen,nilai_kotor,nilai_diskon,dpp,ppn,total)
     values ($1,$2,$3,$4,$5,$6,0,$7,0,$7,$8,$9)`,
    [header.id, kirim.sjItem.id, so.itemId, (await produk()), so.qty, HARGA, so.dpp, so.ppn, so.total],
  );
  return { dok, id: header.id };
}

async function terbitkanFaktur(faktur, so) {
  const jurnal = await postJurnal(db, {
    tanggal: `${TANGGAL} 10:00:00 Asia/Jakarta`,
    tipe: "FAKTUR",
    id: faktur.id,
    nomor: faktur.dok.nomor,
    pemicu: "TERBITKAN_FAKTUR",
    baris: [
      { akun_peran: "piutang_usaha", debit: String(so.total), kredit: "0" },
      { akun_peran: "penjualan", debit: "0", kredit: String(so.dpp) },
      { akun_peran: "ppn_keluaran", debit: "0", kredit: String(so.ppn) },
    ],
    aktor: ACTOR.ACCOUNTING,
  });
  await pindahStatus(db, faktur.dok.id, "DITERBITKAN", "TERBITKAN", ACTOR.ACCOUNTING);
  await db.query(
    "update public.faktur set status='DITERBITKAN',jurnal_id=$2 where id=$1",
    [faktur.id, jurnal.jurnal_id],
  );
}

async function buatReturBatal(faktur, pelangganId) {
  const dok = await buatDokumen(db, "RJ", ACTOR.PENJUALAN, null, TANGGAL);
  const header = await qa(
    db,
    `insert into public.retur_penjualan
       (dokumen_id,nomor,faktur_id,pelanggan_id,tanggal,alasan,status,created_by,updated_by)
     values ($1,$2,$3,$4,$5,$6,'DIAJUKAN',$7,$7) returning id`,
    [dok.id, dok.nomor, faktur.id, pelangganId, TANGGAL, "SIAP DEMO: retur dibatalkan pelanggan", ACTOR.PENJUALAN],
  );
  const item = await qa(
    db,
    `select fi.id,fi.produk_id,fi.harga_satuan,fi.diskon_persen,gi.gudang_id
     from public.faktur_item fi join public.pengiriman_item gi on gi.id=fi.pengiriman_item_id
     where fi.faktur_id=$1 limit 1`,
    [faktur.id],
  );
  await db.query(
    `insert into public.retur_penjualan_item
       (retur_id,faktur_item_id,produk_id,gudang_id,qty_retur,harga_satuan,diskon_persen)
     values ($1,$2,$3,$4,1,$5,$6)`,
    [header.id, item.id, item.produk_id, item.gudang_id, item.harga_satuan, item.diskon_persen],
  );
  await pindahStatus(db, dok.id, "DIBATALKAN", "BATAL", ACTOR.PENJUALAN, "Pelanggan membatalkan permintaan retur");
  await db.query("update public.retur_penjualan set status='DIBATALKAN',updated_by=$2 where id=$1", [
    header.id,
    ACTOR.PENJUALAN,
  ]);
}

try {
  await mulaiTransaksi(db, "siap-demo-sales-statuses-v1");
  const sudah = await qa(
    db,
    "select count(*)::int n from public.pelanggan where kode_pelanggan like 'SIAP-DEMO-STATUS-%'",
  );
  if (sudah.n > 0) {
    process.stdout.write("[seed:sales-status] Status demo Pendapatan sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }

  const produkId = await produk();
  const pelangganNormal = await pelanggan("SIAP-DEMO-STATUS-PLG", 1000000000);
  const pelangganKredit = await pelanggan("SIAP-DEMO-STATUS-KREDIT-PLG", 0);

  // Pre-shipment statuses.
  const soVerified = await pesanan(pelangganNormal, produkId, "VERIFIED");
  await verifikasi(soVerified);

  const soKredit = await pesanan(pelangganKredit, produkId, "MENUNGGU_PERSETUJUAN_KREDIT");
  await verifikasi(soKredit);
  await pindahStatus(db, soKredit.dok.id, "MENUNGGU_PERSETUJUAN_KREDIT", "CEK_KREDIT", ACTOR.PENJUALAN, "Exposure melewati batas kredit.");
  await ubahPesanan(soKredit.id, "MENUNGGU_PERSETUJUAN_KREDIT");

  const soStok = await pesanan(pelangganNormal, produkId, "MENUNGGU_STOK", 1000);
  await verifikasi(soStok);
  await pindahStatus(db, soStok.dok.id, "MENUNGGU_STOK", "CEK_STOK", ACTOR.GUDANG);
  await ubahPesanan(soStok.id, "MENUNGGU_STOK");

  const soSiap = await pesanan(pelangganNormal, produkId, "SIAP_KIRIM");
  await verifikasi(soSiap);
  await pindahStatus(db, soSiap.dok.id, "SIAP_KIRIM", "CEK_STOK", ACTOR.GUDANG);
  await ubahPesanan(soSiap.id, "SIAP_KIRIM");
  await alokasi(soSiap);

  const soTerkirim = await pesanan(pelangganNormal, produkId, "TERKIRIM");
  await verifikasi(soTerkirim);
  const kirimTerkirim = await kirim(soTerkirim, produkId);

  const soDifakturkan = await pesanan(pelangganNormal, produkId, "DIFAKTURKAN");
  await verifikasi(soDifakturkan);
  const kirimDifakturkan = await kirim(soDifakturkan, produkId);
  const fakturDifakturkan = await faktur(soDifakturkan, kirimDifakturkan, pelangganNormal);
  await terbitkanFaktur(fakturDifakturkan, soDifakturkan);
  await pindahStatus(db, soDifakturkan.dok.id, "DIFAKTURKAN", "FAKTURKAN", ACTOR.ACCOUNTING);
  await ubahPesanan(soDifakturkan.id, "DIFAKTURKAN");

  const soSelesai = await pesanan(pelangganNormal, produkId, "SELESAI");
  await verifikasi(soSelesai);
  const kirimSelesai = await kirim(soSelesai, produkId);
  const fakturSelesai = await faktur(soSelesai, kirimSelesai, pelangganNormal);
  await terbitkanFaktur(fakturSelesai, soSelesai);
  await pindahStatus(db, soSelesai.dok.id, "DIFAKTURKAN", "FAKTURKAN", ACTOR.ACCOUNTING);
  await ubahPesanan(soSelesai.id, "DIFAKTURKAN");
  await pindahStatus(db, soSelesai.dok.id, "SELESAI", "SELESAI", ACTOR.ACCOUNTING);
  await ubahPesanan(soSelesai.id, "SELESAI");

  const soBatal = await pesanan(pelangganNormal, produkId, "DIBATALKAN");
  await pindahStatus(db, soBatal.dok.id, "DIBATALKAN", "BATAL", ACTOR.PENJUALAN, "Pelanggan membatalkan pesanan");
  await db.query("update public.pesanan set status='DIBATALKAN',alasan_batal='Pelanggan membatalkan pesanan',updated_by=$2 where id=$1", [soBatal.id, ACTOR.PENJUALAN]);

  // SJ DITERIMA: the TERKIRIM order's shipment is received by the customer.
  await pindahStatus(db, kirimTerkirim.sjDok.id, "DITERIMA", "TERIMA", ACTOR.PENGIRIMAN);
  await db.query(
    "update public.pengiriman set status='DITERIMA',tanggal_terima=$2,nama_penerima=$3 where id=$1",
    [kirimTerkirim.sj.id, TANGGAL, "Penerima Demo"],
  );

  // SJ DIBATALKAN: a draft shipment is cancelled before stock leaves.
  const sjBatalDok = await buatDokumen(db, "SJ", ACTOR.PENGIRIMAN, null, TANGGAL);
  const sjBatal = await qa(
    db,
    `insert into public.pengiriman (dokumen_id,nomor,pesanan_id,tanggal_pengiriman,status,created_by,updated_by)
     values ($1,$2,$3,$4,'DRAFT',$5,$5) returning id`,
    [sjBatalDok.id, sjBatalDok.nomor, soSiap.id, TANGGAL, ACTOR.PENGIRIMAN],
  );
  await db.query(
    "insert into public.pengiriman_item (pengiriman_id,pesanan_item_id,produk_id,gudang_id,qty) values ($1,$2,$3,$4,$5)",
    [sjBatal.id, soSiap.itemId, produkId, GUDANG_UTAMA, soSiap.qty],
  );
  await pindahStatus(db, sjBatalDok.id, "DIBATALKAN", "BATAL", ACTOR.PENGIRIMAN, "Jadwal pengiriman dibatalkan");
  await db.query("update public.pengiriman set status='DIBATALKAN',alasan_batal='Jadwal pengiriman dibatalkan' where id=$1", [sjBatal.id]);

  // FP DRAFT: an invoice exists but has not been issued.
  const fpDraft = await faktur(soTerkirim, kirimTerkirim, pelangganNormal);
  pastikan(fpDraft.dok.status === "DRAFT", "Faktur contoh harus mulai DRAFT.");

  // FP DIBATALKAN: an issued invoice is reversed through the official cancel path.
  const soFpBatal = await pesanan(pelangganNormal, produkId, "TERKIRIM");
  await verifikasi(soFpBatal);
  const kirimFpBatal = await kirim(soFpBatal, produkId);
  const fpBatal = await faktur(soFpBatal, kirimFpBatal, pelangganNormal);
  await terbitkanFaktur(fpBatal, soFpBatal);
  const fpBatalDok = await dokumen(db, fpBatal.dok.id);
  const fakturRow = await qa(db, "select jurnal_id from public.faktur where id=$1", [fpBatal.id]);
  const pembalik = await rpc(
    db,
    "reverse_journal",
    ["uuid", "timestamptz", "uuid", "text", "text", "uuid"],
    [
      fakturRow.jurnal_id,
      `${TANGGAL} 11:00:00 Asia/Jakarta`,
      fpBatal.id,
      fpBatalDok.nomor,
      "BATAL_FAKTUR",
      ACTOR.ACCOUNTING,
    ],
  );
  await pindahStatus(db, fpBatal.dok.id, "DIBATALKAN", "BATAL", ACTOR.ACCOUNTING, "Salah pelanggan pada faktur");
  await db.query(
    "update public.faktur set status='DIBATALKAN',alasan_batal='Salah pelanggan pada faktur',sisa_piutang=0,jurnal_pembalik_id=$2,updated_by=$3 where id=$1",
    [fpBatal.id, pembalik.jurnal_id, ACTOR.ACCOUNTING],
  );
  pastikan(fpBatalDok.versi > 0, "Faktur batal harus punya riwayat transisi.");

  // RJ DIBATALKAN: a return request is withdrawn before approval.
  await buatReturBatal(fakturDifakturkan, pelangganNormal);

  const cek = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.pesanan s on s.dokumen_id=d.id
     join public.pelanggan c on c.id=s.pelanggan_id
     where c.kode_pelanggan like 'SIAP-DEMO-STATUS-%'`,
  );
  pastikan(cek.n >= 8, `Status SO demo hanya ${cek.n}, diharapkan minimal 8.`);

  await tutupDatabase(db, dry);
  process.stdout.write(
    `[seed:sales-status] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: SO VERIFIED/KREDIT/MENUNGGU_STOK/SIAP_KIRIM/TERKIRIM/DIFAKTURKAN/SELESAI/DIBATALKAN; SJ DITERIMA/DIBATALKAN; FP DRAFT/DIBATALKAN; RJ DIBATALKAN.\n`,
  );
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:sales-status] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
