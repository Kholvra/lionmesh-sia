## Eng Review Report

Review target: four open pull requests in `Kholvra/lionmesh-sia` — #82, #87, #88, #89.
Review date: 2026-12-06. Report-only pass; no source file, test, or PR was modified.

### Verification evidence

All four branches were checked out into isolated worktrees with `pnpm install --offline --frozen-lockfile`.

| Check | #82 | #87 | #88 | #89 |
|---|---|---|---|---|
| `pnpm lint` | PASS | PASS | PASS | PASS |
| `pnpm typecheck` | PASS | PASS | PASS | PASS |
| `pnpm arch:check` | PASS | PASS | PASS | PASS |
| `pnpm test` (249 tests) | PASS | PASS | PASS | PASS |
| `pnpm check:migrations` | PASS | PASS | PASS | PASS |
| `pnpm build` (CI placeholders) | PASS | PASS | PASS | PASS |
| `git diff --check` | clean | clean | clean | clean |

Note: the first build attempt failed in a worktree whose `node_modules` was a symlink to the main tree (`Could not find the Next.js package` — Turbopack refuses files outside the workspace root). After a local `pnpm install`, all four builds passed. This was a review-environment artifact, not a code failure.

Runtime evidence against the local Supabase stack (read-only):

| Query | Caller session JWT | Service role |
|---|---|---|
| `produk_master` | 17 rows | 0 rows |
| `pemasok_aman` | 8 rows | 0 rows |
| `satuan` | 1 row | 1 row |
| `gudang` | 1 row | 1 row |

This confirms the root cause stated by #89 and #88: views guarded by `is_active_staff()` return zero rows for a service-role request.

Browser verification (dev servers on separate ports, real local database):

- **#89**: `gudang@lionmesh.test` → `/pengeluaran/permintaan?mode=baru` shows no "Master data belum lengkap" notice, the product picker lists 17 products, and "Ajukan permintaan" is enabled.
- **#88**: `purchasing@lionmesh.test` → selection detail for `PERMINTAAN_PEMBELIAN/2026/12/0002` shows "Tambah harga pembanding" and "Tetapkan pemasok", and the supplier picker lists 8 suppliers.
- **#87**: PO `PURCHASE_ORDER/2026/12/0001` shows product names instead of UUIDs, the "Aksi PO" block above the item table, and Indonesian history labels. PO `PURCHASE_ORDER/2026/11/0005` (`DITERIMA_SEBAGIAN`) shows "Catat konfirmasi pemasok"; submitting it returns the server error "Konfirmasi hanya bisa dicatat pada PO yang sudah diterbitkan".
- **#82**: `pnpm exec supabase db push --linked --dry-run` exits 0 on both current `main` (with `enabled = true`) and the PR branch (without it). A deliberately bogus key under `[auth.email]` is also accepted by `db push`; `supabase status` warns about that bogus key but does **not** warn about `enabled`. The claimed parse failure is not reproducible on the pinned CLI 3.2.0.

### Step 0: Scope Assessment

- **Existing code reuse**: all three Pengeluaran fixes reuse the session client already used by the master screens. No new infrastructure, package, or service is introduced. This is the right minimal lever.
- **Minimum change**: #89 and #88 are 2–3 file query/UI fixes. #87 is 5 files and also changes column proportions, history labels, and table scrolling; most of it is justified by the bug, the 5/12 split is not.
- **Complexity**: under the 8-file trigger; no new classes/services. No complexity escalation.
- **Search check**: not applicable — no new framework pattern or dependency. The session client is the existing project convention.
- **TODOS cross-reference**: no `TODOS.md` at the repository root. The tech-debt notes (`docs/tech-debt/pg-00*-bukti-db.md`) exist but do not track this master-data/session-client regression.
- **Completeness**: the code changes are coherent, but none of the four PRs adds a regression check. That is the largest process gap.
- **Distribution**: not applicable.

### 1. Architecture

#### [HIGH] (confidence: 10/10) `src/modules/pengeluaran/purchase-order/screen.tsx:82-83` — confirmation action is offered on a state the server rejects

`bisaKonfirmasi` includes `DITERIMA_SEBAGIAN`, but `public.catat_konfirmasi_po` rejects every status except `DITERBITKAN` (`supabase/migrations/0025_pg005_purchase_order.sql:265-267`). The UI therefore renders a guaranteed-failing form after a partial receipt. This was reproduced in the browser: the form appears on `PURCHASE_ORDER/2026/11/0005` and submission returns "Konfirmasi hanya bisa dicatat pada PO yang sudah diterbitkan".

**Recommended plan change**: restrict the UI to `statusPo === "DITERBITKAN"` in this PR. If confirming after partial receipt is a real requirement, relax the RPC in a separate core-owned change with an explicit rule and test; do not leave the UI ahead of the server.

#### [HIGH] (confidence: 10/10) `supabase/config.toml:220-223` (PR #82) — the diagnosed failure does not reproduce, and the removed key is recognized

