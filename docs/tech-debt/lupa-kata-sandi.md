# Lupa kata sandi

## Kondisi saat ini

FND-003 menyediakan login tetapi belum menyediakan alur pemulihan kata sandi. Branch `auth` memiliki rancangan halaman `/lupa-kata-sandi`, tetapi pengiriman tautannya masih berupa simulasi; halaman itu belum masuk `main`.

## Keputusan dan penempatan backlog (2026-11-29)

- Rute `/lupa-kata-sandi` memang tercantum di `docs/design/INFORMATION_ARCHITECTURE.md:12` dan pola layarnya di `docs/design/LAYOUTS.md:114`, tetapi belum ada halaman di `src/app/` (hanya `/login`) maupun paket requirement. Sebelum 2026-11-29 tidak ada item backlognya; sekarang ada `FND-010` berstatus `idea` di `docs/product/backlog.md` (bagian Fondasi, sequence 10, `depends on` `FND-003`).
- ID pilihan: `FND-010`. Pemulihan kata sandi adalah kelanjutan langsung dari autentikasi `FND-003` (fitur C1 di `docs/product/reference/analisis-sia.md` §5.1), jadi memakai awalan `FND` yang sudah ada, bukan awalan baru. Ini **bukan** perluasan gate fondasi: gate terkunci tetap `FND-001`–`FND-009` (`D-67`). `idea` berarti outcome diketahui, paket requirement belum ditulis — bukan berarti ditunda.
- Status `idea` sengaja tidak diubah menjadi `ready`/`done`: belum ada paket `00`–`05`, keputusan desain belum dikunci, dan tidak ada kode/rute yang di-merge. Rute di IA adalah rancangan, bukan bukti implementasi.
- Keputusan yang harus dikunci sebelum paket requirement: apakah pengiriman memakai Supabase Auth recovery (bukan simulasi), perlakuan email terdaftar vs tidak terdaftar (pesan seragam agar tidak membocorkan keberadaan akun), masa berlaku dan pemakaian ulang tautan, tujuan pengalihan setelah ganti sandi, batas percobaan, serta siapa pengelola akun. Catatan lama di bawah tetap berlaku: jangan menampilkan "tautan dikirim" bila pengiriman hanya disimulasikan.
- Urutan kerja: tulis `00-discussion.md`, `01-requirement.md`, `02-acceptance-criteria.md` untuk `FND-010`; kunci keputusan di atas; baru implementasi halaman `/lupa-kata-sandi` dan pengujian alur berhasil, kedaluwarsa, kesalahan, serta pencegahan pengungkapan akun. Item ini tidak mengubah status item lain.

## Pekerjaan yang dibutuhkan

Buat item backlog dan paket requirement sebelum implementasi. Tentukan pengelolaan akun, perilaku untuk email terdaftar maupun tidak terdaftar, masa berlaku dan penggunaan ulang tautan, tujuan pengalihan, serta batas percobaan. Implementasikan pengiriman tautan dan penggantian kata sandi melalui Supabase Auth, lalu uji alur berhasil, tautan kedaluwarsa, kesalahan, dan pencegahan pengungkapan keberadaan akun.

## Dampak

Pengguna yang lupa kata sandi belum bisa memulihkan akses secara mandiri dan perlu menghubungi pengelola akun. Jangan tampilkan pesan bahwa tautan telah dikirim jika pengirimannya hanya disimulasikan.
