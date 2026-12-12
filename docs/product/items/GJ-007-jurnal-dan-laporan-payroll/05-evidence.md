# GJ-007 — Bukti Verifikasi

Lane `gj-007-payroll-journals` (commit `feat(gj-007): payroll journals and reports`). Agent tidak menjalankan DB/gate karena resource dibagi antar lane; **orchestrator** yang menjalankan semua perintah di bawah secara serial setelah Wave 1 tergabung.

## Prasyarat yang harus dijalankan orchestrator

```bash
git checkout gj-007-payroll-journals
pnpm install --frozen-lockfile
pnpm check:migrations          # 0044 (P0), 0045 D-77, 0046 sumber+wrapper harus berurutan tanpa gap
pnpm db:reset && pnpm db:seed  # menerapkan 0045 (nama/peran 603) dan 0046 (sumber jurnal)
pnpm verify                    # lint + typecheck + arch:check + test + build
git diff --check
```

Seed uji memakai karyawan `NIK-UJI-001` (Produksi) dan `NIK-UJI-002` (Non-Produksi), periode uji `DISETUJUI` dengan sebagian transfer gagal, lalu transfer ulang hingga lunas. Akun: `direksi@lionmesh.test`, `accounting@lionmesh.test`, `finance@lionmesh.test`, `hr@lionmesh.test`, `manajemen@lionmesh.test`, `supervisor-lapangan@lionmesh.test` (sandi dari `.env.local`).

## Implementasi yang dibuktikan

- Jurnal akrual: `approvePayroll` → `ajukanAkrual()` → RPC `gj007_akrual_payroll` (0046): `setujui_payroll` dan `post_journal` dalam **satu transaksi database**. Baris jurnal dihitung server dari `draft_payroll`/`baris_gaji`/`komponen_gaji`/`karyawan` oleh admin client; Direksi tidak membaca data per karyawan.
- Jurnal pembayaran: `sendBatch`/`retryTransfer` → `jurnalPembayaranSetelahTransfer()` → `postJournal()` (satu per `percobaan_transfer_gaji` berstatus `DIBAYAR`). Idempoten menurut `sumber_id`; gagal transfer tidak dijurnal.
- `DIPOSTING`: `tandaiDiposting()` memindahkan dokumen `DIBAYAR → DIPOSTING` hanya bila jurnal akrual dan semua jurnal pembayaran ada; tombol pemulihan tersedia di `/penggajian/jurnal`.
- Koreksi: `balikJurnalPayroll()` → `reverseJournal()`; jurnal asli tidak diubah.
- Semua angka uang melewati `core/ledger/money.ts` (rupiah bulat). Peran akun: `beban_gaji_admin` (701), `selisih_pembulatan` (603, D-77), `utang_gaji` (210), `kas_bank` (102), `tenaga_kerja_langsung` (601). BPJS/PPh 21 **tidak** memiliki baris jurnal (D-60b); tampil di laporan sebagai kewajiban.

## AC → cara verifikasi

| AC | Cara verifikasi (orchestrator) | Ekspektasi |
|---|---|---|
| AC-01 | Klik setujui sebagai Direksi; query `select id, sumber_tipe, sumber_pemicu from jurnal where sumber_id='<periode>' and sumber_tipe='PAYROLL_GAJI';` lalu `select status from dokumen where id=<dokumen_periode>;` | Tepat satu jurnal akrual; status `DISETUJUI`; wrapper 0046 menggabungkan transaksi. Uji negatif: ubah `p_baris` menjadi tidak balance lewat RPC langsung → status tetap `DIPERIKSA` (rollback). |
| AC-02 | Buka `/penggajian/jurnal?periode=<id>`; periksa `detail_jurnal` join `akun` | Hanya peran di atas; tidak ada nomor akun di kode modul. |
| AC-03 | Panggil `postJournal()` dengan debit ≠ kredit (atau uji AC-01 negatif) | Ditolak; tidak ada baris `jurnal`/`detail_jurnal` tersimpan. |
| AC-04 | Tutup bulan periode akhir (`/laporan/periode`), lalu coba setujui | Pesan mengandung "periode akuntansi"; tidak ada jurnal maupun status `DISETUJUI`. |
| AC-05 | Query `akun.peran` untuk baris debit akrual | Karyawan Produksi → `tenaga_kerja_langsung`; Non-Produksi → `beban_gaji_admin`; debit = kredit. |
| AC-06 | Klik setujui ulang / panggil wrapper dua kali | Ditolak dengan pesan "Jurnal akrual payroll untuk periode ini sudah ada"; jumlah jurnal tetap satu. |
| AC-07 | Buka `/penggajian/laporan?tab=payroll&periode=<id>`; bandingkan kartu "Gaji bersih (buku besar)" dengan `select sum(kredit) from detail_jurnal ... where peran='utang_gaji'` | Angka sama; footer menyatakan "Laporan cocok dengan buku besar". |
| AC-08 | Buka `/penggajian/laporan?tab=tkl&periode=<id>`; bandingkan dengan saldo `601`/`701` di buku besar | Total sama dengan `debit − kredit` per peran. |
| AC-09 | Ajukan koreksi dari `/penggajian/jurnal`; bandingkan `detail_jurnal` jurnal asal sebelum/sesudah | Jurnal asal identik; jurnal baru ber-`sumber_tipe='PEMBALIKAN'` dengan `jurnal_asal_id` terisi. |
| AC-10 | Login sebagai Finance dan Supervisor Lapangan; buka kedua URL laporan | Keduanya ditolak (`forbidden()` / pesan "Laporan tidak tersedia"). |
| AC-11 | Bayar sebagian karyawan; query jurnal dengan `sumber_tipe='PEMBAYARAN_GAJI'` | Debit `utang_gaji`, kredit `kas_bank` senilai `transfer_gaji.nominal`; `sumber_nomor` = referensi transfer. |
| AC-12 | Biarkan `NIK-UJI-002` berstatus `GAGAL_TRANSFER`; jalankan jurnal pembayaran | Tidak ada jurnal untuk karyawan itu; saldo utang gaji tidak berkurang. |
| AC-13 | Ulangi `retryTransfer`/"Perbarui jurnal" untuk transfer yang sama | Ditolak/diabaikan dengan aman; tidak ada jurnal kedua (`sumber_id` unik secara logis). |
| AC-14 | Setujui payroll Desember, bayar pada Januari; periksa `jurnal.tanggal` | Akrual tanggal akhir Desember; pembayaran tanggal transfer Januari (Asia/Jakarta). |
| AC-15 | Sisipkan komponen dengan `nilai_mentah` pecahan saat hitung; setujui | Baris dengan peran `selisih_pembulatan` muncul bila selisih bukan nol; total debit = kredit. |
| AC-16 | Buka laporan payroll sebelum ada setoran BPJS/PPh 21 | Kartu "Utang BPJS (tampilan)" dan "Utang PPh 21 (tampilan)" menampilkan saldo; tidak ada jurnal setoran. |

