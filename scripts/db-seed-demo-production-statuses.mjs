#!/usr/bin/env node
// Adds one coherent WO example per production status. Material issue, result,
// QC, and finished-goods receipt all use the K10/core RPCs so stock and
// journals match the status history.
import {
  ACTOR,
  GUDANG_UTAMA,
  SATUAN,
  bukaDatabase,
  catatMutasi,
  dokumen,
  mulaiTransaksi,
  pastikan,
  postJurnal,
  qa,
  rpc,
  tutupDatabase,
} from "./lib/demo-status.mjs";

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();
const MARK = "SIAP-DEMO-STATUS";
const TANGGAL = "2026-12-01";
const QTY = 1;

async function produk(kode, tipe) {
  let row = await qa(db, "select id from public.produk where kode=$1", [kode]);
  if (!row) {
    row = await qa(
      db,
      `insert into public.produk (kode,nama,tipe,satuan_dasar_id,aktif,created_by,updated_by)
       values ($1,$2,$3,$4,true,$5,$5) returning id`,
      [kode, `Produk ${kode}`, tipe, SATUAN, ACTOR.PRODUKSI],
    );
  }
  return row.id;
}

async function bom(fgId, bahanId, kode, hari) {
  const hasil = await rpc(
    db,
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [
      ACTOR.PRODUKSI,
      fgId,
      `2026-11-${String(hari).padStart(2, "0")}`,
      2,
      2,
      [{ komponen_produk_id: bahanId, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 }],
      `${MARK}-BOM-${kode}`,
    ],
  );
  return hasil.versi_id;
}

async function spk(fgId, bomId, qty, kode) {
  const hasil = await rpc(
    db,
    "k10_buat_spk",
    ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text", "text"],
    [ACTOR.PRODUKSI, fgId, bomId, GUDANG_UTAMA, TANGGAL, "2026-12-15", qty, `${MARK}-WO-${kode}`, `${MARK}-${kode}`],
  );
  return hasil.wo_id;
}

async function pindah(woId, ke, aksi, aktor = ACTOR.PRODUKSI, alasan = null) {
  const current = await dokumen(db, woId);
  try {
    return await rpc(
      db,
      "k10_pindah_status_spk",
      ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
      [aktor, woId, null, ke, aksi, `${MARK}-PINDAH-${woId}-${ke}`, alasan],
    );
  } catch (error) {
    throw new Error(`${error.message} (WO ${current?.status} -> ${ke}/${aksi})`);
  }
}

async function cekBahan(woId) {
  return rpc(db, "k10_cek_bahan_spk", ["uuid", "uuid", "text"], [
    ACTOR.GUDANG,
    woId,
    `${MARK}-CEK-${woId}`,
  ]);
}

