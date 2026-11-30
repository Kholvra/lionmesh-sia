#!/usr/bin/env node
// Adds payroll status examples that the existing demo does not cover:
// TERBUKA -> REKAP, a fully paid period (DIBAYAR), and a cancelled PRESENSI.
// Payroll calculation and approval use the same TS rules and RPCs as the app.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import {
  ACTOR,
  buatDokumen,
  bukaDatabase,
  dokumen,
  mulaiTransaksi,
  pastikan,
  pindahStatus,
  q,
  qa,
  tutupDatabase,
} from "./lib/demo-status.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

pasangPemuatTs();
const { hitungPayroll } = await import("../src/modules/penggajian/payroll/hitung.ts");
const { tabelTarif } = await import("../src/modules/penggajian/payroll/tarif.ts");
const { susunBarisAkrual } = await import("../src/modules/penggajian/jurnal/rules.ts");

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();
const PROOF = "siap-demo/2026-06-batch.png";

async function asActor(aktor, fn) {
  const session = randomUUID();
  await db.query("insert into auth.sessions (id,user_id,created_at,updated_at) values ($1,$2,now(),now())", [session, aktor]);
  await db.query(
    "select set_config('request.jwt.claims',$1,true),set_config('request.jwt.claim.sub',$2,true),set_config('request.jwt.claim.role','authenticated',true)",
    [JSON.stringify({ sub: aktor, session_id: session, role: "authenticated" }), aktor],
  );
  await db.query("set local role authenticated");
  try {
    return await fn();
  } finally {
    await db.query("reset role");
    await db.query("select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claim.role','',true)");
    await db.query("delete from auth.sessions where id=$1", [session]);
  }
}

async function buatPeriode(period) {
  const doc = await buatDokumen(db, "PERIODE_GAJI", ACTOR.HR, null, period.mulai);
  const id = (
    await qa(
      db,
      `insert into public.periode_gaji (dokumen_id,kode,nama,tanggal_mulai,tanggal_selesai,created_by,updated_by)
       values ($1,$2,$3,$4,$5,$6,$6) returning id`,
      [doc.id, period.kode, period.nama, period.mulai, period.selesai, ACTOR.HR],
    )
  ).id;
  return { ...period, id, dokumenId: doc.id };
}

async function generatePresensi(period) {
  const people = await q(
    db,
    `select k.id,k.nama,k.nik,k.tipe,k.jabatan_id,k.tanggal_masuk::text,k.tanggal_keluar::text,
            d.nama departemen,p.kode ptkp,
            (select nominal from public.gaji_pokok_histori g
             where g.karyawan_id=k.id and g.tanggal_berlaku <= $2
             order by g.tanggal_berlaku desc limit 1) gaji
     from public.karyawan k join public.departemen d on d.id=k.departemen_id
     join public.kategori_ptkp p on p.id=k.kategori_ptkp_id
     where k.tanggal_masuk <= $2 and (k.tanggal_keluar is null or k.tanggal_keluar >= $1)
     order by k.nik`,
    [period.mulai, period.selesai],
  );
  pastikan(people.length > 0 && people.every((k) => k.gaji !== null), `Gaji atau karyawan ${period.kode} belum tersedia.`);
  const days = (
    await q(
      db,
      "select d::date::text tanggal from generate_series($1::date,$2::date,'1 day') d where extract(isodow from d)<6 order by d",
      [period.mulai, period.selesai],
    )
  ).map((x) => x.tanggal);
  const input = [];
  for (const [index, k] of people.entries()) {
    let hadir = 0;
    let alpha = 0;
    const personalDays = days.filter(
      (day) => day >= k.tanggal_masuk && (!k.tanggal_keluar || day <= k.tanggal_keluar),
    );
    for (const [dayIndex, date] of personalDays.entries()) {
      const attendance =
        dayIndex === 3 && index % 4 === 0
          ? "SAKIT"
          : dayIndex === 5 && index % 5 === 0
            ? "IZIN"
            : dayIndex === 8 && index % 6 === 0
              ? "ALPHA"
              : dayIndex === 10 && index % 7 === 0
                ? "CUTI"
                : "HADIR";
      if (attendance === "HADIR") hadir += 1;
      if (attendance === "ALPHA") alpha += 1;
      const pd = await buatDokumen(db, "PRESENSI", ACTOR.HR, null, date);
      await db.query(
        `insert into public.presensi
           (dokumen_id,karyawan_id,tanggal,kehadiran,jam_masuk,jam_pulang,sumber,created_by,updated_by)
         values ($1,$2,$3,$4,case when $4='HADIR' then '08:00'::time end,
                 case when $4='HADIR' then '17:00'::time end,'IMPOR',$5,$5)`,
        [pd.id, k.id, date, attendance, ACTOR.HR],
      );
    }
    input.push({
      id: k.id,
      nama: k.nama,
      nik: k.nik,
      departemen: k.departemen,
      jabatanId: k.jabatan_id,
      ptkpKode: k.ptkp,
      tanggalMasuk: k.tanggal_masuk,
      tanggalKeluar: k.tanggal_keluar,
      gajiPokok: Number(k.gaji),
      hariHadir: hadir,
      hariAlpha: alpha,
      adaPresensiTervalidasi: true,
      lembur: [],
    });
  }
  return { people, input };
}

