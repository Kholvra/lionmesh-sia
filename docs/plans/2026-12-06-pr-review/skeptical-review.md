## Review Summary

Independent pre-merge review of PRs #82, #87, #88, #89 in `Kholvra/lionmesh-sia`.
Report-only mode: no source, test, plan, or PR was modified. No auto-fixes applied.

Verification performed: full checks on each branch in isolated worktrees (`lint`, `typecheck`, `arch:check`, `test`, `check:migrations`, `build`), REST probes against the local Supabase stack with a real user JWT vs the service role, and browser runs at 1280 px on the affected screens.

### Scope Check

| PR | Intent (one line) | Delivered | Scope |
|---|---|---|---|
| #82 | Make `supabase db push` parse `config.toml` | Removes `auth.email.enabled` | CLEAN, but premise unproven |
| #87 | Fix PO detail actions and item labels | Actions moved, status-gated; product names; history labels; table scroll; 5/7 split | DRIFT (layout change) |
| #88 | Fix supplier options on selection | Session client for `pemasok_aman`/`produk_master`; empty state; add-supplier CTA; revalidation | CLEAN |
| #89 | Fix empty master data on request form | Session client for master lists; incomplete-master notice; submit disabled | CLEAN |

### Auto-Fixed (0 issues)

None — this is a review of open PRs, not an editable working tree.

### Needs Attention (9 issues)

**#82**

- **[HIGH] `supabase/config.toml:220-223` — the diagnosed failure is not reproducible on the pinned CLI.**
  `pnpm exec supabase db push --linked --dry-run` exits 0 on current `main` **with** `enabled = true`, and on the PR branch without it. `db push` does not validate config keys at all: a deliberately bogus `[auth.email] bogus_key` also passes. `supabase status` warns for unknown keys and warns about `auth.sms.enable_signup`, but not about `auth.email.enabled`. The error most likely came from an older global CLI than the repository's `supabase@3.2.0`. Fix: close, or add the exact failing command/version and a login check with the new config.
- **[LOW] `supabase/config.toml:221` — orphaned comment.**
  "Allow existing users to authenticate with email and password." now describes no key.
- **[LOW] Branch is 4 commits behind `origin/main`.**
  Rebase before merge per the repository workflow; no conflict is expected because only one config file changed.

**#87**

- **[HIGH] `src/modules/pengeluaran/purchase-order/screen.tsx:82-83` — UI offers a confirmation the server always rejects.**
  `bisaKonfirmasi` includes `DITERIMA_SEBAGIAN`; `catat_konfirmasi_po` requires exactly `DITERBITKAN` (`supabase/migrations/0025_pg005_purchase_order.sql:265-267`). Reproduced in the browser on `PURCHASE_ORDER/2026/11/0005`: the form appears, submission returns "Konfirmasi hanya bisa dicatat pada PO yang sudah diterbitkan". Fix: drop `DITERIMA_SEBAGIAN` from the UI condition, or change the RPC separately with a written rule.
- **[MEDIUM] `src/modules/pengeluaran/purchase-order/screen.tsx:94,117` — 5/12 split regresses the PO list at the 1280 minimum.**
  Measured at 1280: left card 400 px, list table `clientWidth=400` / `scrollWidth=1041`; only "Nomor" and part of "Tanggal" are visible. On `main` (6/12) the card is 486 px — still clipped, but better. The detail table still overflows (`526/674`), so "Jumlah" remains off-screen. The layout change does not solve the stated readability problem and worsens the list. Fix: keep 6/12 or choose columns that fit 1280; add the required 1280 screenshot.
- **[LOW] `src/modules/pengeluaran/purchase-order/format.ts:20-21` — status label collision.**
  `[...STATUS_PO, ...STATUS_PERMINTAAN]` makes `DITERBITKAN` resolve to the permintaan wording "PO terbit" inside PO history, while the PO badge says "Diterbitkan". Use separate maps or prefer `STATUS_PO` on the PO screen.
- **[LOW] `src/modules/pengeluaran/purchase-order/components/po-actions.tsx:6-7` — duplicate import.**
  `Button` and `buttonVariants` are imported twice from the same module; merge.
- **[LOW] `src/modules/pengeluaran/purchase-order/components/detail-barang-table.tsx:94` — hardcoded `min-w-[34rem]`.**
  Design values should come from tokens or an explicit design decision.

**#88**

- **[MEDIUM] `src/modules/pengeluaran/pemilihan/screen.tsx:202` — copy promises behavior the flow does not deliver.**
  "Pemasok aktif langsung tersedia tanpa memuat ulang halaman" is shown with a CTA that navigates to `/pengeluaran/pemasok`; after creation, `simpanPemasokAction` redirects to the Pemasok page. Either return to the selection screen or change the copy.
