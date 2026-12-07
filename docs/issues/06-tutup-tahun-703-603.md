# 06: Tutup tahun menutup 703 dan 603

**Pemilik:** core ledger + `C-010` · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** daftar akun nominal yang ditutup ditulis tetap, sehingga kerugian produksi abnormal (703, D-71) dan selisih pembulatan (603, D-77) tidak pernah ditutup ke laba ditahan.

**Apa yang dibangun:** Laba ditahan berisi penutupan seluruh akun nominal, termasuk dua akun yang lahir dari keputusan terbaru.

**Blocked by:** 04 (tutup buku harus bisa berjalan dulu)

**Status:** done

- [x] Daftar akun nominal yang ditutup dibaca dari konfigurasi peran, bukan daftar hardcode di fungsi.
- [x] Akun 603 tersedia dari migrasi, sehingga lingkungan tanpa seed demo dapat menjurnal selisih pembulatan.
- [x] Jurnal penutup memuat laba/rugi dari 703 dan 603, dan laba ditahan sama dengan penjumlahan manual seluruh akun nominal.
- [x] Setelah tutup tahun, saldo 703 dan 603 nol dan tidak ada akun nominal bersaldo tersisa.
- [x] Bukti di PR: satu tahun buku uji dengan transaksi di 601, 602, 603, 701, dan 703.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-06-tutup-tahun-703-603` · Migrasi: `0054_tutup_tahun_akun_nominal.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Daftar akun nominal dibaca dari konfigurasi peran | Lulus | Tabel `akun_penutup` berisi 7 peran; fungsi memakai `a.peran in (select peran from akun_penutup)`, bukan daftar hardcode. |
| Akun 603 tersedia dari migrasi | Lulus | `0054` membuat akun 603 `selisih_pembulatan` bila belum ada. |
| Jurnal penutup memuat 703 dan 603 | Lulus | Tahun uji 2030 dengan saldo 601, 602, 603, 701, 703; detail jurnal penutup memuat `selisih_pembulatan` dan `kerugian_produksi_abnormal`. |
| Laba ditahan = penjumlahan manual akun nominal | Lulus | Saldo nominal 210; jurnal penutup mendebit `laba_ditahan` 210 dan mengkredit tiap akun nominal. |
| Setelah tutup tahun tidak ada akun nominal bersaldo | Lulus | Seluruh 7 peran nominal bersaldo 0; Desember 2030 terkunci; tahun buku `ditutup`. |
| 603 dan 703 terklasifikasi di laporan | Lulus | `kelompokAkun` mengembalikan `beban` untuk `selisih_pembulatan` dan `kerugian_produksi_abnormal`; unit test `rules.test.ts`. |

Perintah:

```text
pnpm check:migrations              -> ok, 54 berkas
pnpm db:reset && pnpm db:seed     -> selesai
node scripts/verify-issue-06.mjs  -> 4 PASS
pnpm verify                       -> VERIFY_OK
```

Sisa risiko: bila sebuah peran nominal baru ditambahkan ke COA tetapi lupa didaftarkan di `akun_penutup`, tutup tahun tidak akan menutupnya. Penjaga cakupan berbasis `akun.tipe` menunggu tiket `36`.
