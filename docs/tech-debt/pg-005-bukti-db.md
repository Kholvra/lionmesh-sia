# PG-005: bukti database dan tarif PPN menunggu pengisian

Status: **bukti DB terverifikasi oleh skrip** (2026-11-29; `node scripts/verify-pg-005.mjs`, exit 0).
Skrip dijalankan dua kali berturut-turut pada database lokal yang sama.

## Skrip pembuktian

`node scripts/verify-pg-005.mjs`

Prasyarat: Supabase lokal hasil reset+seed oleh orchestrator, `SUPABASE_DB_URL`
lokal, `pg` terpasang. Skrip membuka satu transaksi dan meng-`rollback`
semua tulisan di `finally`.

### Tarif PPN pada skrip

Karena seed tarif belum ada (P2 #5 — keputusan tech lead), skrip menyisipkan
dua baris `konfigurasi_pajak` **uji** dengan `berlaku_mulai` unik
(`2093-01-01`, `2093-07-01`), nama berlabel `BARIS-UJI-PG005-...-BUKAN-TARIF-REGULASI`,
dan angka sintetis `7.25` / `12.50`. Angka itu **bukan** tarif regulasi dan
bukan nilai produksi. Skrip tidak mengubah seed atau migrasi. Jika tech lead
menyediakan tarif resmi, baris uji tetap dipakai hanya untuk menguji logika
berversi.

## AC yang dinyatakan terbukti oleh skrip ini

Semua butir di bawah **proved by `node scripts/verify-pg-005.mjs` run 2026-11-29,
exit 0**; baris PASS aktual tercantum di "Hasil eksekusi" di bawah.
RPC nyata: `ajukan_pr`, `periksa_pr`, `setujui_dokumen`,
`simpan_penawaran_harga`, `tetapkan_pemasok_pr_dengan_alasan`, `terbitkan_po`,
`catat_penerimaan`, `batalkan_po_dengan_permintaan`, `batalkan_pr`,
`catat_konfirmasi_po`, `tolak_dokumen`.

- `AC-01` — PO terbit dari PR `PEMASOK_DITETAPKAN`; nomor unik
  `PURCHASE_ORDER/{tahun}/{bulan}/{urut}`, status `DITERBITKAN`, PR ikut
  `DITERBITKAN`.
- `AC-02` — `po_item.ppn_persen` mengikuti tarif uji yang berlaku pada tanggal
  PO (dua tanggal, dua versi tarif).
- `AC-03` — PR `DITOLAK` dan PR `DIBATALKAN` gagal diterbitkan.
- `AC-04` — PR tanpa pemasok ditolak dengan pesan yang diharapkan.
- `AC-05` — PO tanpa baris dan dengan qty `0` ditolak; tidak ada PO terbentuk.
- `AC-06` dan `AC-07` — jumlah `mutasi_stok`, saldo stok, jumlah jurnal/detail,
  dan saldo utang tidak berubah sebelum/sesudah penerbitan.
- `AC-09` — riwayat PO berisi satu baris `BUAT` saat terbit; konfirmasi
  pemasok adalah catatan teks dan tidak menambah baris riwayat status.
- `AC-10` dan `AC-13` — pembatalan PO ber-alasan mengubah PO dan PR menjadi
  `DIBATALKAN`, riwayat keduanya mencatat alasan, PR lama gagal diterbitkan,
  dan PR baru berhasil sampai PO.
- `AC-12` — pembatalan tanpa alasan ditolak; PO tetap `DITERBITKAN`.
- `AC-14` — pembatalan setelah penerimaan pertama ditolak; PO tetap
  `DITERIMA_SEBAGIAN`.
- `AC-15` — `batalkan_pr` menolak PR yang sudah menjadi PO (cakupan lintas item
  PG-002 juga dibuktikan di sini).

`AC-08` (edit PO lewat alat pengembang/UI), `AC-11` (pengulangan setelah
`pnpm db:reset`), dan screenshot 1280px **belum** dibuktikan. Perlu dicatat:
pada level DB tidak ada pengujian edit paksa `po_item`; AC-08 bergantung pada
lapisan action/UI.

## Keputusan yang masih terbuka

- P2 #5: tarif PPN resmi belum ditentukan; skrip hanya memakai angka uji.
- P2 #3: exception penerimaan sebagian (lihat `pg-006-bukti-db.md`).
- Nomor migrasi `0025` (`D-09`) tetap menunggu konfirmasi tech lead.

## Hasil eksekusi (2026-11-29)

`node scripts/verify-pg-005.mjs` → exit 0 (dua kali berturut-turut). Ringkasan:
`11 pemeriksaan lulus (semua tulisan di-rollback).`

- `[PASS] AC-01` — `PURCHASE_ORDER/2093/03/0001`; PR `.../0001` berstatus `DITERBITKAN`.
- `[PASS] AC-02` — tarif uji A 7.25% → PO Maret; tarif uji B 12.50% → PO Agustus.
- `[PASS] AC-03` — permintaan ditolak/dibatalkan tidak bisa menjadi PO.
- `[PASS] AC-04` — Pilih pemasok sebelum menerbitkan PO.
- `[PASS] AC-05` — PO tanpa baris dan qty nol ditolak.
- `[PASS] AC-06 dan AC-07` — mutasi/jurnal/utang tidak berubah sebelum-sesudah penerbitan.
- `[PASS] AC-09` — riwayat `BUAT` + `catatan_konfirmasi` teks tanpa baris status baru.
- `[PASS] AC-12` — Alasan pembatalan wajib diisi.
- `[PASS] AC-14` — PO dengan penerimaan pertama tidak bisa dibatalkan.
- `[PASS] AC-15` — PR yang sudah menjadi PO tidak bisa dibatalkan pemohon.
- `[PASS] AC-10 dan AC-13` — PR lama gagal diterbitkan ulang; PR baru berhasil menjadi PO.