On the pinned CLI (`supabase@3.2.0`), `supabase db push --linked --dry-run` succeeds with the current `main` config, including `enabled = true`. `db push` does not validate unknown config keys at all (a bogus key also passes). `supabase status` reports unknown keys as warnings, and the only warning on `main` is for `auth.sms.enable_signup`; it does not warn about `auth.email.enabled`. The original error most likely came from an older global CLI, not the version the repository pins. Removing a recognized key is an unnecessary behavior change and leaves an orphaned comment.

**Recommended plan change**: close the PR, or attach the exact failing command and CLI version, plus a check that email/password login still works with the new config. If the goal is older-CLI compatibility, document that and keep the comment accurate.

#### [MEDIUM] (confidence: 8/10) `src/modules/pengeluaran/{permintaan,pemilihan,purchase-order}/queries.ts` — the session-client workaround is now duplicated three times

Each PR creates `const sesiClient = await createClient()` and repeats the same explanatory comment. The trusted procurement context already opens a session (`getPengadaanExecutionContext`), so there is one natural owner: return both the admin client and a caller-scoped client from core, and let the three screens consume it. This also prevents the next screen from rediscovering the same bug.

**Recommended plan change**: accept the local fix now (it is correct), and open a follow-up item to extend the core procurement context. Track the remaining screens named in #89's notes (PO, Penerimaan, QC, Invoice, Laporan) in that item so the fix does not stop at three screens.

#### [MEDIUM] (confidence: 7/10) `src/modules/pengeluaran/purchase-order/screen.tsx:94,117` — the 5/12 split makes an already-clipped list worse at the 1280 minimum

At 1280 CSS px the left card is 400 px wide while the PO list table has an intrinsic scroll width of 1041 px; only "Nomor" and part of "Tanggal" are visible. On `main` (6/12) the card is 486 px — still clipped, but strictly better. The detail card gains 84 px but its table still scrolls (client 526, scroll 674), so "Jumlah" is still off-screen. The change trades a worse list for a detail improvement that does not finish the job.

**Recommended plan change**: keep the list at 6/12, or choose columns that fit the 1280 minimum (for example hide "Pemasok" at narrow widths). If intentional horizontal scrolling is accepted, document the decision and add a 1280 screenshot; do not silently narrow the list.

#### [LOW] (confidence: 7/10) `src/modules/pengeluaran/purchase-order/format.ts:20-21` — merged status map lets the permintaan label override the PO label

`new Map([...STATUS_PO, ...STATUS_PERMINTAAN])` makes `DITERBITKAN` resolve to "PO terbit" (permintaan wording) inside a PO history row, while the PO badge says "Diterbitkan". This is the exact inconsistency the PR tries to remove. Use separate maps keyed by document type, or prefer `STATUS_PO` for the PO screen.

### 2. Code Quality

#### [MEDIUM] (confidence: 8/10) `src/modules/pengeluaran/permintaan/components/permintaan-form.tsx:46-49,69-92` and `src/modules/pengeluaran/pemilihan/queries.ts:52-58` — "empty" and "failed" collapse into the same state

When the session query itself fails, `produk/satuan/gudang` (or `pemasok`) come back as empty arrays. #89 then shows "Master data belum lengkap" and disables submit; #88 shows "Belum ada pemasok untuk dibandingkan". In both cases `data.error` is rendered only in the left table, so the user sees a data-shaped empty state next to a real error. This is a misleading failure mode.

**Recommended plan change**: pass the query error into the form/empty state, or render a dedicated error state instead of the empty-master notice when `data.error` is set. One extra branch, no new abstraction.

#### [MEDIUM] (confidence: 7/10) `src/modules/pengeluaran/pemilihan/screen.tsx:202` — the empty-state copy promises behavior the CTA does not deliver

The copy says "Pemasok aktif langsung tersedia tanpa memuat ulang halaman", but the CTA navigates to `/pengeluaran/pemasok`; after creating a supplier, `simpanPemasokAction` redirects to the Pemasok page, not back to the selection. The user must navigate back manually. Either preserve a return URL (and redirect back), or change the copy to describe the real flow.

#### [LOW] (confidence: 9/10) `src/modules/pengeluaran/purchase-order/components/po-actions.tsx:6-7` — duplicate import from the same module

`Button` and `buttonVariants` are imported in two separate statements from `@/components/ui/button`. Lint does not fail, but it is noise. Merge into one import.

#### [LOW] (confidence: 6/10) `src/modules/pengeluaran/purchase-order/components/detail-barang-table.tsx:94` — raw `min-w-[34rem]`

The repository rule says design values come from tokens. `min-w-[34rem]` is a hardcoded layout value; if no token fits, document the decision or add one through the design owner. Same for `min-w-[18rem]` in `po-actions.tsx`.

#### [LOW] (confidence: 7/10) `supabase/config.toml:221` (PR #82) — orphaned comment

The comment "Allow existing users to authenticate with email and password." now has no key under it. Remove or update the comment with the key.

### 3. Tests

#### [HIGH] (confidence: 9/10) no PR adds a regression check for the session-vs-service-role bug

