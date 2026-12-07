# 03: Alur Pendapatan atomik per aksi

**Pemilik:** Pendapatan (`PD-004`, `PD-005`, `PD-006`)
**Gejala:** stok bisa keluar tanpa jurnal HPP; kas bisa turun tanpa sisa piutang turun, karena stok, jurnal, dan status ditulis di beberapa round-trip terpisah.

**Apa yang dibangun:** Kirim barang, terbitkan faktur, dan terima pembayaran masing-masing menjadi satu transaksi database. Gagal di tengah berarti tidak ada efek separuh.

**Blocked by:** 01 (faktur harus bisa terbit untuk membuktikan alurnya)

**Status:** done

- [x] Pengiriman: mutasi stok, saldo stok, jurnal HPP, dan status dokumen berhasil atau gagal bersama.
- [x] Faktur: jurnal piutang/penjualan/PPN, sisa piutang, dan status dokumen berhasil atau gagal bersama.
- [x] Pembayaran: jurnal kas, alokasi ke faktur, dan sisa piutang berhasil atau gagal bersama.
- [x] Kegagalan yang dipaksa setelah mutasi stok tidak meninggalkan mutasi, jurnal, atau status apa pun.
- [x] Tidak ada lagi aksi yang menulis stok/jurnal/status lewat beberapa panggilan terpisah dari aplikasi.
- [x] Bukti di PR: uji jalur gagal untuk ketiga aksi, bukan hanya jalur sukses.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-03-pendapatan-atomik` · Migrasi: `0052_pendapatan_atomik.sql`

| AC | Hasil | Bukti |
|---|---|---|
| Pengiriman: mutasi stok, saldo, jurnal HPP, status bersama | Lulus | `kirim_pengiriman` memanggil `catat_mutasi_stok`, `lepas_alokasi_item`, `post_journal`, dan `pindah_status_dokumen` dalam satu transaksi. Skrip: mutasi `-1`, jurnal 2 baris seimbang, dokumen SJ `DIKIRIM`. `terima_pengiriman` juga memindahkan status dokumen dan baris dalam satu RPC. |
| Faktur: jurnal, sisa piutang, status bersama | Lulus | `terbitkan_faktur` menulis jurnal 3 baris, `sisa_piutang=total`, dan status `DITERBITKAN` dalam satu transaksi. |
| Pembayaran: jurnal kas, alokasi FIFO, sisa piutang bersama | Lulus | `verifikasi_pembayaran` mengunci faktur terbuka `FOR UPDATE`, mengalokasikan FIFO, menjurnal kas, dan memperbarui status faktur/pesanan. Alokasi 500 menurunkan sisa faktur yang sama. |
| Kegagalan setelah mutasi stok tidak meninggalkan efek | Lulus | Periode Desember dikunci sebelum jurnal: pengiriman tetap `DRAFT`, tidak ada `mutasi_stok`, `jurnal`, atau perubahan saldo. |
| Tidak ada lagi tulisan stok/jurnal/status terpisah | Lulus (tiga alur tiket + terima) | Kirim, terima, terbit faktur, dan verifikasi pembayaran kini memanggil satu RPC; logika tulis dipindahkan ke `0052`. Pembatalan (`batalkanPengiriman`, `batalkanFaktur`, `batalkanPembayaran`) belum termasuk dan dicatat sebagai risiko untuk tiket lanjutan. |
| Bukti jalur gagal untuk ketiga aksi | Lulus | 10 PASS: kirim, terima, gagal kirim, faktur, gagal faktur setelah jurnal, bayar, bayar ulang setelah desync dokumen, gagal bayar (over-alokasi), gagal bayar setelah alokasi (periode dikunci), dan pemisahan tugas. |

Perintah:

```text
pnpm check:migrations              -> ok, 52 berkas
pnpm db:reset && pnpm db:seed     -> selesai
node scripts/verify-issue-03.mjs  -> 10 PASS
pnpm verify                       -> VERIFY_OK
```

Catatan: penandaan `dokumen.diposting` sengaja belum diaktifkan di sini. Detektor `c010_daftar_setengah_posting` mencocokkan `jurnal.sumber_id` dengan `dokumen.id`, sedangkan jurnal transaksi memakai id baris transaksi. Perbaikan identitas jurnal dan penandaan posting menjadi lingkup tiket `04`.

Regresi yang ditutup: pembayaran ulang setelah pembatalan penerimaan. Pembatalan saat ini mengembalikan status baris faktur tetapi tidak status dokumen; transisi dokumen sekarang hanya bergerak maju, sehingga `SEBAGIAN_LUNAS → SEBAGIAN_LUNAS` tidak lagi dipanggil.
