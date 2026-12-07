# ISSUE-006: Pulihkan kontras input dan rapikan restyle komponen bersama (PRIORITY)

**Status:** `ready-for-agent` · **Dicatat:** 2026-12-08 · **Pemilik keputusan:** tech lead
**Blocked by:** tidak ada (bisa mulai sekarang)
**Asal:** PR #93 `fix(produksi)`, merge `53643fb`. Perbaikan Produksinya dipakai; tiket ini membereskan efek sampingnya.

## Yang dibangun

Setelah #93 masuk, setiap orang yang mengisi form di aplikasi mana pun melihat batas field yang lebih samar dan indikator fokus yang lebih lemah daripada sebelum PR itu. Tiket ini mengembalikan keterbacaan dan kontras batas/fokus ke standar yang sudah tertulis, **tanpa** membatalkan perbaikan yang memang diinginkan #93: kalender yang bisa dipakai di dalam modal, input jam desimal, dan data SPK yang termuat.

## Kenapa ini mendesak

Dua token yang dijaga sengaja oleh keputusan desain dilewati:

- `border-subtle` (`line #DCE3EB`, 1.29:1) didokumentasikan sebagai *"decorative card/section dividers; not a UI boundary"* dan **gagal WCAG 1.4.11**; `border-input` (3.23:1) dipertahankan justru untuk batas input (`DESIGN_TOKENS.md:102,108-110`, `D-75`).
- Fokus di permukaan terang memakai `border-focus` (`ink-900`, 15.81:1); `brand-500` hanya untuk *"focus on dark"* (`DESIGN_TOKENS.md:105-106`). Fokus oranye di atas putih ±2.6:1, di bawah ambang 3:1.

Dampaknya bukan satu layar: 52 berkas memakai `Input`, 85 memakai `Table`, di keempat siklus plus dashboard dan laporan.

## Temuan

| # | Temuan | Bukti |
|---|---|---|
| `F01` | Batas input diganti ke token dekoratif; seluruh form kehilangan batas yang lolos 1.4.11 | `components/ui/input/input.tsx`, `DESIGN_TOKENS.md:102,108-110` |
| `F02` | Indikator fokus memakai `brand-500` di permukaan terang; di bawah 3:1 | `input.tsx` focus recipe, `DESIGN_TOKENS.md:105-106` |
| `F03` | Nilai desain mentah di komponen bersama dan layar Produksi: `2px`, `14px`, `-1px`, `55%`, `duration-150`, `text-[length:14px]`, `pl-[12px]`, `stroke-[2.25px]`, `size-3.5`, `p-0.5`, `mr-2`, `mt-5` | `input.tsx`, `kartu-jam-kerja/screen.tsx`, `bom-produk/screen.tsx` |
| `F04` | `shadow-card` dipakai sebagai konsumen **baru**, padahal `globals.css:100` menyebutnya alias legacy yang akan dihapus di wave-3 | `components/ui/table/table.tsx` |
| `F05` | Kolom pencarian BOM bergantung pada satu baris di `input.tsx` yang menyembunyikan tombol clear bawaan; kalau restyle dibalik mentah-mentah, muncul dua tombol clear | `bom-produk/screen.tsx` + `input.tsx` |
| `F06` | Pill `SegmentedTabs` membangun ulang `ResizeObserver` setiap render karena dependensi efek memakai array baru, dan memilih target dengan `key` tanpa menghormati `disabled` | `components/ui/segmented-tabs.tsx` |
| `F07` | `z-[60]` dipasang di Positioner **dan** Popup tanpa alasan tertulis | `datepicker/date-picker.tsx`, `date-range-picker.tsx` |
| `F08` | Proses: tanpa ID item, judul menyebut Produksi tetapi mengubah UI empat siklus, body PR kosong, tanpa `05-evidence.md` dan screenshot 1280 | PR #93 |

## Acceptance criteria

- [ ] Batas input kembali ≥3:1 di semua pemakai: `border-input`, atau token baru yang dicatat lebih dulu di `DESIGN_TOKENS.md`. Tidak ada input yang memakai `border-subtle` sebagai batas.
- [ ] Indikator fokus di permukaan terang ≥3:1 dan memakai `border-focus`/`--focus-ring-width`; `brand-500` tetap hanya untuk permukaan gelap.
- [ ] Tidak ada nilai mentah (px, %, durasi) di `input.tsx`, `segmented-tabs.tsx`, dan layar Produksi yang disentuh #93; semua lewat token.
- [ ] Tidak ada konsumen baru `shadow-card`; tabel memakai token bayangan yang masih didukung.
- [ ] Kolom pencarian BOM tetap punya tepat satu tombol clear setelah input dirapikan.
- [ ] `SegmentedTabs` hanya membangun ulang observer saat daftar tab berubah, dan pill tidak pernah duduk di tab `disabled`.
- [ ] Z-index popover datepicker ditulis di satu tempat, dengan komentar alasan (modal memakai `z-50`).
- [ ] Bila penurunan kontras tetap dipertahankan sebagai tradeoff sadar, keputusannya dicatat di `docs/product/decisions.md` mengikuti pola `D-76`, bukan dibiarkan implisit.
- [ ] Bukti: screenshot 1280 sebelum/sesudah untuk satu form di tiap siklus (Pendapatan, Pengeluaran, Produksi, Penggajian, Pengaturan) dan `pnpm verify` hijau.
