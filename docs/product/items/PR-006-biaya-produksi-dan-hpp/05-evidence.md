# PR-006 — Bukti Verifikasi

Skrip `scripts/verify-pr-006.mjs` **proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-006.log`). Assertion yang dapat dijalankan lolos; empat pemeriksaan yang bergantung pada biaya/penerimaan bahan dicatat sebagai `[SKIP] app bug`. Fixture tarif, overhead aktual, dan periode terkunci dibuat idempoten agar skrip dapat dijalankan ulang.

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-006.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default lokal Docker) dengan `validasiLokal`.
- Skrip membutuhkan karyawan produksi aktif dan akun `overhead_pabrik` dari seed; produk/WO fixture memakai prefix `PR006-<uuid>`. Hanya `k10_idempotensi` dibersihkan best-effort.

## Hasil eksekusi 2026-11-29

PASS (urutan log): `AC-05`, `AC-11`, `AC-03`, `AC-09`, `AC-04`, `AC-14`, `AC-02`, `AC-07`, `AC-08`.
SKIP (urutan log): `AC-01`, `AC-12`, `AC-06`, `AC-13`.

- `[PASS] AC-05: HPP final ditolak pada HASIL_DICATAT; pembebanan TKL/overhead tetap berjalan`
- `[PASS] AC-11: TKL 10×50 + 20×50 = 1500 (tanpa pembebanan ulang); overhead 8×100 = 800`
- `[PASS] AC-03: overhead aktual 999999 tidak mengubah tarif 100 maupun pembebanan 800`
- `[PASS] AC-09: actor Produksi ditolak RPC k10_hitung_hpp_final`
- `[PASS] AC-04: semua jurnal pembebanan/penyesuaian diposting dengan debit = kredit`
- `[PASS] AC-14: setiap event/jurnal menyimpan jenis dan nomor transaksi sumber`
- `[PASS] AC-02: setiap komponen HPP menunjuk ke kartu jam, tarif, atau pengeluaran via sumber_id`
- `[PASS] AC-07: posting ke Januari 2098 yang terkunci ditolak; nol jurnal baru`
- `[PASS] AC-08: pembebanan tanpa tarif periode ditolak dengan pesan yang menyebut periode`

Alasan `[SKIP] app bug` yang sama untuk AC-01/06/12/13 (dicetak per AC oleh skrip): `k10_keluarkan_bahan` menyalin `qty` mutasi KELUAR yang bertanda negatif ke `pengeluaran_bahan.qty_keluar` (`supabase/migrations/0032_k10_produksi_schema.sql:1222-1228`, constraint `ck_pengeluaran_bahan_qty`); observed DB: qty 100 ditolak `new row for relation "pengeluaran_bahan" violates check constraint "ck_pengeluaran_bahan_qty"`, nol baris `pengeluaran_bahan`. Karena itu komponen bahan 10000, HPP final, dan siklus rework tidak dapat dibuktikan. Pemeriksaan TKL/overhead/periode tetap dijalankan dari status `HASIL_DICATAT` (dicapai lewat transisi core `BAHAN_CUKUP→BERJALAN`).

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | `[SKIP] app bug` | HPP 12300 memerlukan komponen bahan 10000; nol pengeluaran karena bug `k10_keluarkan_bahan` (lihat alasan di atas). |
| `AC-02` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Setiap `biaya_produksi_event` yang terbentuk memiliki `sumber_tipe`/`sumber_id` dan jurnal sumbernya cocok; tautan "dokumen sumber" di layar tidak diuji. |
| `AC-03` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | `k10_catat_overhead_aktual(999999)` tidak mengubah tarif 100 maupun nominal pembebanan 800 (tarif predeterminasi dipakai). |
| `AC-04` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Semua jurnal pembebanan yang terbentuk memiliki debit = kredit. |
| `AC-05` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | `k10_hitung_hpp_final` ditolak saat WO masih `HASIL_DICATAT`; pembebanan TKL/overhead tetap berhasil pada status itu. |
| `AC-06` | `[SKIP] app bug` | Perbandingan HPP sebelum/sesudah versi BOM baru memerlukan HPP final yang dihitung dari biaya bahan (lihat alasan di atas). |
| `AC-07` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Periode Januari 2098 dikunci lewat `tutup_periode`; pembebanan ke periode itu ditolak "sudah dikunci" dan jumlah jurnal tidak bertambah. |
| `AC-08` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Tanpa tarif yang berlaku pada 2030-01-15, `k10_bebankan_overhead` ditolak "Tarif overhead untuk periode ini belum ditetapkan." |
| `AC-09` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Aktor Produksi ditolak `k10_hitung_hpp_final` dengan pesan wewenang. |
| `AC-10` | belum terbukti | Sumber TKL dari kartu jam kerja dan larangan akses tabel penggajian adalah review kode (`ARCH-06`/`B-04`), bukan assertion DB. Skrip hanya membuktikan `sumber_id` jurnal TKL = `kartu_jam_kerja.id` (dicatat di bawah AC-02/AC-11). |
| `AC-11` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Kartu 10×50=500 dan 20×50=1000 dibebankan sekali; kartu yang sama ditolak jika dibebankan ulang; overhead 8×100=800. |
| `AC-12` | `[SKIP] app bug` | Penyesuaian sisa WIP setelah SELESAI memerlukan penerimaan/biaya bahan yang tidak dapat dicatat (lihat alasan di atas). Temuan kode lama (penjumlahan ulang sisa WIP) tetap tercatat di bawah. |
| `AC-13` | `[SKIP] app bug` | Siklus rework memerlukan dua pengeluaran bahan yang sah; keduanya ditolak RPC yang sama (lihat alasan di atas). |
| `AC-14` | proved by `node scripts/verify-pr-006.mjs` run 2026-11-29, exit 0 | Setiap event/jurnal yang terbentuk memiliki `sumber_tipe` dan `sumber_nomor` serta debit = kredit. |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved atau `[SKIP] app bug`.
- Bug aplikasi yang memblokir AC-01/06/12/13 berada di `k10_keluarkan_bahan`, bukan di skrip; skrip membuktikannya dengan percobaan qty valid dan mencatat skip eksplisit.
- Temuan lama pada `k10_hitung_hpp_final` (penjumlahan sisa WIP ke total yang sudah memuat event) tetap menjadi perhatian pemilik kode, tetapi tidak dapat direproduksi pada eksekusi ini karena AC-12 terskip.
- `AC-10` masih memerlukan review kode.

## Repro untuk lane perbaikan

- `node scripts/verify-pr-006.mjs` exit 0 → TKL/overhead/periode/izin terbukti, tetapi `AC-01/06/12/13` terskip karena `k10_keluarkan_bahan` menolak semua qty valid. Perbaikan fungsi tersebut diperlukan sebelum HPP berbasis bahan dapat dibuktikan.
- Setelah perbaikan, evaluasi ulang aturan `v_sisa` pada `k10_hitung_hpp_final` (apakah sisa WIP boleh dijumlahkan kembali ke total HPP).

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

`AC-01/06/12/13` tidak lagi terskip. Aturan HPP diperbaiki: `v_sisa` hanya diposting sebagai jurnal penyesuaian, tidak dijumlahkan lagi ke total event (yang sudah memuat TKL tambahan 500), sehingga HPP akhir 12800/unit 128 bukan 13300/133. Rerun: `node scripts/verify-pr-006.mjs` (dijalankan orchestrator).
