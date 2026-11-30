# Palet v2 — SELESAI (`D-72`, 28 Nov 2026)

Tanggal: 2026-11-27. Status: `done` — dieksekusi di branch `ui-wave` commit `69bfcf6` (deltas STOP ditutup, token ditulis, `globals.css` + komponen di-rebind, kontras dihitung ulang; §4 tipografi tetap tidak ikut).

## Keputusan

Palet Figma v2 (`FIGMA_V2_DELTAS.md` §2, kemungkinan sepaket §3 status
colors) DIADOPSI — tetapi pelaksanaannya ditunda sampai setelah Fase 5
(sidebar per siklus). Sampai saat itu seluruh pekerjaan memakai token
v0.1 yang ada di `docs/design/DESIGN_TOKENS.md`.

Tipografi v2 (§4) TIDAK ikut adopsi: deltas §6 sendiri memperingatkan
gaya teks v2 kontradiksi ukuran yang benar-benar digambar di layar.

## Kenapa belum diadopsi dari dulu

Bukan kelewat — sengaja ditunda. `D-62` mengadopsi geometri 220px tapi
eksplisit menulis palet v2 "tetap terbuka". Baris "Adopted 2026-11-23"
di §2 adalah bug dokumentasi: ditulis oleh commit yang sama dengan
pembuatan file deltas (`e2c2ac8`, PR #23), bukan keputusan tech lead.
Kartu STOP, file token, dan `D-62` semuanya bilang sebaliknya. Kode
hari ini: nol nilai v2 di seluruh `src/`.

## Saat eksekusi nanti

1. Perbaiki `FIGMA_V2_DELTAS.md`: hapus baris "Adopted" palsu, tutup
   kartu STOP dengan rujukan keputusan ini.
2. Tulis nilai v2 ke `DESIGN_TOKENS.md` + catat nomor D-baru.
3. Rebind `globals.css` + komponen (semua layar berubah warna) +
   verifikasi kontras ulang.
