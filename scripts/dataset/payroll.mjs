import { ACTOR } from "./config.mjs";
import { addDays, insertRows, uuid } from "./lib.mjs";
import { createDoc, createJournal } from "./docs.mjs";

const pad = (value) => String(value).padStart(2, "0");
const stamp = (date, hour = 9) => `${date}T${pad(hour)}:00:00+07:00`;

function weekdays(start, end) {
  const days = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function previousMonth(month) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

const LABEL = {
  GAJI_POKOK: "Gaji pokok",
  TUNJANGAN_TETAP: "Tunjangan tetap",
  TUNJANGAN_KEHADIRAN: "Tunjangan kehadiran",
  LEMBUR: "Lembur",
  BPJS_KESEHATAN: "BPJS Kesehatan",
  BPJS_JHT: "BPJS Ketenagakerjaan JHT",
  BPJS_JP: "BPJS Ketenagakerjaan JP",
  PPH21: "PPh Pasal 21",
  BPJS_JHT_PEMBERI_KERJA: "BPJS JHT pemberi kerja",
  BPJS_JP_PEMBERI_KERJA: "BPJS JP pemberi kerja",
  BPJS_KESEHATAN_PEMBERI_KERJA: "BPJS Kesehatan pemberi kerja",
  BPJS_JKK: "BPJS JKK",
  BPJS_JKM: "BPJS JKM",
};

const JENIS = {
  GAJI_POKOK: "tambah",
  TUNJANGAN_TETAP: "tambah",
  TUNJANGAN_KEHADIRAN: "tambah",
  LEMBUR: "tambah",
  BPJS_KESEHATAN: "kurang",
  BPJS_JHT: "kurang",
  BPJS_JP: "kurang",
  PPH21: "kurang",
  BPJS_JHT_PEMBERI_KERJA: "pemberi_kerja",
  BPJS_JP_PEMBERI_KERJA: "pemberi_kerja",
  BPJS_KESEHATAN_PEMBERI_KERJA: "pemberi_kerja",
  BPJS_JKK: "pemberi_kerja",
  BPJS_JKM: "pemberi_kerja",
};

export async function runPayroll(ctx, months) {
  const departments = new Map(
    (await ctx.client.query("select id, nama from public.departemen")).rows.map((row) => [row.id, row.nama]),
  );

  const periods = months.map((month, index) => ({
    month,
    index,
    start: `${previousMonth(month)}-21`,
    end: `${month}-20`,
    name: `Periode ${month}`,
    closed: true,
  }));
  periods.push({
    month: "2026-12",
    index: periods.length,
    start: "2026-11-21",
    end: "2026-12-20",
    name: "Periode 2026-12",
    closed: false,
  });

  for (const period of periods) {
    const doc = await createDoc(ctx, {
      tipe: "PERIODE_GAJI",
      month: period.month,
      tanggal: stamp(period.end, 9),
      status: period.closed ? "DIPOSTING" : "TERBUKA",
      actor: ACTOR.hr,
      nominal: null,
      posted: period.closed,
    });
    const periodeId = uuid(`periode-gaji:${doc.id}`);
    await insertRows(ctx.client, "periode_gaji", [{
      id: periodeId,
      dokumen_id: doc.id,
      tipe_dokumen: "PERIODE_GAJI",
      kode: period.start.slice(0, 7),
      nama: period.name,
      tanggal_mulai: period.start,
      tanggal_selesai: period.end,
      created_by: ACTOR.hr,
      created_at: stamp(period.end, 9),
      updated_by: ACTOR.hr,
      updated_at: stamp(period.end, 9),
      putaran_rekap: 1,
    }]);

    const days = weekdays(period.start, period.end);

    if (!period.closed) {
      // The December demo period stays open and its attendance stops before
      // 15 Dec so the demo can record attendance live from that day on.
      const openDays = days.filter((date) => date < "2026-12-15");
      for (const employee of ctx.employees) {
        for (const date of openDays) {
          const attendance = await createDoc(ctx, {
            tipe: "PRESENSI",
            month: date.slice(0, 7),
            tanggal: stamp(date, 8),
            status: "MENUNGGU_VALIDASI_SUPERVISOR",
            actor: ACTOR.hr,
            nominal: null,
            posted: false,
          });
          await insertRows(ctx.client, "presensi", [{
            id: uuid(`presensi:${employee.id}:${date}`),
            dokumen_id: attendance.id,
            tipe_dokumen: "PRESENSI",
            karyawan_id: employee.id,
            tanggal: date,
            kehadiran: "HADIR",
            jam_masuk: "08:00",
            jam_pulang: "17:00",
            keterangan: null,
            sumber: "HR",
            created_by: ACTOR.hr,
            created_at: stamp(date, 8),
            updated_by: ACTOR.hr,
            updated_at: stamp(date, 8),
            impor_presensi_id: null,
          }]);
        }
      }
      continue;
    }

    const draftId = uuid(`draft:${periodeId}`);
    await insertRows(ctx.client, "draft_payroll", [{
      id: draftId,
      periode_gaji_id: periodeId,
      versi_tarif: JSON.stringify({ sumber: "dataset-operasional", berlaku: "2026-01-01" }),
      ditandai: JSON.stringify([]),
      created_by: ACTOR.hr,
      created_at: stamp(period.end, 10),
      updated_by: ACTOR.hr,
      updated_at: stamp(period.end, 10),
    }]);

    const rows = [];
    const components = [];
    const slips = [];
    const transfers = [];
    let grossProduction = 0;
    let grossAdmin = 0;
    let netTotal = 0;
    let bpjsEmployee = 0;
    let bpjsEmployer = 0;
    let pphTotal = 0;

    for (const [index, employee] of ctx.employees.entries()) {
      for (const date of days) {
        const attendance = await createDoc(ctx, {
          tipe: "PRESENSI",
          month: date.slice(0, 7),
          tanggal: stamp(date, 8),
          status: "TERVALIDASI",
          actor: ACTOR.hr,
          nominal: null,
          posted: false,
        });
        await insertRows(ctx.client, "presensi", [{
          id: uuid(`presensi:${employee.id}:${date}`),
          dokumen_id: attendance.id,
          tipe_dokumen: "PRESENSI",
          karyawan_id: employee.id,
          tanggal: date,
          kehadiran: "HADIR",
          jam_masuk: "08:00",
          jam_pulang: "17:00",
          keterangan: null,
          sumber: "IMPOR",
          created_by: ACTOR.hr,
          created_at: stamp(date, 8),
          updated_by: ACTOR.hr,
          updated_at: stamp(date, 8),
          impor_presensi_id: null,
        }]);
      }

      const pokok = employee.gaji;
      const tunjangan = Math.round(pokok * 0.05);
      const kehadiran = 25_000 * days.length;
      const overtimeMinutes = index % 5 === 0 ? 120 : 0;
      const lembur = Math.round(((pokok + tunjangan) / 173) * 1.5 * (overtimeMinutes / 60));
      const bruto = pokok + tunjangan + kehadiran + lembur;

      const kesehatanEmployee = Math.round(Math.min(bruto, 12_000_000) * 0.01);
      const jhtEmployee = Math.round(bruto * 0.02);
      const jpEmployee = Math.round(Math.min(bruto, 11_086_300) * 0.01);
      const pph = Math.round(bruto * 0.02);
      const net = bruto - kesehatanEmployee - jhtEmployee - jpEmployee - pph;

      const kesehatanEmployer = Math.round(Math.min(bruto, 12_000_000) * 0.04);
      const jhtEmployer = Math.round(bruto * 0.037);
      const jpEmployer = Math.round(Math.min(bruto, 11_086_300) * 0.02);
      const jkk = Math.round(bruto * 0.0127);
      const jkm = Math.round(bruto * 0.003);
      const employerTotal = kesehatanEmployer + jhtEmployer + jpEmployer + jkk + jkm;

      const barisId = uuid(`baris:${periodeId}:${employee.id}`);
      rows.push({
        id: barisId,
        draft_payroll_id: draftId,
        karyawan_id: employee.id,
        nama: employee.nama,
        nik: employee.nik,
        departemen: departments.get(employee.departemen_id) ?? "—",
        perlu_penyesuaian_tahunan: period.month === "2026-11",
      });

      const values = [
        ["GAJI_POKOK", pokok, "Gaji pokok sesuai riwayat"],
        ["TUNJANGAN_TETAP", tunjangan, "5% dari gaji pokok"],
        ["TUNJANGAN_KEHADIRAN", kehadiran, `${days.length} hari hadir`],
        ["LEMBUR", lembur, `${overtimeMinutes} menit lembur`],
        ["BPJS_KESEHATAN", kesehatanEmployee, "1% dari upah, batas Rp12.000.000"],
        ["BPJS_JHT", jhtEmployee, "2% dari upah"],
        ["BPJS_JP", jpEmployee, "1% dari upah, batas Rp11.086.300"],
        ["PPH21", pph, "TER bulanan"],
        ["BPJS_JHT_PEMBERI_KERJA", jhtEmployer, "3,7% dari upah (pemberi kerja)"],
        ["BPJS_JP_PEMBERI_KERJA", jpEmployer, "2% dari upah, batas Rp11.086.300 (pemberi kerja)"],
        ["BPJS_KESEHATAN_PEMBERI_KERJA", kesehatanEmployer, "4% dari upah, batas Rp12.000.000 (pemberi kerja)"],
        ["BPJS_JKK", jkk, "1,27% dari upah (pemberi kerja)"],
        ["BPJS_JKM", jkm, "0,3% dari upah (pemberi kerja)"],
      ];
      for (const [kode, nilai, dasar] of values) {
        components.push({
          id: uuid(`komponen:${barisId}:${kode}`),
          baris_gaji_id: barisId,
          kode,
          label: LABEL[kode],
          jenis: JENIS[kode],
          nilai,
          nilai_mentah: nilai,
          dasar,
          versi_tarif: "DATASET-2026",
          koreksi_nilai_semula: null,
          koreksi_alasan: null,
          koreksi_by: null,
          koreksi_at: null,
        });
      }

      slips.push({
        id: uuid(`slip:${periodeId}:${employee.id}`),
        periode_gaji_id: periodeId,
        karyawan_id: employee.id,
        jenis: "ASLI",
        alasan: null,
        menggantikan_id: null,
        created_by: ACTOR.hr,
        created_at: stamp(period.end, 11),
      });
      transfers.push({
        id: uuid(`transfer:${periodeId}:${employee.id}`),
        periode_gaji_id: periodeId,
        karyawan_id: employee.id,
        nominal: net,
        status: "DIBAYAR",
        created_by: ACTOR.finance,
        created_at: stamp(period.end, 15),
        updated_by: ACTOR.finance,
        updated_at: stamp(period.end, 15),
      });

      if (employee.tipe === "PRODUKSI") grossProduction += bruto;
      else grossAdmin += bruto;
      netTotal += net;
      bpjsEmployee += kesehatanEmployee + jhtEmployee + jpEmployee;
      bpjsEmployer += employerTotal;
      pphTotal += pph;
    }

    await insertRows(ctx.client, "baris_gaji", rows);
    await insertRows(ctx.client, "komponen_gaji", components);
    await insertRows(ctx.client, "slip_gaji", slips);
    await insertRows(ctx.client, "transfer_gaji", transfers);

    const lines = [];
    if (grossProduction > 0) lines.push(["tenaga_kerja_langsung", grossProduction, 0]);
    if (grossAdmin > 0) lines.push(["beban_gaji_admin", grossAdmin, 0]);
    lines.push(["utang_gaji", 0, netTotal]);
    lines.push(["utang_bpjs", 0, bpjsEmployee]);
    lines.push(["utang_pph21", 0, pphTotal]);
    lines.push(["beban_bpjs_pemberi_kerja", bpjsEmployer, 0]);
    lines.push(["utang_bpjs_pemberi_kerja", 0, bpjsEmployer]);
    await createJournal(ctx, {
      tanggal: stamp(period.end, 16),
      tipe: "PAYROLL_GAJI",
      sumberId: doc.id,
      sumberNomor: doc.nomor,
      pemicu: "AKRUAL",
      lines,
      actor: ACTOR.accounting,
    });
    await createJournal(ctx, {
      tanggal: stamp(period.end, 17),
      tipe: "PEMBAYARAN_GAJI",
      sumberId: doc.id,
      sumberNomor: doc.nomor,
      pemicu: "BAYAR",
      lines: [["utang_gaji", netTotal, 0], ["kas_bank", 0, netTotal]],
      actor: ACTOR.finance,
    });
  }
}
