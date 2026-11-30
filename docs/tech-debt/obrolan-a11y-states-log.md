# obrolan a11y/states — re-verification and fix log (2026-11-30)

Source: `docs/INTERNAL-obrolan/2026-11-30-audit-manual-tambahan.md` (read-only).
Branch `chore/obrolan-a11y-states`, base `fb4ccf7`. Every cited `file:line` was
re-read before action. No commits, no gates run; changes are left uncommitted.

## Fixed

### §1 Pendapatan (8 findings fixed, 3 dropped)
- `permissions.ts`: added read actions `lihat_master_pelanggan`,
  `lihat_pesanan_penjualan`, `lihat_ketersediaan_barang`, `lihat_pengiriman`;
  the four list gates now use `cekIzin` instead of `Boolean(profile.peran)`.
  Role sets are narrower than "any role", so gates only got stricter.
- `jurnal/detail-screen.tsx`: full journal ID is now a link to its detail route.
- `retur/list-screen.tsx`: active filter tab gets `aria-current="page"`.
- `pelanggan` pagination: page prop plumbed through page → screen → query;
  query uses `(halaman - 1) * 100` offset; table header uses `data.total` and
  renders `TablePagination` (search resets the page). Query errors already had
  a dedicated `TableErrorState`, so no extra change was needed there.
- `faktur/queries.ts`: search pushed into SQL via `.or(...ilike...)` before
  `.limit(100)`; redundant client-side filter removed.
- `retur/schema.ts`: `qcReturSchema.superRefine` requires a catatan when any
  `qtyLulus` is 0, matching the field label.
- Inline buttons in `pelanggan-table.tsx` and `ketersediaan-screen.tsx` now use
  `h-[var(--control-height)]`.

### §2 Pengeluaran (11 findings fixed, 1 dropped)
- Both supplier report screens: period inputs wrapped in `fieldset`/`legend`
  with `sr-only` labels for "Dari" and "Sampai".
- Invoice creation and correction tables: pagination disabled (all editable
  rows stay mounted), so edited values can no longer be lost on page change.
- `qc-form.tsx`: quantity input bound to `value={qty[index]}`; a danger
  `Notice` summarizes every computed field error above the table.
- `retur-form.tsx`: quantity state is controlled and off-page hidden inputs
  carry the same state instead of hard-coded `""`.
- `pembayaran`/`rekonsiliasi`: data types gained a `denied` flag; denial now
  renders `AksesDitolak` rather than a notice followed by an empty state.
- `rekonsiliasi/queries.ts`: read gate now `cekIzin(peran, "rekonsiliasi_bank")`
  (same effective role as before); the misleading `jendelaHari: 0` value was
  removed from data and copy.
- `sisa-utang-screen.tsx`: tfoot-only table replaced with a labelled `<dl>`.
- `ui/kelas.ts`: error border uses `--status-danger-text` instead of the same
  background token.
- Removed duplicated outer card surfaces around table cards in permintaan and
  QC screens.
- `pemilihan`: comparison receives only active suppliers; `PenetapanForm`
  receives `perbandingan` and uses `perluAlasan()` to require a reason for a
  non-cheapest selection.

### §3 Produksi (10 findings fixed/partially fixed)
- Report loader is called with the session-derived `effectiveActiveTab`; the
  page passes `profile.peran` to the client screen.
- Server-side read gates added to BOM, perintah-produksi and hasil-produksi
  list pages using `lihat_bom` / `lihat_perintah_produksi`.
- Hasil list derives labels from `statusInti`; completed rows say
  "Lihat riwayat" and link to the riwayat route.
- Leftover material is returned via `kembalikanBahanKeGudang` before
  confirmation, instead of leaving that action uncalled.
- QC decision inputs are validated locally (non-empty, non-negative, total
  equals recorded qty) with per-field errors.
- Period selects got explicit `id`/`htmlFor` pairs.
- BOM status note is an `aria-live="polite"` `<p>` without duplicate id.
- HPP detail `PageHeader` moved above the overhead form.
- KJK modal validates SPK, employee, date, hours and tariff and maps errors
  to `FormField error`.
- Error/loading/empty branches of hasil detail and riwayat keep a `PageHeader`.

## Dropped as stale / wrong on re-read (with reason)
- §1: `pelanggan/screen.tsx:71,79,100` — sections already use static
  `aria-label`; no unmatched `aria-labelledby`.
