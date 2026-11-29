#!/usr/bin/env node
// FND-004 PRE-01 — guard periode sumber pada core/dokumen.
//
// Menjalankan kode TypeScript core/dokumen yang sebenarnya (bukan pemeriksaan
// string sumber) terhadap database lokal. Fixture memakai tahun bulan unik agar
// bisa diulang; baris dokumen/riwayat bersifat append-only dan sengaja dibiarkan
// bila cleanup tidak bisa menghapusnya.
//   SUPABASE_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
//     node scripts/verify-fnd-004-periode.mjs
//
// Tanpa SUPABASE_DB_URL skrip memakai DB_URL bawaan scripts/lib/db-url.mjs.
//
// AC/PRE yang diuji: PRE-01 (FND-004 dan ARCH-001 PRE-04), AC-01, AC-03,
// POST-03, dan ARCH-001 PRE-02 (jalur postJournal ledger).

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";

import { createAccount, registerType } from "./fnd004-verification-helpers.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

const dbUrl = process.env.SUPABASE_DB_URL ?? DB_URL;
validasiLokal(dbUrl, "Verifikasi FND-004 periode hanya boleh memakai endpoint lokal.");

pasangPemuatTs();
const { buatDokumen, pindahStatusDokumen } = await import("../src/core/dokumen/service.ts");
const { NAMA_BULAN } = await import("../src/core/ledger/periode.ts");

const db = new Client({ connectionString: dbUrl });
await db.connect();
const laporan = buatLaporan({ gaya: "kurung", lemparSaatGagal: true });

const suffix = randomUUID().slice(0, 8).toUpperCase();
const tipe = `FND04P${suffix}`;
const tahun = 2090 + (parseInt(suffix.slice(0, 3), 16) % 1000);
const tanggalBukaAwal = `${tahun}-07-01`;
const tanggalTerkunci = `${tahun}-08-01`;
const tanggalBukaLain = `${tahun}-09-01`;
const sumberTipe = `UJI_FND04_${suffix}`;
const akunDitambahkan = [];

console.log("=== FND-004 periode: guard core/dokumen + kontrak periode ledger ===");
console.log(`Fixture: tipe=${tipe} tahun=${tahun} sumber=${sumberTipe}`);

// SupabaseClient yang dipakai service: RPC dan dua tabel yang dibaca guard.
// Semua pembacaan tetap mengenai tabel nyata di database lokal.
function klienDokumen() {
  function tabel(nama) {
    const syarat = [];
    const builder = {
      select: () => builder,
      eq: (kolom, nilai) => {
        syarat.push([kolom, nilai]);
        return builder;
      },
      maybeSingle: async () => {
        assert.ok(
          nama === "periode_akuntansi" || nama === "dokumen",
          `Tabel di luar kontrak core: ${nama}`,
        );
        const kolom = nama === "dokumen" ? "periode::text as periode" : "status";
        const klausa = syarat.map(([k], i) => `${k} = $${i + 1}`).join(" and ");
        const { rows } = await db.query(
          `select ${kolom} from public.${nama}${klausa ? ` where ${klausa}` : ""} limit 2`,
          syarat.map(([, nilai]) => nilai),
        );
        if (rows.length > 1) {
          return { data: null, error: { message: `Banyak baris tak terduga di ${nama}` } };
        }
        return { data: rows[0] ?? null, error: null };
      },
    };
    return builder;
  }

  return {
    from: tabel,
    rpc: async (namaRpc, args) => {
      if (namaRpc === "buat_dokumen") {
        const { rows } = await db.query(
          "select public.buat_dokumen($1::text, $2::uuid, $3::numeric, $4::date) as hasil",
          [args.p_tipe, args.p_aktor_id, args.p_nominal ?? null, args.p_tanggal ?? null],
        );
        return { data: rows[0].hasil, error: null };
      }
      if (namaRpc === "pindah_status_dokumen") {
        const { rows } = await db.query(
          `select public.pindah_status_dokumen(
             $1::uuid, $2::bigint, $3::text, $4::text, $5::uuid,
             $6::text, $7::boolean, $8::boolean
           ) as hasil`,
          [
            args.p_dokumen_id,
            args.p_versi,
            args.p_status_tujuan,
            args.p_aksi,
            args.p_aktor_id,
            args.p_alasan ?? null,
            args.p_diposting ?? false,
            args.p_reset_approval ?? null,
          ],
        );
        return { data: rows[0].hasil, error: null };
      }
      throw new Error(`RPC di luar cakupan uji: ${namaRpc}`);
    },
  };
}

