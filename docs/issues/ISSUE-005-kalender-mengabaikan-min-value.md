# ISSUE-005 — Kalender mengabaikan `minValue`

**Status:** `open` · **Dicatat:** 2026-12-07 · **Pemilik keputusan:** tech lead
**Blocked by:** tidak ada (bisa mulai sekarang)

## Ringkasan

Picker tanggal menerima `minValue`, tetapi batas bawah itu tidak pernah diteruskan ke kalender. Akibatnya tanggal sebelum batas tetap bisa dipilih; yang menolak hanya pesan validasi pada input tersembunyi, sehingga user melihat tanggal terpilih lalu baru ditolak saat submit.

## Akar masalah

`date-picker.tsx` mendestrukturisasi `minValue` (dan linter menandainya sebagai variabel tak terpakai), lalu hanya meneruskan `maxValue` ke `<Calendar>`. Komponen `Calendar` sebenarnya sudah mendukung `minValue`, termasuk `isDateDisabled()` di `date-utils.ts` — jadi batas atas berlaku, batas bawah tidak.

## Bukti

- `pnpm lint` menandai `date-picker.tsx` — `'minValue' is defined but never used`.
- Satu-satunya pemakai yang mengirim batas bawah adalah filter laporan produksi (`/produksi/laporan`), yang memakai `minValue={awalTampil}`.

## Yang dibangun

Kalender menonaktifkan tanggal di luar `minValue` persis seperti `maxValue`, sehingga tanggal terlarang tidak bisa dipilih dari UI maupun dikirim lewat input tersembunyi.

## Acceptance criteria

- [ ] Tanggal sebelum `minValue` tampil disabled dan tidak bisa dipilih di kalender.
- [ ] Nilai di luar batas tetap ditolak saat submit (pertahanan server tidak berubah).
- [ ] Ada test unit untuk keputusan batas tanggal (tanggal di bawah, sama dengan, dan di atas `minValue`).
- [ ] Form yang tidak mengirim `minValue` berperilaku persis seperti sekarang.
- [ ] Bukti di `05-evidence.md`: screenshot 1280px picker dengan batas bawah dan hasil `pnpm verify`.
