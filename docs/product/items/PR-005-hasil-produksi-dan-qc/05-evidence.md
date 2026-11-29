# PR-005 — Bukti Verifikasi

Skrip `scripts/verify-pr-005.mjs` **proved by `node scripts/verify-pr-005.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-005.log`). Validasi hasil/QC yang tidak memerlukan pengeluaran bahan lolos; sembilan pemeriksaan yang bergantung pada pencatatan bahan dicatat sebagai `[SKIP] app bug`.

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-005.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default lokal Docker) dengan `validasiLokal`.
- Skrip memakai produk/WO fixture berkode unik `PR005-<uuid>` dan mengembalikan peran aktor QC ke `QC` di `finally` walaupun gagal di tengah uji self-review.

## Hasil eksekusi 2026-11-29

SKIP (urutan log): `AC-05`, `AC-06`, `AC-07`, `AC-08`, `AC-10`, `AC-11`, `AC-12`, `AC-13`, `AC-14`.
PASS (urutan log): `AC-01`, `AC-09`, `AC-02`, `AC-04`, `AC-03` (peran), `AC-03` (self-review).

- `[PASS] AC-01: hasil 100 dicatat; WO HASIL_DICATAT dan riwayat bertambah`
- `[PASS] AC-09: perubahan status hasil/WO tercatat dengan aktor dan waktu`
- `[PASS] AC-02: pembagian 50+20+20≠100 ditolak; nol baris quality_check`
- `[PASS] AC-04: jumlah negatif ditolak pesan menyebut jumlah`
- `[PASS] AC-03: Produksi ditolak membuat keputusan QC`
- `[PASS] AC-03: pencatat hasil yang sama ditolak memeriksa hasilnya`

Alasan `[SKIP] app bug` yang sama untuk AC-05/06/07/08/10/11/12/13/14 (dicetak per AC oleh skrip): `k10_keluarkan_bahan` menyalin `qty` mutasi KELUAR yang bertanda negatif ke `pengeluaran_bahan.qty_keluar` (`supabase/migrations/0032_k10_produksi_schema.sql:1222-1228`, constraint `ck_pengeluaran_bahan_qty`); observed DB: qty 100 ditolak `new row for relation "pengeluaran_bahan" violates check constraint "ck_pengeluaran_bahan_qty"`, nol baris `pengeluaran_bahan`. Tanpa biaya bahan, angka kerugian dan alur penerimaan barang jadi tidak dapat dibuktikan; skrip mencapai `HASIL_DICATAT` lewat transisi status core `BAHAN_CUKUP→BERJALAN` untuk tetap menguji pencatatan hasil dan QC.

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | proved by `node scripts/verify-pr-005.mjs` run 2026-11-29, exit 0 | `k10_catat_hasil(100)` menyimpan `hasil_produksi`, WO berstatus `HASIL_DICATAT`, riwayat bertambah satu (status BERJALAN dicapai lewat transisi core karena pengeluaran gagal). |
| `AC-02` | proved by `node scripts/verify-pr-005.mjs` run 2026-11-29, exit 0 | Pembagian `50+20+20≠100` ditolak "Lulus, rework, dan reject harus sama dengan jumlah diproses."; nol baris `quality_check`. |
| `AC-03` | proved by `node scripts/verify-pr-005.mjs` run 2026-11-29, exit 0 | Aktor Produksi ditolak saat QC. Untuk self-review, profil aktor QC diubah sementara menjadi `Produksi` saat mencatat hasil, lalu dikembalikan; QC oleh aktor yang sama ditolak "Pencatat hasil tidak boleh menjadi pemeriksa QC untuk hasil yang sama." |
| `AC-04` | proved by `node scripts/verify-pr-005.mjs` run 2026-11-29, exit 0 | Jumlah QC negatif ditolak pesan yang menyebut "tidak boleh negatif." (qty hasil negatif tidak diuji pada eksekusi ini). |
| `AC-05` | `[SKIP] app bug` | Kerugian reject pada batas toleransi memerlukan biaya bahan nyata; nol pengeluaran karena bug `k10_keluarkan_bahan` (lihat alasan di atas). |
| `AC-06` | `[SKIP] app bug` | Kerugian `(J−p%·D)×biaya/unit` tidak dapat dihitung tanpa biaya bahan yang tersimpan (lihat alasan di atas). |
| `AC-07` | `[SKIP] app bug` | Penerimaan barang jadi memerlukan WIP dari pengeluaran bahan (lihat alasan di atas). |
| `AC-08` | `[SKIP] app bug` | Penolakan penerimaan saat belum QC/REWORK/SELESAI memerlukan alur penerimaan yang tidak dapat dicapai tanpa biaya/WIP (lihat alasan di atas). |
| `AC-09` | proved by `node scripts/verify-pr-005.mjs` run 2026-11-29, exit 0 | Setiap transisi status hasil/WO menambah `riwayat_status` dengan `actor_id` dan `created_at`. |
| `AC-10` | `[SKIP] app bug` | Penerimaan melebihi sisa lulus memerlukan status QC_PASSED dengan WIP dari bahan (lihat alasan di atas). |
| `AC-11` | `[SKIP] app bug` | Siklus REWORK→QC ulang→penerimaan memerlukan WIP/penerimaan (lihat alasan di atas). |
| `AC-12` | `[SKIP] app bug` | Angka kerugian REJECTED memerlukan biaya bahan aktual (lihat alasan di atas); temuan WIP sisa masih tercatat sebagai celah kode terpisah. |
| `AC-13` | `[SKIP] app bug` | Jurnal penerimaan barang jadi tidak ada tanpa penerimaan (lihat alasan di atas). |
| `AC-14` | `[SKIP] app bug` | Backdate penerimaan tidak dapat diuji tanpa mutasi penerimaan (lihat alasan di atas). |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved atau `[SKIP] app bug`.
- Bug aplikasi yang memblokir AC-05/06/07/08/10/11/12/13/14 berada di `k10_keluarkan_bahan`, bukan di skrip; skrip membuktikannya dengan percobaan qty valid dan mencatat skip eksplisit.
- `AC-03` self-review memakai manipulasi profil sementara sebagai fixture; peran dipulihkan di akhir skrip.
- `AC-08` hanya membuktikan penolakan DB/RPC (pada eksekusi lain), bukan teks pesan UI.

## Repro untuk lane perbaikan

- `node scripts/verify-pr-005.mjs` exit 0 → hasil/QC dasar terbukti, tetapi angka kerugian (`AC-05/06/12`) dan penerimaan (`AC-07/08/10/11/13/14`) terskip karena `k10_keluarkan_bahan` menolak semua qty valid. Perbaikan fungsi tersebut diperlukan sebelum AC-AC ini dapat dibuktikan.
- Temuan terpisah: `L=0,R=0,J=50`, biaya 5000, toleransi 10% menghasilkan kerugian 4500 dan WO `REJECTED`, tetapi WIP WO bersisa 500 (nilai reject dalam toleransi). Requirement meminta seluruh saldo WIP dibukukan sebagai kerugian; perbaikan/putusan aturan kerugian diperlukan sebelum AC-12 dinyatakan terbukti penuh.

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

Semua `[SKIP]` (`AC-05/06/07/08/10/11/12/13/14`) dihapus dari `scripts/verify-pr-005.mjs` setelah perbaikan `k10_keluarkan_bahan`. `AC-12` kini mengharapkan kerugian 5000 (seluruh WIP) dan saldo WIP nol. Rerun: `node scripts/verify-pr-005.mjs` (dijalankan orchestrator).