async function presensiBatal(period) {
  const employee = await qa(
    db,
    `select id from public.karyawan where tanggal_masuk <= $1
     and (tanggal_keluar is null or tanggal_keluar >= $1) order by nik limit 1`,
    [period.mulai],
  );
  pastikan(employee, "Karyawan untuk presensi batal tidak tersedia.");
  const doc = await buatDokumen(db, "PRESENSI", ACTOR.HR, null, "2027-03-05");
  await db.query(
    `insert into public.presensi
       (dokumen_id,karyawan_id,tanggal,kehadiran,sumber,created_by,updated_by)
     values ($1,$2,$3,'IZIN','HR',$4,$4)`,
    [doc.id, employee.id, "2027-03-05", ACTOR.HR],
  );
  await pindahStatus(db, doc.id, "DIBATALKAN", "BATAL", ACTOR.HR, "Presensi ganda dibatalkan");
}

async function prosesPayroll(period, status) {
  const doc = await dokumen(db, period.dokumenId);
  pastikan(doc.status === "TERBUKA", `Periode ${period.kode} harus TERBUKA.`);
  await asActor(ACTOR.HR, () => db.query("select public.rekap_periode($1)", [period.id]));
  const afterRekap = await dokumen(db, period.dokumenId);
  pastikan(afterRekap.status === "REKAP", `Periode ${period.kode} harus REKAP.`);
  if (status === "REKAP") return { kode: period.kode, status: "REKAP" };

  const departments = await q(db, "select public.gj_departemen_periode($1) id", [period.id]);
  await asActor(ACTOR.SUPERVISOR, async () => {
    for (const dep of departments) {
      await db.query("select public.validasi_departemen($1,$2)", [period.id, dep.id]);
    }
  });
  const afterValidasi = await dokumen(db, period.dokumenId);
  pastikan(afterValidasi.status === "TERVALIDASI", `Periode ${period.kode} harus TERVALIDASI.`);

  const people = await q(
    db,
    `select k.id,k.nama,k.nik,k.tipe,k.jabatan_id,k.tanggal_masuk::text,k.tanggal_keluar::text,
            d.nama departemen,p.kode ptkp,
            (select nominal from public.gaji_pokok_histori g
             where g.karyawan_id=k.id and g.tanggal_berlaku <= $2
             order by g.tanggal_berlaku desc limit 1) gaji
     from public.karyawan k join public.departemen d on d.id=k.departemen_id
     join public.kategori_ptkp p on p.id=k.kategori_ptkp_id
     where k.tanggal_masuk <= $2 and (k.tanggal_keluar is null or k.tanggal_keluar >= $1)
     order by k.nik`,
    [period.mulai, period.selesai],
  );
  const days = (
    await q(
      db,
      "select d::date::text tanggal from generate_series($1::date,$2::date,'1 day') d where extract(isodow from d)<6 order by d",
      [period.mulai, period.selesai],
    )
  ).map((x) => x.tanggal);
  const input = [];
  for (const [index, k] of people.entries()) {
    let hadir = 0;
    let alpha = 0;
    const personalDays = days.filter(
      (day) => day >= k.tanggal_masuk && (!k.tanggal_keluar || day <= k.tanggal_keluar),
    );
    for (const [dayIndex] of personalDays.entries()) {
      const attendance =
        dayIndex === 3 && index % 4 === 0
          ? "SAKIT"
          : dayIndex === 5 && index % 5 === 0
            ? "IZIN"
            : dayIndex === 8 && index % 6 === 0
              ? "ALPHA"
              : dayIndex === 10 && index % 7 === 0
                ? "CUTI"
                : "HADIR";
      if (attendance === "HADIR") hadir += 1;
      if (attendance === "ALPHA") alpha += 1;
    }
    input.push({
      id: k.id,
      nama: k.nama,
      nik: k.nik,
      departemen: k.departemen,
      jabatanId: k.jabatan_id,
      ptkpKode: k.ptkp,
      tanggalMasuk: k.tanggal_masuk,
      tanggalKeluar: k.tanggal_keluar,
      gajiPokok: Number(k.gaji),
      hariHadir: hadir,
      hariAlpha: alpha,
      adaPresensiTervalidasi: true,
      lembur: [],
    });
  }
  const calculated = hitungPayroll(period, input, tabelTarif());
  pastikan(calculated.ok, calculated.message);
  const payload = calculated.data.baris.map((b) => ({
    karyawan_id: b.karyawanId,
    nama: b.nama,
    nik: b.nik,
    departemen: b.departemen,
    perlu_penyesuaian_tahunan: b.perluPenyesuaianTahunan,
    komponen: b.komponen.map((k) => ({
      kode: k.kode,
      label: k.label,
      jenis: k.jenis,
      nilai: k.nilai,
      nilai_mentah: k.nilaiMentah,
      dasar: k.dasar,
      versi_tarif: k.versiTarif,
    })),
  }));
  await asActor(ACTOR.HR, () =>
    db.query("select public.simpan_draft_payroll($1,$2::jsonb,$3::jsonb,$4::jsonb)", [
      period.id,
      JSON.stringify(calculated.data.versiTarif),
      JSON.stringify(calculated.data.ditandai),
      JSON.stringify(payload),
    ]),
  );
  await asActor(ACTOR.ACCOUNTING, () => db.query("select public.periksa_payroll($1,'Diperiksa untuk demo status')", [period.id]));
  const types = new Map(people.map((k) => [k.id, k.tipe]));
  const accrual = susunBarisAkrual(
    calculated.data.baris.map((b) => ({
      karyawanId: b.karyawanId,
      nama: b.nama,
      nik: b.nik,
      departemen: b.departemen,
      tipe: types.get(b.karyawanId),
      komponen: b.komponen.map((k) => ({
        kode: k.kode,
        jenis: k.jenis,
        nilai: String(k.nilai),
        nilaiMentah: k.nilaiMentah.toFixed(4),
      })),
    })),
  );
  pastikan(accrual.ok, accrual.message);
  await asActor(ACTOR.DIREKSI, () =>
    db.query("select public.gj007_akrual_payroll($1,'Disetujui untuk demo status',$2::jsonb)", [
      period.id,
      JSON.stringify(accrual.data.map((b) => ({ akun_peran: b.akunPeran, debit: b.debit, kredit: b.kredit }))),
    ]),
  );
  const afterApprove = await dokumen(db, period.dokumenId);
  pastikan(afterApprove.status === "DISETUJUI", `Periode ${period.kode} harus DISETUJUI.`);

  const baris = await q(
    db,
    `select b.karyawan_id,b.nama from public.baris_gaji b
     join public.draft_payroll p on p.id=b.draft_payroll_id
     where p.periode_gaji_id=$1 order by b.nik`,
    [period.id],
  );
  const results = baris.map((p, index) => ({
    karyawan_id: p.karyawan_id,
    status: "DIBAYAR",
    referensi: `DEMO-STATUS-${period.kode}-${String(index + 1).padStart(2, "0")}`,
  }));
  const proof = await readFile("scripts/demo-fixtures/bukti-transfer-demo.png");
  const batchId = await asActor(ACTOR.FINANCE, async () =>
    (
      await db.query(
        "select public.kirim_batch_gaji($1,$2,'bukti-transfer-demo.png','image/png',$3,$4::jsonb) id",
        [period.id, PROOF, proof.length, JSON.stringify(results)],
      )
    ).rows[0].id,
  );
  const transfers = await q(
    db,
    `select x.id,x.referensi,t.nominal from public.percobaan_transfer_gaji x
     join public.transfer_gaji t on t.id=x.transfer_gaji_id
     where x.batch_id=$1 and x.status='DIBAYAR'`,
    [batchId],
  );
  for (const row of transfers) {
    await db.query(
      "select public.post_journal(now(),'PEMBAYARAN_GAJI',$1,$2,'BAYAR_GAJI',$3::jsonb,'IDR',$4,null)",
      [
        row.id,
        row.referensi,
        JSON.stringify([
          { akun_peran: "utang_gaji", debit: String(row.nominal), kredit: "0" },
          { akun_peran: "kas_bank", debit: "0", kredit: String(row.nominal) },
        ]),
        ACTOR.FINANCE,
      ],
    );
  }
  const afterPay = await dokumen(db, period.dokumenId);
  pastikan(afterPay.status === "DIBAYAR", `Periode ${period.kode} harus DIBAYAR, bukan ${afterPay.status}.`);
  return { kode: period.kode, status: "DIBAYAR", transfers: transfers.length };
}