- **[MEDIUM] `src/modules/pengeluaran/pemilihan/queries.ts:52-58` — "query failed" is rendered as "no suppliers".**
  If `listPemasok` fails, `pemasok` is `[]` and the screen shows "Belum ada pemasok untuk dibandingkan", while `data.error` is only visible in the left table. Pass `data.error` into the empty state or render an explicit error state.

**#89**

- **[MEDIUM] `src/modules/pengeluaran/permintaan/components/permintaan-form.tsx:46-49,69-92` — "query failed" is rendered as "master data incomplete".**
  If `listProduk`/`listSatuan`/`listGudang` fails, the form disables submit and blames missing master data. `getPermintaanPageData` already computes the error; surface it in/near the form before the master-data notice.

**Cross-cutting**

- **[HIGH] No automated regression check for the session-vs-service-role boundary.**
  The existing `pnpm test` suite cannot observe it; the PR bodies state the changes were not tested against a database. The root cause is real (verified: session JWT → 17 `produk_master` rows, service role → 0), so the fix is sound, but nothing prevents recurrence. Add a small scripted REST/SQL assertion; the existing `migrations` CI job already provides a clean database.
- **[MEDIUM] Item evidence not updated.**
  `PG-002`, `PG-004`, and `PG-005` are marked `done` in `docs/product/backlog.md`, yet these PRs change their behavior without updating `05-evidence.md` or the tech-debt notes. Record the fix and its evidence in the owning item package (or an explicit follow-up note) in the same PR.
- **[LOW] Duplicated session-client workaround.**
  The same `createClient()` + comment block appears in three queries. Acceptable for these fixes; create one core follow-up that returns a caller-scoped client and covers the remaining screens named in #89's notes.

### Open Questions / Assumptions

- Was the #82 error produced with a globally installed Supabase CLI older than the pinned `3.2.0`? The PR body does not name the CLI version. Without that, the fix cannot be evaluated against the repository toolchain.
- Is supplier confirmation after partial receipt a real business requirement? If yes, the RPC rule (not just the UI) must change; if no, the UI must be restricted.
- For `PG-002/004/005` which are already `done`: is a post-done bugfix allowed without a new backlog item, and where is its evidence recorded? The repository rule says every behavior has an item and every AC has evidence.

### Verdict

| Category | Verdict | Notes |
|---|---|---|
| Scope | ⚠️ | #88/#89 clean; #87 includes a layout change that worsens the list; #82 is an unproven config change. |
| Correctness | ❌ | #87 exposes an always-failing confirmation action; #88/#89 conflate query errors with empty master data. |
| Security | ✅ | Session clients respect RLS; no service key exposure; no authorization bypass. The `is_active_staff()` behavior is correct and was verified. |
| Quality | ⚠️ | Duplicate import, raw width value, orphaned comment, label collision, misleading copy. |
| Testing | ❌ | No regression test or database evidence in any PR; #87 lacks the required 1280 screenshot. Manual verification was performed in this review. |

**Per-PR overall**

| PR | Overall | Reason |
|---|---|---|
| #82 | REQUEST CHANGES / likely CLOSE | Failure not reproducible on the pinned CLI; key is recognized; risk of disabling email auth is unmeasured. |
| #87 | REQUEST CHANGES | HIGH UI/server mismatch reproduced; layout regression at 1280; missing screenshot. |
| #88 | APPROVE WITH FOLLOW-UPS | Runtime behavior verified (8 suppliers shown); fix the copy and error state. |
| #89 | APPROVE WITH FOLLOW-UPS | Runtime behavior verified (17 products shown, submit enabled); fix the error state and record evidence. |

## Remediation

- #82 closed with the reproduction evidence; no config change merged.
- #87 fixed in `0801f9e`: confirmation only on `DITERBITKAN`, 6/12 restored, PO label wins, import and width cleanup, evidence updated. Browser check: no confirm/cancel on `PURCHASE_ORDER/2026/11/0005`; cards `486/486` at 1280.
- #88 fixed in `f350f39`: `pemasokError` drives a dedicated load-failure state; copy corrected; evidence updated.
- #89 fixed in `202cc7b`: `masterError` drives a dedicated load-failure state; `scripts/verify-master-session-guard.mjs` and `pnpm verify:master-session` added to CI; evidence updated.
- URL cleanup lives in PR #90 (`refactor/permintaan-route-baru`): `/permintaan/baru` and `/permintaan/[id]`, with row links and post-create redirects updated.