async function keadaanDokumen(dokumenId) {
  const { rows } = await db.query(
    `select d.status, d.versi,
            (select count(*)::int from public.riwayat_status r where r.dokumen_id = d.id) as riwayat
     from public.dokumen d where d.id = $1`,
    [dokumenId],
  );
  return rows[0] ?? null;
}

async function postingJurnal({ bulan, sumberId }) {
  const baris = [
    { akun_peran: "kas_bank", debit: "10.00", kredit: "0.00" },
    { akun_peran: "penjualan", debit: "0.00", kredit: "10.00" },
  ];
  try {
    const { rows } = await db.query(
      `select public.post_journal(
         $1::timestamptz, $2::text, $3::uuid, $4::text, $5::text,
         $6::jsonb, 'IDR', $7::uuid, null
       ) as hasil`,
      [
        `${tahun}-${String(bulan).padStart(2, "0")}-15T00:00:00+07:00`,
        sumberTipe,
        sumberId,
        `FND04-${suffix}-${bulan}`,
        "UJI_FND004_PERIODE",
        JSON.stringify(baris),
        actorAccounting,
      ],
    );
    return { ok: true, hasil: rows[0].hasil };
  } catch (error) {
    return { ok: false, pesan: String(error?.message ?? error) };
  }
}

let actorAccounting;
try {
  const pembuat = await createAccount(db, "Gudang", suffix);
  const pemeriksa = await createAccount(db, "Purchasing", suffix);
  actorAccounting = await createAccount(db, "Accounting", suffix);
  await registerType(db, {
    tipe,
    initial: "DIAJUKAN",
    statuses: ["DIAJUKAN", "DIPERIKSA", "DISETUJUI", "DIBATALKAN"],
    needsApproval: false,
    waiting: null,
    actor: pembuat,
  });

  const { rows: periodeAda } = await db.query(
    "select count(*)::int as jumlah from public.periode_akuntansi where tahun = $1 and bulan in (7, 8, 9)",
    [tahun],
  );
  assert.equal(periodeAda[0].jumlah, 0, "Fixture tahun periode bertabrakan dengan data ada.");
  for (const [bulan, status] of [[7, "buka"], [8, "kunci"], [9, "buka"]]) {
    await db.query(
      `insert into public.periode_akuntansi (
         tahun, bulan, status, dikunci_at, dikunci_oleh, created_by, updated_by
       ) values (
         $1, $2, $3,
         case when $3 = 'kunci' then now() else null end,
         case when $3 = 'kunci' then $4::uuid else null end, $4, $4
       )`,
      [tahun, bulan, status, actorAccounting],
    );
  }
  await db.query(
    `insert into public.jenis_sumber_jurnal (kode, nama, peran_berhak, created_by, updated_by)
     values ($1, $2, array['Accounting']::text[], $3, $3)`,
    [sumberTipe, `Sumber uji FND-004 ${suffix}`, actorAccounting],
  );
  for (const peran of ["kas_bank", "penjualan"]) {
    const { rows } = await db.query(
      "select id from public.akun where peran = $1 and aktif = true",
      [peran],
    );
    if (rows[0]) continue;
    const id = randomUUID();
    await db.query(
      `insert into public.akun (id, nomor, nama, peran, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $5)`,
      [id, `Z${suffix}${peran}`, `Akun uji FND-004 ${peran}`, peran, actorAccounting],
    );
    akunDitambahkan.push(id);
  }

  const klien = klienDokumen();
  let dokBukaAwal;
  let dokBukaLain;

  await laporan.record("PRE-01", "jenis terdaftar dan periode buka → pembuatan diizinkan", async () => {
    const hasil = await buatDokumen(klien, {
      tipe,
      actorId: pembuat,
      nominal: "100.00",
      tanggal: tanggalBukaAwal,
    });
    assert.equal(hasil.ok, true, `pembuatan ditolak: ${hasil.message}`);
    dokBukaAwal = hasil.data.dokumen;
    return `dokumen ${dokBukaAwal.nomor} dibuat pada ${tanggalBukaAwal} (ARCH-001 PRE-04)`;
  });

  await laporan.record("AC-01", "nomor dokumen mengikuti {TIPE}/{TAHUN}/{BULAN}/{URUT}", async () => {
    assert.equal(dokBukaAwal.nomor, `${tipe}/${tahun}/07/0001`);
    return `nomor ${dokBukaAwal.nomor}`;
  });

  await laporan.record("AC-03", "riwayat BUAT memakai aktor dan waktu server", async () => {
    const { rows } = await db.query(
      `select aksi, actor_id, created_at from public.riwayat_status
       where dokumen_id = $1 order by created_at, id`,
      [dokBukaAwal.id],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].aksi, "BUAT");
    assert.equal(rows[0].actor_id, pembuat);
    assert.ok(rows[0].created_at, "created_at riwayat kosong");
    return "tepat satu riwayat BUAT dengan aktor pembuat dan created_at";
  });

  await laporan.record("PRE-01", "periode terkunci → pembuatan dokumen ditolak", async () => {
    const hasil = await buatDokumen(klien, {
      tipe,
      actorId: pembuat,
      nominal: "100.00",
      tanggal: tanggalTerkunci,
    });
    assert.equal(hasil.ok, false, "pembuatan pada periode terkunci justru berhasil");
    const pesan = `Periode 08/${tahun} sudah dikunci; pembuatan dokumen ditolak.`;
    assert.equal(hasil.message, pesan);

    const { rows: dokumen } = await db.query(
      "select count(*)::int as jumlah from public.dokumen where tipe = $1 and periode = $2::date",
      [tipe, tanggalTerkunci],
    );
    assert.equal(dokumen[0].jumlah, 0, "dokumen periode terkunci tetap tersimpan");
    const { rows: counter } = await db.query(
      "select count(*)::int as jumlah from public.dokumen_counter where tipe = $1 and periode = $2::date",
      [tipe, tanggalTerkunci],
    );
    assert.equal(counter[0].jumlah, 0, "counter dokumen periode terkunci tetap bertambah");
    return pesan;
  });

  await laporan.record("PRE-01", "posting dokumen pada periode terkunci ditolak", async () => {
    await db.query(
      "update public.periode_akuntansi set status = 'kunci', dikunci_at = now(), dikunci_oleh = $2 where tahun = $1 and bulan = 7",
      [tahun, actorAccounting],
    );
    const sebelum = await keadaanDokumen(dokBukaAwal.id);
    const hasil = await pindahStatusDokumen(klien, {
      dokumenId: dokBukaAwal.id,
      versi: dokBukaAwal.versi,
      actorId: pemeriksa,
      statusTujuan: "DIPERIKSA",
      aksi: "PERIKSA",
      diposting: true,
    });
    assert.equal(hasil.ok, false, "posting pada periode terkunci justru berhasil");
    const pesan = `Periode 07/${tahun} sudah dikunci; posting dokumen ditolak.`;
    assert.equal(hasil.message, pesan);

    const sesudah = await keadaanDokumen(dokBukaAwal.id);
    assert.deepEqual(sesudah, sebelum, "status/versi/riwayat berubah saat penolakan");
    return pesan;
  });

  await laporan.record("POST-03", "semua penolakan guard tidak menulis data", async () => {
    const { rows } = await db.query(
      `select count(*)::int as jumlah from public.riwayat_status
       where tipe_dokumen = $1 and aksi = 'BUAT'`,
      [tipe],
    );
    assert.equal(rows[0].jumlah, 1, "riwayat BUAT tidak sesuai fixture satu dokumen periode buka");
    return "hanya dokumen periode buka awal yang memiliki riwayat BUAT";
  });

  await laporan.record("ARCH-001 PRE-02", "postJournal menolak periode terkunci", async () => {
    const sumberId = randomUUID();
    const hasil = await postingJurnal({ bulan: 8, sumberId });
    assert.equal(hasil.ok, false, "postJournal pada periode terkunci justru berhasil");
    const pesan = `Periode ${NAMA_BULAN[7]} ${tahun} sudah dikunci; posting ditolak.`;
    assert.ok(hasil.pesan.includes(pesan), `pesan ledger tidak sesuai: ${hasil.pesan}`);
    const { rows } = await db.query(
      "select count(*)::int as jumlah from public.jurnal where sumber_id = $1",
      [sumberId],
    );
    assert.equal(rows[0].jumlah, 0, "jurnal periode terkunci tetap tersimpan");
    return pesan;
  });

  await laporan.record("PRE-01", "periode buka lain tetap menerima dokumen dan posting", async () => {
    const hasil = await buatDokumen(klien, {
      tipe,
      actorId: pembuat,
      nominal: "200.00",
      tanggal: tanggalBukaLain,
    });
    assert.equal(hasil.ok, true, `pembuatan di periode buka lain ditolak: ${hasil.message}`);
    dokBukaLain = hasil.data.dokumen;

    const transisi = await pindahStatusDokumen(klien, {
      dokumenId: dokBukaLain.id,
      versi: dokBukaLain.versi,
      actorId: pemeriksa,
      statusTujuan: "DIPERIKSA",
      aksi: "PERIKSA",
      diposting: true,
    });
    assert.equal(transisi.ok, true, `posting di periode buka ditolak: ${transisi.message}`);
    const keadaan = await keadaanDokumen(dokBukaLain.id);
    assert.equal(keadaan.status, "DIPERIKSA");
    assert.equal(keadaan.riwayat, 2);
    return `${dokBukaLain.nomor} bertransisi ke DIPERIKSA`;
  });

  await laporan.record("POST-03", "dokumen buka lain menambah riwayat, dokumen ditolak tidak", async () => {
    const { rows } = await db.query(
      `select count(*)::int as jumlah from public.riwayat_status
       where tipe_dokumen = $1 and aksi = 'BUAT'`,
      [tipe],
    );
    assert.equal(rows[0].jumlah, 2, "riwayat BUAT tidak sesuai fixture dua dokumen buka");
    return "tepat dua riwayat BUAT dari dokumen yang dibuat di periode buka";
  });

  await laporan.record("ARCH-001 PRE-02", "postJournal pada periode buka tetap berhasil", async () => {
    const hasil = await postingJurnal({ bulan: 9, sumberId: randomUUID() });
    assert.equal(hasil.ok, true, `postJournal di periode buka ditolak: ${hasil.pesan}`);
    assert.ok(hasil.hasil.jurnal_id, "postJournal tidak mengembalikan jurnal_id");
    const { rows } = await db.query(
      "select count(*)::int as jumlah from public.jurnal where id = $1",
      [hasil.hasil.jurnal_id],
    );
    assert.equal(rows[0].jumlah, 1, "jurnal periode buka tidak tersimpan");
    return `jurnal ${hasil.hasil.jurnal_id} tersimpan`;
  });

  console.log("\nBukti DB baru saja dijalankan. Catatan items tetap perlu sinkron oleh orchestrator.");
  console.log(`${laporan.jumlahLulus} pemeriksaan lulus.`);
} finally {
  // Dokumen dan riwayat sengaja append-only; tipe/akun uji memakai suffix unik.
  try {
    await db.query(
      "delete from public.detail_jurnal where jurnal_id in (select id from public.jurnal where sumber_tipe = $1)",
      [sumberTipe],
    );
    await db.query("delete from public.jurnal where sumber_tipe = $1", [sumberTipe]);
    await db.query("delete from public.jenis_sumber_jurnal where kode = $1", [sumberTipe]);
    for (const id of akunDitambahkan) {
      await db.query("delete from public.akun where id = $1", [id]);
    }
    await db.query("delete from public.dokumen_counter where tipe = $1", [tipe]);
    await db.query(
      "delete from public.periode_akuntansi where tahun = $1 and bulan in (7, 8, 9)",
      [tahun],
    );
  } catch (error) {
    console.warn(`[BERSIHKAN] cleanup sebagian gagal: ${String(error?.message ?? error)}`);
  }
  await db.end();
}
