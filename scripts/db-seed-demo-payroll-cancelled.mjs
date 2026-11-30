#!/usr/bin/env node
// Reaches PERIODE_GAJI DIBATALKAN through the official DIPERIKSA -> BATAL
// transition. The period is fully rekap/validated/calculated first so the
// history is not a synthetic final state.
import { randomUUID } from "node:crypto";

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

const dry = process.argv.includes("--dry-run");
const db = await bukaDatabase();
const PERIOD = {
  kode: "2027-03",
  nama: "Maret 2027",
  mulai: "2027-02-21",
  selesai: "2027-03-20",
};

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

async function seed() {
  const doc = await buatDokumen(db, "PERIODE_GAJI", ACTOR.HR, null, PERIOD.mulai);
  const id = (
    await qa(
      db,
      `insert into public.periode_gaji (dokumen_id,kode,nama,tanggal_mulai,tanggal_selesai,created_by,updated_by)
       values ($1,$2,$3,$4,$5,$6,$6) returning id`,
      [doc.id, PERIOD.kode, PERIOD.nama, PERIOD.mulai, PERIOD.selesai, ACTOR.HR],
    )
  ).id;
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
    [PERIOD.mulai, PERIOD.selesai],
  );
  pastikan(people.length > 0 && people.every((k) => k.gaji !== null), "Gaji atau karyawan Maret 2027 belum tersedia.");
  const days = (
    await q(
      db,
      "select d::date::text tanggal from generate_series($1::date,$2::date,'1 day') d where extract(isodow from d)<6 order by d",
      [PERIOD.mulai, PERIOD.selesai],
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
              : "HADIR";
      if (attendance === "HADIR") hadir += 1;
      if (attendance === "ALPHA") alpha += 1;
      const existing = await qa(
        db,
        "select 1 from public.presensi where karyawan_id=$1 and tanggal=$2",
        [k.id, date],
      );
      if (existing) continue;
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
  await asActor(ACTOR.HR, () => db.query("select public.rekap_periode($1)", [id]));
  const departments = await q(db, "select public.gj_departemen_periode($1) id", [id]);
  await asActor(ACTOR.SUPERVISOR, async () => {
    for (const dep of departments) {
      await db.query("select public.validasi_departemen($1,$2)", [id, dep.id]);
    }
  });
  const calculated = hitungPayroll(
    { ...PERIOD, id },
    input,
    tabelTarif(),
  );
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
      id,
      JSON.stringify(calculated.data.versiTarif),
      JSON.stringify(calculated.data.ditandai),
      JSON.stringify(payload),
    ]),
  );
  await asActor(ACTOR.ACCOUNTING, () => db.query("select public.periksa_payroll($1,'Diperiksa untuk contoh pembatalan')", [id]));
  const checked = await dokumen(db, doc.id);
  pastikan(checked.status === "DIPERIKSA", `Periode harus DIPERIKSA, bukan ${checked.status}.`);
  await pindahStatus(db, doc.id, "DIBATALKAN", "BATAL", ACTOR.ACCOUNTING, "Periode gaji dibatalkan setelah pemeriksaan");
  const final = await dokumen(db, doc.id);
  pastikan(final.status === "DIBATALKAN", `Periode harus DIBATALKAN, bukan ${final.status}.`);
  return { kode: PERIOD.kode, status: final.status };
}

try {
  await mulaiTransaksi(db, "siap-demo-payroll-cancelled-v1");
  const existing = await qa(db, "select count(*)::int n from public.periode_gaji where kode=$1", [PERIOD.kode]);
  if (existing.n > 0) {
    process.stdout.write("[seed:payroll-cancelled] Contoh payroll DIBATALKAN sudah ada.\n");
    await tutupDatabase(db, true);
    process.exit(0);
  }
  const result = await seed();
  await tutupDatabase(db, dry);
  process.stdout.write(
    `[seed:payroll-cancelled] ${dry ? "Simulasi dibatalkan" : "Tersimpan"}: ${JSON.stringify(result)}.\n`,
  );
} catch (error) {
  await db.query("rollback").catch(() => {});
  process.stderr.write(`[seed:payroll-cancelled] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