- §1: faktur vs jurnal CSS shells — `jurnal.module.css` no longer exists; the
  jurnal screens use `PageHeader` and token classes.
- §1: `jurnal/detail-screen.tsx:134` and `alokasi-stok-panel.tsx:92` — no
  `core/ledger`/`postJournal`/`PD-003` copy at those lines; those strings only
  occur in server comments/imports, never in UI copy.
- §1: `jurnal/screen.tsx:96-102` and `laporan-nav.tsx` already set
  `aria-current="page"`; only the retur tabs needed the fix.
- §1: `pelanggan-form.tsx:60-67` — `ActionStateNotice` already routes through
  `Notice`/`Alert`, which sets `role="status"`/`role="alert"`.
- §2: `pemasok/screen.tsx:52` — the card wrapper contains `PemasokDetail`, not
  a `TableCard.Root`, so there is no nested card surface there.
- §3: `hasil-produksi/screen.tsx:155-166` error/loading branches already had
  `PageHeader`; only detail and riwayat branches needed it.
- Relevant server semantics were already correct in two places: retur QC
  already rejects a zero-total decision without a reason (`retur/actions.ts`),
  and the QC permission gate in `rekonsiliasi/queries.ts` matched the action
  gate in roles (renamed to `cekIzin` for consistency only).

## Fixed (continued)

### §4 Penggajian (13 findings addressed)
- Batal lembur route requires a session and the form checks both requester and
  `MENUNGGU_VALIDASI_SUPERVISOR` status before rendering.
- Riwayat maps `DIBAYAR`/`DIPOSTING` explicitly and uses "Perubahan status" as
  fallback.
- Retry screen requires `GAGAL_TRANSFER` draft and row status.
- Closed-period warning mentions lembur and hides the "Ajukan lembur" CTA.
- Payroll hit button requires a validated period.
- `ui.cardHeader` uses `items-end`.
- Karyawan badge counts filtered rows.
- Koreksi uses visible karyawan list (including non-active) and explains that
  the authorization must match the selected date's period; the action already
  resolves the period from the date.
- Impor offers only `TERBUKA` periods.
- Gaji pokok rejects dates on or before the latest effective date.
- Rekap names the action columns and moves the validation badge to the section
  header.
- `PilihPeriode` carries `tab` as a hidden field; the jurnal report passes it.

### §5 Shell/core/route state (9 findings addressed)
- Skip link target has `tabIndex={-1}` + focus styling; `FullFrame` no longer
  renders a second `<main>`; Suspense fallback renders `LoadingState`.
- `requireSesi()` and the layout reject a null peran.
- Nav items without an `aksi` now carry the matching read/action permission.
- Master product page separates kategori and satuan errors; messages are shown
  beside their controls.
- Route `error.tsx`/`loading.tsx` use `ErrorState`/`LoadingState` from the kit.
- Auth messages live in `src/lib/auth/messages.ts` and are reused by server,
  with-admin-action and master actions.
- `RiwayatMaster` uses `useId()`; master table keeps one naming mechanism
  (`caption`) and uses `aria-current="page"`.

### §6 Laporan/notifikasi (13 findings addressed)
- Unread count uses a separate exact-count query; notification titles link to
  validated internal `tautan`; each "Tandai dibaca" button tracks its own id.
- Antrean pagination moved inside `TableCard.Root`; antrean rows get per-type
  links; dashboard cards derive availability from the route map and no longer
  say "Belum dibangun" for built cycles.
- Arus kas aggregates every `kas_bank` account via a new `akunIds` ledger
  filter.
- Laba-rugi and neraca bodies are wrapped in `flex flex-col gap-6`.
- Periode success banner checks the stored `dikunciAt` status; both periode
  error branches gained `RefreshButton`, and the blocked-close instructions
  are linked by `aria-describedby`.
- Pengaturan renders `profile.aktif`; all four master loading routes use the
  "Memuat master …" copy pattern.

### Additional stale observations
- §4: `koreksi-actions.ts:44-45` already resolves the period from the entered
  date before matching the authorization, so stale authorization choices are
  rejected server-side; the UI now states this explicitly.
- §5: `with-admin-action.ts` already exported the two constants; the fix
  centralized their text rather than adding a third copy.
- §6: `RefreshButton` already existed in the dashboard module, so the periode
  pages reuse it instead of introducing a new control.
