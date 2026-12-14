#!/usr/bin/env node
// Dataset gate: fails when the six-month dataset is internally inconsistent.

import { connect } from "./lib.mjs";
import { AS_OF } from "./config.mjs";

const CHECKS = [
  ["jurnal balance", "select coalesce(sum(debit)-sum(kredit),0)::text v from public.detail_jurnal", "0.00"],
  ["jurnal bulat tanpa sen", "select count(*)::text v from public.detail_jurnal where debit <> trunc(debit) or kredit <> trunc(kredit)", "0"],
  ["mutasi bulat tanpa sen", "select count(*)::text v from public.mutasi_stok where nilai <> trunc(nilai)", "0"],
  ["saldo bulat tanpa sen", "select count(*)::text v from public.saldo_stok where nilai <> trunc(nilai)", "0"],
  ["stok = mutasi", `select count(*)::text v from public.saldo_stok s
      join (select produk_id, gudang_id,
              sum(case when tipe in ('MASUK','TRANSFER_MASUK') then qty else -qty end) q
            from public.mutasi_stok group by 1,2) m using (produk_id, gudang_id)
      where abs(s.qty - m.q) > 0.001`, "0"],
  ["stok tidak negatif", "select count(*)::text v from public.saldo_stok where qty < 0 or nilai < 0", "0"],
  ["piutang = faktur - pembayaran - retur", `select count(*)::text v from public.faktur f
      where abs(f.sisa_piutang - (f.total
        - coalesce((select sum(nominal) from public.pembayaran_alokasi a where a.faktur_id=f.id),0)
        - coalesce((select sum(total_kredit_memo) from public.retur_penjualan r where r.faktur_id=f.id and r.status='SELESAI'),0))) > 1`, "0"],
  ["utang = invoice - pembayaran", `select count(*)::text v from public.invoice_pemasok i
      where (i.total - coalesce((select sum(nominal) from public.pembayaran_pemasok_alokasi a where a.invoice_id=i.dokumen_id),0)) < 0`, "0"],
  ["status dokumen sah", `select count(*)::text v from public.dokumen d
      where not exists (select 1 from public.jenis_dokumen_status s where s.tipe=d.tipe and s.status=d.status)`, "0"],
  ["setiap hasil punya QC", `select count(*)::text v from public.hasil_produksi h
      where not exists (select 1 from public.quality_check q where q.hasil_produksi_id=h.id)`, "0"],
  ["setiap SPK selesai punya biaya", `select count(*)::text v from public.perintah_produksi p
      join public.dokumen d on d.id=p.dokumen_id
      where d.status not in ('BERJALAN','DIRENCANAKAN')
        and not exists (select 1 from public.biaya_produksi_event e where e.wo_id=p.dokumen_id)`, "0"],
  ["departemen aktif punya Supervisor Lapangan", `select count(*)::text v from public.departemen d
      where exists (select 1 from public.karyawan k where k.departemen_id=d.id and k.status='AKTIF')
        and not exists (select 1 from public.profiles p
          where p.id=d.supervisor_id and p.aktif and p.peran='Supervisor Lapangan')`, "0"],
  ["payroll selesai punya draft", `select count(*)::text v from public.periode_gaji p
      join public.dokumen d on d.id=p.dokumen_id
      where d.status='DIPOSTING'
        and not exists (select 1 from public.draft_payroll dp where dp.periode_gaji_id=p.id)`, "0"],
  ["payroll punya slip dan transfer", `select count(*)::text v from public.baris_gaji b
      where not exists (select 1 from public.slip_gaji s where s.karyawan_id=b.karyawan_id)
         or not exists (select 1 from public.transfer_gaji t where t.karyawan_id=b.karyawan_id)`, "0"],
  ["tidak ada teks demo", `select count(*)::text v from (
      select nama from public.pelanggan union all select nama from public.pemasok
      union all select nama from public.produk union all select nama from public.karyawan) x
      where lower(nama) similar to '%(demo|dummy|contoh|uji|test)%'`, "0"],
  ["bulan lalu terkunci", `select count(*)::text v from public.periode_akuntansi
      where tahun=2026 and bulan between 5 and 11 and status='kunci'`, "7"],
  ["desember terbuka", `select count(*)::text v from public.periode_akuntansi
      where tahun=2026 and bulan=12 and status='buka'`, "1"],
  ["antrean berjalan", `select count(*)::text v from public.dokumen
      where status in ('MENUNGGU_PERSETUJUAN','DIAJUKAN','SIAP_KIRIM') and periode='2026-12-01'`, null],
  ["notifikasi", "select count(*)::text v from public.notifikasi", null],
  ["mutasi bank", "select count(*)::text v from public.mutasi_bank", null],
  ["timeline mutasi <= as-of", `select count(*)::text v from public.mutasi_stok where tanggal::date > '${AS_OF}'::date`, "0"],
  ["timeline dokumen <= as-of", `select count(*)::text v from public.dokumen where created_at::date > '${AS_OF}'::date or updated_at::date > '${AS_OF}'::date`, "0"],
  ["retur penjualan", "select count(*)::text v from public.retur_penjualan where status='SELESAI'", null],
  ["retur pemasok", "select count(*)::text v from public.retur_pemasok", null],
];

export async function verifyDataset(client) {
  const failures = [];
  const summary = [];
  for (const [name, sql, expected] of CHECKS) {
    const { rows } = await client.query(sql);
    const value = rows[0].v;
    const pass = expected === null ? Number(value) > 0 : String(value) === expected;
    summary.push(`${pass ? "PASS" : "FAIL"} ${name}: ${value}`);
    if (!pass) failures.push(`${name} (${value}, diharapkan ${expected ?? "> 0"})`);
  }
  return { failures, summary };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const client = await connect();
  try {
    const { failures, summary } = await verifyDataset(client);
    process.stdout.write(`${summary.join("\n")}\n`);
    if (failures.length) {
      process.stderr.write(`[dataset] verifikasi gagal:\n- ${failures.join("\n- ")}\n`);
      process.exitCode = 1;
    } else {
      process.stdout.write("[dataset] verifikasi lulus\n");
    }
  } finally {
    await client.end();
  }
}
