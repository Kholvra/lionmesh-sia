# PR-003 — Bukti Verifikasi

Skrip `scripts/verify-pr-003.mjs` **proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0** (log: `/tmp/ev-run2/verify-pr-003.log`). Tidak ada `[SKIP]`; semua assertion DB di skrip lolos. `toleransi_scrap` dibaca dari `bom_versi` (bukan `produk_komponen`), status PR dari `dokumen`, dan versi optimistik dari `dokumen.versi`; setiap WO tambahan memakai versi BOM/product unik.

## Prasyarat eksekusi

- Jalankan pada database lokal yang segar: `pnpm db:reset && pnpm db:seed:local`.
- Dari root repo: `node scripts/verify-pr-003.mjs`.
- Koneksi memakai `SUPABASE_DB_URL` (default lokal Docker) dengan `validasiLokal`.
- Skrip memakai produk/gudang fixture berkode unik `PR003-<uuid>` dan RPC `k10_*`/`ajukan_pr`; hanya `k10_idempotensi` dibersihkan best-effort.

## Hasil eksekusi 2026-11-29

Baris PASS yang tercatat (urutan log): `AC-01`, `AC-03`, `AC-02`, `AC-06`, `AC-04`, `AC-09`, `AC-10`, `AC-11`, `AC-08`, `AC-05`, `AC-12`; diakhiri `[verify-pr-003] selesai — semua pemeriksaan DB lolos.`

- `[PASS] AC-01: kebutuhan A = ceil(5 × 4 × 1,1) = 22; saldo gudang sumber = 10`
- `[PASS] AC-02: status BAHAN_KURANG tercapai dan riwayat +1 (pemicu otomatis tidak ada)`
- `[PASS] AC-03: saldo dan jumlah mutasi identik sebelum/sesudah pembacaan kebutuhan`
- `[PASS] AC-04: PR tercatat lewat k10_ajukan_permintaan_bahan → ajukan_pr dengan wo_id`
- `[PASS] AC-05: PR DITOLAK tidak dapat diterbitkan PO; nol baris po`
- `[PASS] AC-06: WO DIRENCANAKAN ditolak saat diajukan PR`
- `[PASS] AC-08: Penjualan ditolak; jumlah PR untuk WO tetap satu (Gudang ditolak wrapper — lihat catatan)`
- `[PASS] AC-09: satu baris PR untuk selisih 12; komponen B cukup tidak ikut`
- `[PASS] AC-10: PR memakai gudang sumber WO; master memiliki dua gudang aktif`
- `[PASS] AC-11: PR kedua ditolak; tepat satu PR aktif untuk WO`
- `[PASS] AC-12: PR menjadi DISETUJUI tetapi WO tetap BAHAN_KURANG — efek otomatis tidak terpasang (dicatat sebagai celah)`

## Pemetaan AC

