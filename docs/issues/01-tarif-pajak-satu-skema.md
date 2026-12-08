# 01: Tarif pajak dokumen berasal dari satu skema

**Pemilik:** Pendapatan (`PD-005`, `PD-002`) · **Prasyarat:** nomor migrasi dari tech lead
**Gejala:** penerbitan faktur selalu ditolak karena tarif tidak terbaca; PPN pesanan diam-diam memakai 11%.

**Apa yang dibangun:** Penerbitan faktur berhasil, dan PPN pada pesanan maupun faktur dibaca dari sumber tarif yang sama, berversi menurut tanggal dokumen. Tidak ada lagi tarif cadangan yang dipakai tanpa terlihat.

**Blocked by:** — (bisa mulai sekarang)

**Status:** done

- [x] Penerbitan faktur pada database lokal hasil reset + seed berhasil, dan PPN header = DPP × tarif yang berlaku pada tanggal faktur.
- [x] Pesanan dan faktur membaca tarif lewat satu jalur; tidak ada tarif cadangan yang dipakai diam-diam.
- [x] Perubahan tarif membuat dokumen bertanggal lama tetap memakai tarif lama, dan dokumen baru memakai tarif baru.
- [x] Bila tarif untuk tanggal itu tidak ada, aksi ditolak dengan pesan Indonesia yang menyebut tanggal dan jenis pajak.
- [x] Baris faktur menyimpan DPP, PPN, dan total sehingga header bisa dicocokkan dengan penjumlahan baris.
- [x] Bukti di PR: langkah yang dijalankan dan keluarannya, pada dua tanggal dengan tarif berbeda.

## Bukti

Tanggal: 2026-12-08 · Branch: `issue-01-tarif-pajak`

| AC | Hasil | Bukti |
|---|---|---|
| Penerbitan faktur berhasil dan PPN header = DPP × tarif | Lulus | `node scripts/verify-issue-01-aksi.mjs` memanggil `createFakturAction` sebagai Accounting lewat probe dev-only: faktur `FP/2026/12/0016` terbit dengan tarif `0,1100`, DPP `8.888.000`, PPN `977.680`; header = penjumlahan baris. |
| Pesanan dan faktur membaca satu jalur, tanpa tarif cadangan | Lulus | `getTarifPpnUntukTanggal` di `src/core/pajak` memanggil `tarif_ppn_untuk`; dipakai pesanan, faktur, dan pengadaan. `rg "0\.11" src/ --glob "!*.test.*"` bersih, termasuk retur. |
| Dokumen lama tetap memakai tarif lama | Lulus | Tarif 12% untuk 1 Juli 2026 ditambahkan di transaksi uji; faktur Juni tetap `0,1100` dan totalnya tidak berubah. Helper mengembalikan `0,11` untuk 15 Juni dan `0,12` untuk 15 Agustus. Pratinjau formulir juga memilih tarif menurut tanggal dokumen yang dipilih, bukan tanggal hari ini. |
| Tanggal tanpa tarif ditolak dengan pesan Indonesia | Lulus | `parseTarifPpn(null)` mengembalikan `null`; aksi pesanan/faktur menolak dengan `Tarif PPN belum tersedia untuk tanggal <tanggal>.` |
| Baris menyimpan DPP, PPN, dan total | Lulus | `faktur_item` menyimpan ketiganya; header cocok dengan penjumlahan baris pada seluruh faktur seed. |
| Bukti dua tanggal dengan tarif berbeda | Lulus | `node scripts/verify-issue-01.mjs` mencetak `15 Jun 2026 = 0,11`, `15 Agu 2026 = 0,12`, dan `tanggal tanpa tarif = null` (6 PASS). |

Perintah:

```text
pnpm verify                     -> VERIFY_OK
pnpm check:migrations           -> ok, 51 berkas, nomor unik
pnpm db:reset && pnpm db:seed   -> selesai
node scripts/verify-issue-01.mjs -> 6 PASS

ISSUE_VERIFY_PROBE=1 pnpm exec next dev -p 3100
node scripts/verify-issue-01-aksi.mjs -> 3 PASS
  probe membuat pengiriman fixture dari pesanan nyata, lalu aksi menerbitkan
  faktur FP/2026/12/0016: tarif 0,1100, DPP 8.888.000, PPN 977.680
```
