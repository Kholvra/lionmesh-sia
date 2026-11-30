# 2026-11-30 — Kenapa halaman Pembayaran pemasok tampak seperti ini

Foto: [`screenshots/2026-11-30-pembayaran-pemasok.png`](screenshots/2026-11-30-pembayaran-pemasok.png)

## Gejala di foto

- Route: `http://localhost:3000/pengeluaran/pembayaran`, judul **Pembayaran pemasok**.
- Akun yang sedang login: **Penjualan** (tertulis di sidebar kiri bawah).
- Panel kiri sempit, teksnya patah per kata: `Utang terbuka · 0 invoice · Aktor: Penjualan`, `Tidak ada utang yang bisa dibayar.`, `Daftar pembayaran · 0 dokumen`, `Belum ada pembayaran.`
- Ada pesan `Peran Anda tidak memiliki akses ke pembayaran pemasok.`
- Panel detail kanan kosong: `Pilih pembayaran untuk melihat detail. Hanya Finance yang dapat mencatat pembayaran baru.`

## Penyebab 1 — peran bukan Finance

`src/lib/auth/permissions.ts`:

- `lihat_pembayaran_pemasok: ["Finance", "Accounting", "Manajemen"]` (baris 48)
- `bayar_pemasok: ["Finance"]` (baris 38)

`src/modules/pengeluaran/pembayaran/queries.ts:46-48` mengembalikan lebih awal kalau izin baca gagal. Karena itu `utang` dan `daftar` jadi array kosong — angka **0 invoice** dan **0 dokumen** di foto adalah efek penolakan akses, **bukan bukti database kosong**. Pesan errornya ditampilkan di dalam kartu "Utang terbuka" lewat `Notice` di `screen.tsx:104-108`.

Panel detail juga tidak menampilkan form karena `canCatat = cekIzin(profile.peran, "bayar_pemasok")` bernilai false; jalur empty state di `screen.tsx:365-369` yang muncul.

Cara melihat data yang sebenarnya: login sebagai `finance@lionmesh.test` (sandi lokal `lionmesh-dev-2026`). `accounting@lionmesh.test` dan `manajemen@lionmesh.test` juga bisa melihat, tetapi tidak bisa mencatat pembayaran.

## Penyebab 2 — bug layout grid

`src/modules/pengeluaran/pembayaran/screen.tsx:94-95`:

```tsx
<div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
  <div>                                  {/* ← pembungkus ini bukan grid item */}
    <section className="min-w-0 col-span-6" ...>  {/* ← col-span-6 tidak berlaku */}
```

Anak langsung grid adalah `<div>` tanpa `col-span-*`, sehingga ia menempati satu kolom implisit (lebar sekitar 1/12). Dua `<section className="col-span-6">` di dalamnya bukan grid item, jadi `col-span-6` diabaikan. Bagian detail (`screen.tsx:203`) adalah grid item langsung dan benar-benar memakai 6 kolom. Hasilnya: kartu kiri jadi sangat sempit dan teks patah per kata, seperti di foto.

Perbaikan yang perlu diusulkan: jadikan pembungkus itu grid item (`className="min-w-0 col-span-6"`) dan hapus `col-span-6` dari dua `<section>` di dalamnya, atau ganti `<div>` dengan fragment `<>` supaya kedua section menjadi grid item langsung. Perlu dicek juga apakah tinggi/urutan panel tetap sesuai `docs/design/LAYOUTS.md`.

## Status

Catatan investigasi saja. **Belum ada perubahan kode.** Perbaikan layout menyentuh modul `pengeluaran` (cycle `PG`), jadi harus lewat item backlog `PG-###` dan persetujuan tech lead — jangan diedit menyusul dari sini.

## Rujukan

- `README.md:79-95` — daftar akun uji
- `src/lib/auth/permissions.ts:38,48` — matriks izin
- `src/modules/pengeluaran/pembayaran/queries.ts:46-48` — gerbang baca
- `src/modules/pengeluaran/pembayaran/screen.tsx:94-95,104-108,203,365-369`