| AC | Hasil | Bukti / alasan |
|---|---|---|
| `AC-01` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 | Angka BOM versi WO (`qty_per_unit=4`, `toleransi_scrap=10` dari `bom_versi`) dan target WO (5) dibaca dari DB; kebutuhan dihitung `ceil(5×4×1,1)=22`. Angka ini sesuai rumus, tetapi layar/detail WO tidak dijalankan skrip. |
| `AC-02` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 (sebagian) | Skrip membuktikan status WO menjadi `BAHAN_KURANG` lewat transisi core dan riwayat bertambah 1, dengan kebutuhan 22 > stok 10. Tidak ada RPC "cek bahan" yang menghitung dan mengubah status otomatis; pemicu otomatis belum terbukti. |
| `AC-03` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 | `saldo_stok.qty`, `nilai`, dan jumlah `mutasi_stok` identik sebelum/sesudah pembacaan kebutuhan. |
| `AC-04` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 | `k10_ajukan_permintaan_bahan` → `ajukan_pr()` menghasilkan dokumen PR dengan `wo_id` yang sama; tidak ada insert langsung dari modul yang diuji skrip (review kode tetap diperlukan untuk INV-01). |
| `AC-05` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 (sebagian) | Skrip membuktikan PR `DITOLAK` tidak bisa menjadi PO (nol baris `po`). Tidak ada hook DB/service yang mengubah WO `BAHAN_KURANG` menjadi `DIBATALKAN` saat PR ditolak, jadi bagian itu tidak diklaim. |
| `AC-06` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 | `k10_ajukan_permintaan_bahan` menolak WO `DIRENCANAKAN` dengan pesan yang menyebut status; status WO tidak berubah. |
| `AC-07` | belum terbukti | WO tanpa versi BOM berlaku tidak dapat dibuat (`PR-002` AC-07), sehingga tidak ada negara yang bisa diajukan. Tidak ada jalur alternatif untuk menguji pesan ini. |
| `AC-08` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 (sebagian) | Skrip membuktikan aktor Penjualan ditolak dan jumlah PR tetap satu. Namun `k10_ajukan_permintaan_bahan` mengizinkan hanya `Produksi` (`array['Produksi']`), sehingga peran Gudang yang seharusnya diizinkan juga ditolak; perlu perbaikan/putusan sebelum AC dinyatakan terpenuhi penuh. |
| `AC-09` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 | PR memuat tepat satu baris untuk komponen A sejumlah selisih 22−10=12; komponen B yang tidak berselisih tidak masuk. Nilai baris disuplai pemanggil RPC; perhitungan otomatis di layar belum diuji. |
| `AC-10` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 (sebagian) | PR memakai `gudang_id` WO dan master memiliki dua gudang aktif. Pilihan gudang pada layar (tampil/tidaknya) tidak diuji. |
| `AC-11` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 | PR kedua untuk WO sama ditolak "Perintah produksi sudah memiliki permintaan pembelian aktif."; tepat satu PR aktif tersimpan. Teks persis pada requirement ("Perintah ini sudah punya permintaan bahan...") belum diverifikasi di UI. |
| `AC-12` | proved by `node scripts/verify-pr-003.mjs` run 2026-11-29, exit 0 (sebagian) | Skrip memeriksa alur PR `DIAJUKAN→MENUNGGU_PERSETUJUAN→DISETUJUI`, tetapi WO tetap `BAHAN_KURANG`; tidak ada pengikutan status WO maupun alur `REVISI` yang mengubahnya. Efek yang diminta AC tidak terpasang. |

## Catatan

- Bukti di atas berasal dari eksekusi DB nyata 2026-11-29; tidak ada lagi status "menunggu eksekusi orchestrator" untuk AC yang tercantum sebagai proved.
- Celah terlihat: tidak ada implementasi "cek bahan" atomik yang menghitung kebutuhan, membandingkan stok, dan memindahkan status WO; tidak ada pengait approval/penolakan PR ke status WO. Ini bukan masalah putusan tech lead, melainkan fungsi yang belum ada dan berada di luar file yang boleh disentuh agent ini.
- `AC-08` memiliki ketidaksesuaian perilaku (Gudang ditolak) yang perlu ditangani pemilik kode.
- `AC-01`/`AC-09` membuktikan angka sumber dan rumus, bukan tampilan UI.

## Repro untuk lane perbaikan

- `node scripts/verify-pr-003.mjs` exit 0 → `AC-02` hanya lolos karena skrip memanggil `k10_pindah_status_spk` sendiri; tidak ada RPC cek-bahan yang menghitung 22 > stok 10 lalu memindahkan WO. Perbaikan: RPC/service cek atomik + assertion status otomatis.
- skrip yang sama → `AC-05`: PR ditolak, `po` nol baris, tetapi WO tetap `BAHAN_KURANG` (harus `DIBATALKAN`). `AC-12`: PR `DISETUJUI`, WO tetap `BAHAN_KURANG` (harus `MENUNGGU_PEMBELIAN`). Perbaikan: hook approval/penolakan PR → WO.
- skrip yang sama → `AC-08`: aktor Gudang ditolak `k10_ajukan_permintaan_bahan` (`0032:1135` hanya `array['Produksi']`), padahal requirement mengizinkan Produksi dan Gudang.

## Status setelah perbaikan lane PR-evidence-gaps (2026-11-29)

`AC-02/05/08/12` kini memiliki assert hidup: `k10_cek_bahan_spk` menghitung kebutuhan 22 > stok 10 dan memindahkan WO otomatis; penolakan PR membatalkan WO, persetujuan memindahkan WO ke `MENUNGGU_PEMBELIAN`, dan Gudang diizinkan mengajukan. Rerun: `node scripts/verify-pr-003.mjs` (dijalankan orchestrator).