## Query pembanding ringkas

```sql
select j.sumber_tipe, a.peran, sum(d.debit) debit, sum(d.kredit) kredit
from jurnal j join detail_jurnal d on d.jurnal_id = j.id
join akun a on a.id = d.akun_id
where j.sumber_tipe in ('PAYROLL_GAJI','PEMBAYARAN_GAJI','PEMBALIKAN')
group by 1, 2 order by 1, 2;

select j.id, sum(d.debit) = sum(d.kredit) as seimbang
from jurnal j join detail_jurnal d on d.jurnal_id = j.id
group by j.id having sum(d.debit) <> sum(d.kredit);   -- harus kosong
```

## Risiko / utang teknis yang tercatat

- Payment journal diposting dari action GJ-006 setelah RPC transfer; PostgREST tidak menyatukan RPC transfer dan `post_journal` dalam satu transaksi. Jika posting gagal, status pembayaran tetap `DIBAYAR` dan tombol "Perbarui jurnal" di `/penggajian/jurnal` memulihkannya (idempoten). Pembungkus atomik untuk pembayaran belum dibuat (follow-up, bukan cakupan item ini).
- Rincian per komponen/departemen berasal dari draft yang disetujui karena `detail_jurnal` tidak menyimpan dimensi tersebut; semua angka posting dan total laporan tetap berasal dari buku besar dan direkonsiliasi (INV-07).
- Migration `0044` bukan milik lane ini; orchestrator harus memastikan P0 menggabungkan 0044 sebelum 0045/0046 diterapkan.

## Revisi 2026-12-10 — Direksi menyetujui dari layar

`ajukanAkrual` memanggil `gj007_akrual_payroll` dengan client admin, padahal fungsi itu memeriksa Direksi lewat `auth.uid()` (`0046`, `gj_assert_peran('Direksi')`). Setiap klik **Setujui payroll** ditolak "Anda tidak punya izin untuk tindakan ini." Panggilan RPC kini memakai sesi pengguna; pembacaan data akrual tetap lewat admin karena Direksi tidak membaca rincian komponen.

Uji (branch `gj-007-setujui-payroll-direksi`, Supabase lokal, Chromium 1280): Direksi → Periode 2026-12 (Diperiksa Accounting) → **Setujui payroll** → **Ya, setujui** → status Disetujui Direksi ([screenshot](screenshots/setujui-direksi.png)).

| Akun | Debit | Kredit |
|---|---|---|
| 601 Tenaga kerja langsung | 167.693.836 | |
| 701 Beban gaji administrasi | 110.221.040 | |
| 604 Beban BPJS pemberi kerja | 28.650.320 | |
| 210 Utang gaji | | 260.712.885 |
| 213 Utang BPJS pemberi kerja | | 28.650.320 |
| 211 Utang BPJS | | 10.177.932 |
| 212 Utang PPh 21 | | 7.024.059 |
| **Total** | **306.565.196** | **306.565.196** |

Jurnal `PERIODE_GAJI/2026/12/0001`, pemicu `SETUJUI_PAYROLL`, dibuat oleh Direksi; riwayat `DIPERIKSA → DISETUJUI` "Disetujui dan dikunci" oleh Direksi. Utang gaji sama dengan neto payroll (dengan migrasi `0062` dari PR #126 di DB lokal).

`tsc --noEmit`, `eslint`, `depcruise`, `node --test` (263 lolos), dan `next build`: exit 0.