try {
  await mulaiTransaksi(db, "siap-demo-payroll-statuses-v1");
  const conflict = await qa(
    db,
    "select count(*)::int n from public.periode_gaji where kode in ('2027-01','2027-02')",
  );
  if (conflict.n > 0) {
    process.stdout.write("[seed:payroll-status] Status demo Penggajian sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }

  const rekapPeriod = await buatPeriode({
    kode: "2027-01",
    nama: "Januari 2027",
    mulai: "2026-12-21",
    selesai: "2027-01-20",
  });
  await generatePresensi(rekapPeriod);
  await presensiBatal(rekapPeriod);
  const rekap = await prosesPayroll(rekapPeriod, "REKAP");

  const paidPeriod = await buatPeriode({
    kode: "2027-02",
    nama: "Februari 2027",
    mulai: "2027-01-21",
    selesai: "2027-02-20",
  });
  await generatePresensi(paidPeriod);
  const paid = await prosesPayroll(paidPeriod, "DIBAYAR");

  const statuses = await q(
    db,
    `select d.status,count(*)::int n from public.dokumen d
     join public.periode_gaji p on p.dokumen_id=d.id
     where p.kode in ('2027-01','2027-02') group by d.status order by d.status`,
  );
  pastikan(statuses.some((s) => s.status === "REKAP" && s.n === 1), "Contoh REKAP tidak terbentuk.");
  pastikan(statuses.some((s) => s.status === "DIBAYAR" && s.n === 1), "Contoh DIBAYAR tidak terbentuk.");

  await tutupDatabase(db, dry);
  process.stdout.write(
    `[seed:payroll-status] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: ${JSON.stringify({ rekap, paid })}; PRESENSI DIBATALKAN.\n`,
  );
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:payroll-status] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
