# FND-003: keamanan Auth dan deployment

## Kondisi saat ini

Verdict AC-12 (2026-11-29): **teks dokumen yang diperbaiki, bukan kode**. `D-42` melarang pengungkapan faktor yang gagal, bukan mensyaratkan `error_code` GoTrue identik secara literal. Hook `public.active_profile_access_token_hook` (`supabase/migrations/0006_auth_active_token_hook.sql`) sudah membuat akun tidak ada, sandi salah, dan akun nonaktif tak terbedakan tanpa kata sandi benar (HTTP 400, pesan generik, `error_code` sama); akun nonaktif dengan sandi benar ditolak hook tanpa sesi, status/pesan tetap generik, dengan `error_code = unknown` dari GoTrue. Kode itu hanya muncul setelah sandi benar diketahui, jadi tidak membocorkan status akun. `02-acceptance-criteria.md:18` sudah diselaraskan. Menyamakan `error_code` `unknown` dengan `invalid_credentials` butuh perubahan Auth/hosting, bukan kode repo → keputusan tech lead (P2 #10), belum diterapkan.

## Pekerjaan yang dibutuhkan

`node scripts/verify-fnd-003-ac12.mjs` dijalankan 2026-11-29, exit 0 (3 PASS, 1 `[SKIP]` runtime). Minta tech lead memutuskan normalisasi `error_code` di gateway/hosting (P2 #10) dan mengaktifkan hook pada runtime deployment. Uji matriks izin aksi bisnis secara independen saat implementasinya tersedia; verifikasi batas sesi delapan jam dan konfigurasi Auth pada lingkungan deployment.

**Gate deployment — keputusan terbuka, P2 #10:** sebelum mengaktifkan pengguna, terapkan migrasi `0005` lalu `0006`. Migrasi `0006` menghapus ban sentinel dan bergantung pada Auth hook: saat rollout, tutup login dan refresh, terapkan migrasi, aktifkan `public.active_profile_access_token_hook` di konfigurasi Auth deployment, lalu uji penolakan token akun nonaktif, pencabutan sesi, refresh dan RLS sebelum membuka akses. `supabase/config.toml` tidak otomatis mengubah konfigurasi Supabase Cloud. Jika akses tidak dapat ditutup, siapkan dan verifikasi rollout bertahap sebelum menerapkan migrasi. Koreksi teks AC-12 tidak mengubah keputusan hosting ini.

## Dampak

Kode Auth `unknown` untuk akun nonaktif dengan sandi benar bukan kebocoran status tanpa kata sandi, tetapi kesamaan `error_code` penuh tetap menjadi keputusan hosting; cakupan aksi yang belum diuji tetap menjadi risiko terbuka.

## Bukti skrip AC-12

`scripts/verify-fnd-003-ac12.mjs` — secrets hanya dari environment (`NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_AUTH_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; DB via `scripts/lib/db-url.mjs`), target lokal (validasiLokal), fixture unik dengan cleanup di `finally`. **PROVED by `node scripts/verify-fnd-003-ac12.mjs` run 2026-11-29, exit 0** (`/tmp/ev-run2/verify-fnd-003-ac12.log`); 3 `[PASS]` AC-12:

- `akun tidak ada = sandi salah (aktif) = sandi salah (nonaktif)` — HTTP 400, `error_code "invalid_credentials"`, pesan "Invalid login credentials";
- `klien dengan sesi aktif tidak dapat membaca baris profil akun lain lewat REST` — REST 200 dengan 0 baris;
- `hak eksekusi hook hanya untuk supabase_auth_admin` — `anon`/`authenticated` ditolak.

`[SKIP] AC-12`: akun nonaktif dengan sandi benar tidak dapat diuji lewat HTTP pada stack ini — GoTrue menerbitkan `access_token` (HTTP 200) walaupun `public.profiles.aktif=false` dan `auth.users.banned_until=null`; pemanggilan langsung `public.active_profile_access_token_hook` (`supabase/migrations/0006_auth_active_token_hook.sql`) **menolak** event setara. Hook hanya dipanggil GoTrue bila `supabase/config.toml:285-287` diterapkan pada runtime (`GOTRUE_HOOK_CUSTOM_ACCESS_TOKEN_*`); konfigurasi runtime tidak dapat diubah dari skrip. Ini bukan PASS untuk penolakan token akun nonaktif.

Tidak dicakup skrip: normalisasi `error_code` penuh (P2 #10), aktivasi hook dan konfigurasi Auth di cloud, uji matriks izin aksi bisnis independen (AC-03/AC-04), dan penolakan token akun nonaktif lewat HTTP yang berstatus `[SKIP]` di atas. Lihat juga `docs/product/items/FND-003-autentikasi-peran-rls/05-evidence.md`, bagian "Koreksi AC-12 — 2026-11-29".
