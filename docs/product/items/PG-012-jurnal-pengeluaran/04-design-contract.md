# PG-012 — Design contract

- Source: `01-requirement.md`
- AC: `02-acceptance-criteria.md`
- Status: `Proposed`, implemented on `pg-012-jurnal-pengeluaran`

## Arsitektur

```text
app/(app)/pengeluaran/jurnal/page.tsx        → guard sesi + searchParams
app/(app)/pengeluaran/jurnal/[id]/page.tsx   → guard sesi + params
        ↓
modules/pengeluaran/jurnal/screen.tsx        → daftar + filter
modules/pengeluaran/jurnal/detail-screen.tsx → detail
        ↓
modules/pengeluaran/jurnal/queries.ts        → baca `jurnal` + `detail_jurnal`
        ↓
lib/supabase/admin.ts                        → client service-role server-only
```

## Batas kepercayaan

| Boundary | Input | Validasi | Output |
|---|---|---|---|
| B-01 | `sumber`, `q` dari URL | filter nilai sumber + pencarian | query terbatas |
| B-02 | `id` detail dari URL | regex UUID | not found bila bukan UUID |
| B-03 | sesi pengguna | `requireSesi` + cek izin | tolak sebelum query |

## Aturan

- Read-only. Tidak memanggil `postJournal()`, `core/dokumen`, atau mutasi stok.
- `PEMBALIKAN` hanya lolos jika `jurnal_asal_id` menunjuk jurnal dengan sumber
  Pengeluaran.
- Total debit/kredit dihitung dari baris yang sama yang ditampilkan.
- Tidak ada query lintas modul; tabel `jurnal` adalah core ledger.

## Kegagalan

| Kondisi | Perilaku |
|---|---|
| Client Supabase tidak tersedia | daftar kosong / detail not found |
| Query error | daftar kosong / detail not found |
| ID bukan UUID atau bukan jurnal Pengeluaran | `notFound()` |
| Peran tanpa izin | `NoPermissionState`, query tidak dijalankan |