async function keluarkan(woId, bahanId, qty) {
  const hasil = await rpc(
    db,
    "k10_keluarkan_bahan",
    ["uuid", "uuid", "uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
    [
      ACTOR.GUDANG,
      woId,
      bahanId,
      SATUAN,
      GUDANG_UTAMA,
      qty,
      `${TANGGAL} 09:00:00 Asia/Jakarta`,
      `${MARK}-KELUAR-${woId}`,
      `Pemakaian bahan ${woId}`,
    ],
  );
  await rpc(db, "k10_konfirmasi_pemakaian", ["uuid", "uuid", "uuid", "numeric", "text", "text"], [
    ACTOR.PRODUKSI,
    woId,
    hasil.pengeluaran_id,
    0,
    `${MARK}-KONFIRMASI-${woId}`,
    `Konfirmasi pemakaian ${woId}`,
  ]);
  return hasil;
}

async function catatHasil(woId, qty) {
  return rpc(
    db,
    "k10_catat_hasil",
    ["uuid", "uuid", "integer", "numeric", "text", "timestamptz", "text"],
    [
      ACTOR.PRODUKSI,
      woId,
      1,
      qty,
      `${MARK}-HASIL-${woId}`,
      `${TANGGAL} 10:00:00 Asia/Jakarta`,
      `Hasil produksi ${woId}`,
    ],
  );
}

async function qc(hasilId, woId, lulus, rework, reject) {
  return rpc(
    db,
    "k10_catat_qc",
    ["uuid", "uuid", "uuid", "numeric", "numeric", "numeric", "text", "text"],
    [
      ACTOR.QC,
      hasilId,
      woId,
      lulus,
      rework,
      reject,
      `${MARK}-QC-${woId}`,
      `QC ${woId}`,
    ],
  );
}

async function terimaBarangJadi(woId, qty, kunciQc) {
  return rpc(
    db,
    "k10_terima_barang_jadi",
    ["uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text", "text"],
    [
      ACTOR.GUDANG,
      woId,
      GUDANG_UTAMA,
      qty,
      `${TANGGAL} 11:00:00 Asia/Jakarta`,
      kunciQc,
      `${MARK}-TERIMA-FG-${woId}`,
      `Terima barang jadi ${woId}`,
    ],
  );
}

async function tambahStokBahan(bahanId, qty) {
  const mutasi = await catatMutasi(db, {
    produkId: bahanId,
    gudangId: GUDANG_UTAMA,
    tanggal: `${TANGGAL} 08:00:00 Asia/Jakarta`,
    jenis: "MASUK",
    qty,
    harga: 10000,
    sumberTipe: "PENERIMAAN_BARANG",
    keterangan: "Penerimaan bahan demo status produksi",
    aktor: ACTOR.GUDANG,
  });
  const nilai = Math.abs(Number(mutasi.nilai));
  await postJurnal(db, {
    tanggal: `${TANGGAL} 08:00:00 Asia/Jakarta`,
    tipe: "PENERIMAAN_BARANG",
    id: mutasi.mutasi_id,
    nomor: "SIAP-DEMO-STATUS-BAHAN",
    pemicu: "TERIMA_BAHAN_DEMO",
    baris: [
      { akun_peran: "persediaan_bahan", debit: String(nilai), kredit: "0" },
      { akun_peran: "gr_ir", debit: "0", kredit: String(nilai) },
    ],
    aktor: ACTOR.QC,
  });
}

async function setujuiPermintaanBahan(hasil) {
  const prId = hasil.permintaan_id;
  const current = await dokumen(db, prId);
  await rpc(db, "periksa_pr", ["uuid", "bigint", "uuid"], [prId, current.versi, ACTOR.PEMBELIAN]);
  const afterPeriksa = await dokumen(db, prId);
  await rpc(db, "setujui_dokumen", ["uuid", "bigint", "uuid", "text"], [
    prId,
    afterPeriksa.versi,
    ACTOR.MANAJEMEN,
    null,
  ]);
}

try {
  await mulaiTransaksi(db, "siap-demo-production-statuses-v1");
  const sudah = await qa(
    db,
    "select count(*)::int n from public.perintah_produksi where keterangan like $1",
    [`${MARK}-%`],
  );
  if (sudah.n > 0) {
    process.stdout.write("[seed:production-status] Status demo Produksi sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }

  const bahan = await produk("SIAP-DEMO-STATUS-BAHAN", "bahan");
  const kurang = await produk("SIAP-DEMO-STATUS-KURANG", "bahan");
  const fg = await produk("SIAP-DEMO-STATUS-FG", "barang_jadi");
  const fgKurang = await produk("SIAP-DEMO-STATUS-KURANG-FG", "barang_jadi");
  // CEK_BAHAN: the check is in progress, no material has been issued.
  const woCek = await spk(fg, await bom(fg, bahan, "CEK", 1), QTY, "CEK");
  await pindah(woCek, "CEK_BAHAN", "CEK_BAHAN");

  // BAHAN_CUKUP: enough stock, no issue yet.
  const woCukup = await spk(fg, await bom(fg, bahan, "CUKUP", 2), QTY, "CUKUP");
  const cukup = await cekBahan(woCukup);
  pastikan(cukup.status === "BAHAN_CUKUP", `Status bahan cukup: ${cukup.status}`);

  // MENUNGGU_PEMBELIAN: shortage creates a procurement request.
  const woMenunggu = await spk(fgKurang, await bom(fgKurang, kurang, "MENUNGGU", 3), QTY, "MENUNGGU");
  const kurangHasil = await cekBahan(woMenunggu);
  pastikan(kurangHasil.status === "BAHAN_KURANG", `Status bahan kurang: ${kurangHasil.status}`);
  const prMenunggu = await rpc(
    db,
    "k10_ajukan_permintaan_bahan",
    ["uuid", "uuid", "uuid", "date", "jsonb", "text", "text"],
    [
      ACTOR.PRODUKSI,
      woMenunggu,
      GUDANG_UTAMA,
      "2026-12-10",
      [{ produk_id: kurang, satuan_id: SATUAN, qty: "2" }],
      `${MARK}-PR-${woMenunggu}`,
      "Kebutuhan bahan status demo",
    ],
  );
  await setujuiPermintaanBahan(prMenunggu);
  pastikan(
    (await dokumen(db, woMenunggu)).status === "MENUNGGU_PEMBELIAN",
    "WO contoh harus MENUNGGU_PEMBELIAN setelah PR disetujui.",
  );

  // BAHAN_SIAP: a second shortage request receives stock, then the WO is
  // marked ready. The stock receipt and journal are core services.
  const woSiap = await spk(fgKurang, await bom(fgKurang, kurang, "SIAP", 4), QTY, "SIAP");
  await cekBahan(woSiap);
  const prSiap = await rpc(
    db,
    "k10_ajukan_permintaan_bahan",
    ["uuid", "uuid", "uuid", "date", "jsonb", "text", "text"],
    [
      ACTOR.PRODUKSI,
      woSiap,
      GUDANG_UTAMA,
      "2026-12-10",
      [{ produk_id: kurang, satuan_id: SATUAN, qty: "2" }],
      `${MARK}-PR-${woSiap}`,
      "Kebutuhan bahan status demo siap",
    ],
  );
  await setujuiPermintaanBahan(prSiap);
  await tambahStokBahan(kurang, 2);
  await pindah(woSiap, "BAHAN_SIAP", "TERIMA_BAHAN", ACTOR.GUDANG);

  // BERJALAN: material has been issued and confirmed.
  const woBerjalan = await spk(fg, await bom(fg, bahan, "BERJALAN", 5), QTY, "BERJALAN");
  await cekBahan(woBerjalan);
  await keluarkan(woBerjalan, bahan, QTY);

  // HASIL_DICATAT: result recorded, waiting for QC.
  const woHasil = await spk(fg, await bom(fg, bahan, "HASIL", 6), QTY, "HASIL");
  await cekBahan(woHasil);
  await keluarkan(woHasil, bahan, QTY);
  await catatHasil(woHasil, QTY);

  // QC_PASSED: QC has passed, finished goods not yet received.
  const woQc = await spk(fg, await bom(fg, bahan, "QC", 7), QTY, "QC");
  await cekBahan(woQc);
  await keluarkan(woQc, bahan, QTY);
  const hasilQc = await catatHasil(woQc, QTY);
  await qc(hasilQc.hasil_id, woQc, QTY, 0, 0);

  // REWORK: QC asks for rework.
  const woRework = await spk(fg, await bom(fg, bahan, "REWORK", 8), QTY, "REWORK");
  await cekBahan(woRework);
  await keluarkan(woRework, bahan, QTY);
  const hasilRework = await catatHasil(woRework, QTY);
  await qc(hasilRework.hasil_id, woRework, 0, QTY, 0);

  // REJECTED: QC rejects the entire result.
  const woReject = await spk(fg, await bom(fg, bahan, "REJECT", 9), QTY, "REJECT");
  await cekBahan(woReject);
  await keluarkan(woReject, bahan, QTY);
  const hasilReject = await catatHasil(woReject, QTY);
  await qc(hasilReject.hasil_id, woReject, 0, 0, QTY);

  // SELESAI: QC passes and finished goods are received.
  const woSelesai = await spk(fg, await bom(fg, bahan, "SELESAI", 10), QTY, "SELESAI");
  await cekBahan(woSelesai);
  await keluarkan(woSelesai, bahan, QTY);
  const hasilSelesai = await catatHasil(woSelesai, QTY);
  await qc(hasilSelesai.hasil_id, woSelesai, QTY, 0, 0);
  await terimaBarangJadi(woSelesai, QTY, `${MARK}-QC-${woSelesai}`);

  // DIBATALKAN: only the requester may cancel a planned WO.
  const woBatal = await spk(fg, await bom(fg, bahan, "BATAL", 11), QTY, "BATAL");
  await pindah(woBatal, "DIBATALKAN", "BATAL", ACTOR.PRODUKSI, "Rencana produksi dibatalkan");

  const cek = await qa(
    db,
    `select count(distinct d.status)::int n from public.dokumen d
     join public.perintah_produksi p on p.dokumen_id=d.id
     where p.keterangan like $1`,
    [`${MARK}-%`],
  );
  pastikan(cek.n >= 10, `Status WO demo hanya ${cek.n}, diharapkan minimal 10.`);

  await tutupDatabase(db, dry);
  process.stdout.write(
    `[seed:production-status] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: CEK_BAHAN/BAHAN_CUKUP/MENUNGGU_PEMBELIAN/BAHAN_SIAP/BERJALAN/HASIL_DICATAT/QC_PASSED/REWORK/REJECTED/SELESAI/DIBATALKAN.\n`,
  );
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:production-status] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