The core premise of #87/#88/#89 is a database-level authorization behavior. The existing test suite is unit-only and cannot observe it; the PR bodies explicitly say "belum diuji terhadap database". Without a check, the same client substitution can regress silently, and the same bug is already known to exist on other screens.

**Recommended plan change**: add one focused, repeatable check that exercises the actual boundary. The cheapest option is a scripted REST check (session JWT returns >0 rows from `produk_master`/`pemasok_aman`, service role returns 0) recorded in `docs/tech-debt` or the item evidence. If the team wants it in CI, the existing `migrations` job already has a clean database; a small SQL/REST assertion there would catch it. Do not add a broad E2E suite for this.

#### [MEDIUM] (confidence: 8/10) #87 changes visible layout without 1280 evidence

The PR body admits there is no 1280 screenshot even though it changes the grid proportions and table scrolling. A screenshot is the only practical oracle for the clipping observed above. Add one before merge.

### 4. Performance

- `src/modules/pengeluaran/purchase-order/queries.ts:64`: `listProduk(sesiClient)` now loads **all** products (including inactive) on every PO page render. That is required to render names of inactive products on old lines, but it is an unbounded list. At current scale (17 rows) it is irrelevant; if the master grows, fetch only the product IDs referenced by the visible POs. **LOW/MEDIUM.**
- The extra `createClient()` per page adds one cookie read and one client construction; negligible.
- No N+1 query or unbounded in-memory store introduced by #88/#89.
- #82 has no runtime cost.

### Decision Log

| Decision | Options | Recommendation | Reversibility |
|---|---|---|---|
| PR #82 disposition | Merge / close / request exact repro | Request exact repro; close if none. The pinned CLI does not reproduce the failure. | High |
| Confirm action on `DITERIMA_SEBAGIAN` | Restrict UI / relax RPC | Restrict UI now; core change later only with a written rule. | High |
| Session-client ownership | Keep per-screen / extend core context | Keep local fixes; create a core follow-up item that returns a caller-scoped client. | High |
| PO list/detail proportions | 5/12–7/12 / keep 6/12 / responsive columns | Keep 6/12 or fit columns to 1280; add screenshot evidence. | High |
| Regression evidence | Manual only / scripted REST check / CI job | Add a scripted REST check; promote to CI when the migrations job is touched. | High |

### Verdict

| Section | Verdict | Notes |
|---|---|---|
| Scope Assessment | ⚠️ | #88/#89 minimal; #87 includes an unnecessary/worsening layout change; #82 is not needed. |
| Architecture | ⚠️ | Correct root-cause fix, but duplicated workaround and one UI/server contract mismatch. |
| Code Quality | ⚠️ | Empty-vs-error conflation, misleading copy, duplicate import, raw width values, label collision. |
| Tests | ❌ | No automated regression check; no DB evidence in the PRs; #87 has no 1280 screenshot. |
| Performance | ✅ | Only the unbounded product list is worth watching. |

**Per-PR recommendation**

| PR | Verdict | Must fix before merge |
|---|---|---|
| #82 | REQUEST CHANGES / likely close | Reproduce the failure on the pinned CLI or drop the change; fix the orphan comment; rebase (4 commits behind). |
| #87 | REQUEST CHANGES | Remove `DITERIMA_SEBAGIAN` from `bisaKonfirmasi`; restore a usable list at 1280 or justify it; add screenshot. |
| #88 | APPROVE with follow-ups | Empty-vs-error state; correct the empty-state copy. |
| #89 | APPROVE with follow-ups | Empty-vs-error state; record the runtime evidence. |

## Remediation (2026-12-06)

| Finding | Action | Where |
|---|---|---|
| #82 premise not reproducible | Closed with the evidence in the PR thread. | PR #82 |
| #87 confirmation offered on `DITERIMA_SEBAGIAN` | Gated to `DITERBITKAN`; browser-verified no action on `PURCHASE_ORDER/2026/11/0005`. | `0801f9e` |
| #87 5/12 list regression | Restored 6/12; measured cards `486/486` at 1280. | `0801f9e` |
| #87 label collision / duplicate import / raw width | PO labels win; one button import; `min-w-[34rem]` removed, `min-w-72` used. | `0801f9e` |
| #88 supplier error vs empty state and copy | Added `pemasokError`, a dedicated load-failure state, corrected copy. | `f350f39` |
| #89 master error vs empty state | Added `masterError`, a dedicated load-failure state, submit disabled on failure. | `202cc7b` |
| Missing session-role regression check | Added `scripts/verify-master-session-guard.mjs`, `pnpm verify:master-session`, and a CI step after `db reset --no-seed`. | `202cc7b` |
| Item evidence not updated | Added review follow-up sections to PG-002, PG-004, PG-005 evidence. | each fix commit |
| #82 branch behind main | No action; PR closed. | — |

The URL cleanup (`/permintaan/baru`, `/permintaan/[id]`) is a separate refactor: PR #90, branch `refactor/permintaan-route-baru`.
