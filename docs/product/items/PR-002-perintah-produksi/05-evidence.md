# PR-002 — Bukti Verifikasi

Skrip `scripts/verify-pr-002.mjs` **proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-002.log`). Tidak ada `[SKIP]`; semua assertion DB di skrip lolos. Fixture WO memakai pasangan `(bom_versi_id, produk_id)` yang berbeda untuk setiap WO agar memenuhi `uq_perintah_produksi_versi_produk`.

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-002.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default lokal Docker) dan penjaga `validasiLokal` menolak target non-lokal.
- Skrip membuat produk dan WO fixture berkode unik `PR002-<uuid>`; hanya jejak `k10_idempotensi` yang dibersihkan (dokumen/WO bersifat append-only).

## Hasil eksekusi 2026-11-29

Baris PASS yang tercatat (urutan log): `AC-01`, `AC-02`, `AC-06`, `AC-03`, `AC-12`, `AC-08`, `AC-07`, `AC-04`, `AC-10`, `AC-11`, `AC-09`, `AC-05`; diakhiri `[verify-pr-002] selesai — semua pemeriksaan DB lolos.`

- `[PASS] AC-01: WO tersimpan lengkap, bernomor core, berstatus DIRENCANAKAN`
- `[PASS] AC-02: nomor WO/2040/05/0039, WO/2040/05/0040, WO/2040/05/0041 unik dan berurutan (format WO/YYYY/MM/URUT)` (nomor urut mengikuti counter DB saat eksekusi)
- `[PASS] AC-03: target 0 dan -1 ditolak tanpa dokumen baru`
- `[PASS] AC-04: tiga transisi tercatat dengan aktor/waktu; riwayat lama utuh`
- `[PASS] AC-05: WO tidak bisa dihapus; batal mengubah status dan menyimpan baris`
- `[PASS] AC-06: WO menyimpan versi BOM yang dipilih; versi baru tidak menggantikannya`
- `[PASS] AC-07: WO tanpa versi BOM berlaku ditolak (DB; pesan UI berbeda)`
- `[PASS] AC-08: actor Gudang ditolak RPC k10_buat_spk`
- `[PASS] AC-09: batal tanpa alasan ditolak; status tidak berubah`
- `[PASS] AC-10: batal dari BERJALAN ditolak; status tetap BERJALAN`
- `[PASS] AC-11: dua transisi di luar tabel ditolak; status dan riwayat tidak berubah`
- `[PASS] AC-12: tgl_target_selesai mundur ditolak`

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | `k10_buat_spk` menghasilkan WO dengan produk, target, tanggal, gudang, versi BOM, nomor `WO/2040/05/####`, status `DIRENCANAKAN`; kolom `perintah_produksi` dibaca ulang. |
| `AC-02` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | Tiga WO berturut-turut memiliki nomor unik, format `WO/TAHUN/BULAN/URUT`, dan URUT naik 1; nomor berasal dari `dokumen`/`dokumen_counter`. |
| `AC-03` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | Target `0` dan `-1` ditolak "Target jumlah harus lebih dari nol." tanpa dokumen baru. |
| `AC-04` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | Transisi `DIRENCANAKAN→CEK_BAHAN→BAHAN_CUKUP→BERJALAN` menambah baris `riwayat_status` berisi aktor dan `created_at`; baris lama sama persis. |
| `AC-05` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | `delete from perintah_produksi` ditolak trigger immutability; batal dengan alasan mengubah status menjadi `DIBATALKAN` dan baris tetap ada. Tombol hapus UI tidak diuji. |
| `AC-06` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | WO menyimpan `bom_versi_id` versi 1; setelah versi 2 dibuat, `bom_versi_id` WO tidak berubah. |
| `AC-07` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | `k10_buat_spk` menolak `bom_versi_id` yang tidak ada dan versi yang belum berlaku pada tanggal perintah. Pesan UI yang menyebut BOM belum diverifikasi. |
| `AC-08` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | RPC dipanggil dengan aktor Gudang dan ditolak "Peran Anda tidak berwenang"; tidak ada WO baru. |
| `AC-09` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | Batal tanpa alasan ditolak "Alasan pembatalan wajib diisi."; status tetap `DIRENCANAKAN`. |
| `AC-10` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | Batal dari `BERJALAN` ditolak "Transisi status SPK tidak diizinkan."; status tetap `BERJALAN`. |
| `AC-11` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | `DIRENCANAKAN→BERJALAN` dan `SELESAI→BERJALAN` ditolak; status dan jumlah riwayat tidak berubah. Status `SELESAI` dibuat sebagai fixture dengan update langsung ke `dokumen`. |
| `AC-12` | proved by `node scripts/verify-pr-002.mjs` run 2026-11-29, exit 0 | `tgl_target_selesai` sebelum `tanggal_perintah` ditolak. |
| `AC-13` | belum terbukti | Tidak ada aksi/service/UI pengubah target, tanggal, atau gudang pada WO (`src/modules/produksi/actions.ts` hanya membuat dan mengubah status). AC ini tidak memiliki kode yang dapat diuji; perlu implementasi atau keputusan lingkup. |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved.
- `AC-05` bagian "tidak ada tombol hapus di UI" dan `AC-08` uji peran dari UI tidak dicakup skrip DB; skrip menguji penolakan pada lapisan RPC/trigger.
- `AC-11` memakai manipulasi status fixture untuk mencapai `SELESAI`; ini menguji penjaga transisi, bukan alur lengkap menuju `SELESAI` (alur tersebut dibuktikan di `PR-005`).
- `AC-13` adalah celah implementasi yang terlihat dari kode saat ini, bukan sekadar utang bukti.

## Repro untuk lane perbaikan

- `node scripts/verify-pr-002.mjs` exit 0 → semua assertion lain lolos; tidak ada aksi/service pengubah target/tanggal/gudang WO di `src/modules/produksi/actions.ts`, sehingga `AC-13` tidak bisa direproduksi sebagai perilaku aplikasi. Perbaikan: tambahkan aksi/service yang hanya aktif pada `DIRENCANAKAN`, lalu assertion DB/UI baru.

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

`AC-13` tidak lagi "belum terbukti": skrip memanggil `k10_ubah_spk` untuk mengubah target, tanggal, dan gudang saat `DIRENCANAKAN`, lalu membuktikan penolakan target 0 dan status `CEK_BAHAN`. Rerun: `node scripts/verify-pr-002.mjs` (dijalankan orchestrator; lane ini tidak menjalankan DB).

