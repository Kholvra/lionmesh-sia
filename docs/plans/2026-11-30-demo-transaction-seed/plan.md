# Local Demo Transaction Seed Implementation Plan

## Goal and acceptance

Provide a separate, repeatable local demo-data command after `pnpm db:seed:local`. The dataset should show a business with history across Pendapatan, Pengeluaran, Produksi and Penggajian. It must retain coherent document states, actors, dates, inventory, journals, and reports. The existing account/master seed remains unchanged. No transaction seed is executed as part of this plan.

Acceptance: a fresh local database can be initialized with the existing commands followed by the new command; a second invocation cannot duplicate or silently replace records; failure leaves no partial dataset; each cycle has meaningful, linked records at several stages; UI and reports show the resulting data; recorded checks substantiate journal balance, stock, lifecycle and cross-document consistency.

## Design input

`docs/architecture/contracts/ARCH-001-batas-core-modul/contract.md` governs ownership. `docs/product/items/FND-008-seed-deterministik-reset/04-design-contract.md` forbids transaction rows in the baseline seed. `docs/product/items/INT-002-rantai-end-to-end/04-design-contract.md` and `scripts/verify-int-002.mjs` demonstrate a cross-cycle chain and rollback-based verification. This is separate demo data, not a modification to the baseline seed contract.

## Branch

Current worktree branch: `fix/ui-consistency`. No new implementation branch or backlog item is assigned for demo seed; assign an integration item and branch before implementation if repository workflow is reinstated.

## Deliverables

- A separately invoked local-only demo seed and usage instructions, with no dependency on changing baseline seed behavior.
- A documented fixture manifest: fictional identities, dates, business scenarios, expected outputs, actor roles, and deliberately unfinished work.
- Repeatable evidence for scenarios and invariants, including empty, failure, and repeat behavior.

## Scope

In scope: fictional master additions where required; cross-cycle documents and state histories; realistic but explicitly illustrative amounts; completed and pending scenarios; checks of reports, journals, stock and role-specific UI. Preserve previously existing data unless the operator explicitly chooses a fresh local database.

Out of scope: production data; a privileged review account or role switching; deployment; changing baseline accounts, migrations, permission matrix or business rules; resetting an existing database implicitly. Login redirect is a separate pending request.

## Functional flow

**Meta:** Local demo transaction seed; user story: inspect working UI with coherent history; priority is review usability without compromising money, stock or audit facts. Depends on local Supabase, current schema and baseline seed.

**Entry and trigger:** Developer explicitly invokes a new command such as `pnpm db:seed:demo` after local setup and `pnpm db:seed:local`. Exact command and wiring are implementation deliverables. Guard must establish the actual database target is local and baseline prerequisites exist before writing.

**Happy path:** (1) Inspect target, baseline version, and pre-existing demo marker. (2) Validate fixtures and scenario prerequisites. (3) In a controlled atomic run, create demo master records and execute supported service/RPC transitions as correct role-specific actors. (4) Validate all invariants before commit. (5) Commit a versioned demo-run marker with data; report counts, scenario coverage and any intentional omissions without secrets.

**Alternatives:** Baseline missing, wrong schema, nonlocal target, conflicting existing data, or prior demo marker: stop with actionable explanation before writes. An already seeded dataset is detected; retry must not duplicate it. Decide whether a later version may append separately before implementing upgrades.

**State transitions:** Seed absent → running in transaction → verified → committed; on failure → rolled back. Business documents follow the transitions supported by each owning service; do not synthesize final states or bypass histories.

**Boundaries:** Local only. Preserve current rows, numbering, accounts, journal balances and stock. Separate identity per role. Re-running baseline seed remains forbidden on seeded DB. Dataset size, time range, and exact mix of stages are open until fixture inventory is approved.

**Side effects/compensation:** DB writes only after guard and preflight. A single database transaction must cover all DB effects where feasible; any nontransactional storage effects need a documented compensation and failure test, or be excluded. No automatic destructive reset. Before any cleanup, identify exactly demo-owned records and verify dependent references.

**Failure and recovery:** Fail loudly with failing stage and safe retry guidance; never blindly repeat posting, payment or stock movements. Roll back on SQL error or failed assertions. Test interruption, retries and unknown commit outcomes; inspect marker and effects before retry.

**UX copy:** CLI output in Indonesian, with counts, paths and reasons; no credentials or private data.

**Non-functional:** Idempotent or explicit refusal on repeat; consistent reproducible fixture manifest; no new dependencies without approval; local-target guard and no production writes; verification logs omit secrets.

**Open questions:** (Q1) Whether first run must work over the existing populated local database, or only a fresh baseline; the user requested a separate seed but has not approved reset. Owner: user; blocks any destructive preparation. (Q2) Exact record counts, date horizon and pending/completed coverage per cycle; owner: user/implementer based on available contracts; blocks final fixture manifest. (Q3) Handling unavailable integrations or receipt attachments without inventing business facts; owner: implementer, with explicit gaps. (Q4) Backlog item/tech lead approval for seed and shared services per repo policy; owner: tech lead; implementation gate if applicable. (Q5) Existing UI role-switching proposal is separate and unconfirmed.

**Capabilities:** preflight, create, verify, report, reject duplicates; no automatic deletion or reset.

## Scenario matrix

| ID | Trigger / precondition | Expected result | Risk / recovery | Task | Verification |
|---|---|---|---|---|---|
| S1 | Fresh local DB with baseline | Cross-cycle scenarios committed | Partial data → transaction rollback | T1–T4 | Counts and invariant checks; UI smoke |
| S2 | Nonlocal DB or baseline missing | Abort before write with reason | Wrong-target mutation | T1 | Guard tests and before/after snapshot |
| S3 | Second invocation | No duplicates or overwrites; explicit result | Duplicate posting | T1,T4 | Invoke twice; compare counts and balances |
| S4 | Injected failure midway | No partial transaction | Financial inconsistency | T1,T4 | Force failure; compare snapshots |
| S5 | Existing local data | Preserve existing data; conflicts fail safely | Collision or altered balances | T1,T4 | Snapshot pre-existing records and totals |
| S6 | Completed and pending workflows | Each has supported status, history and actors | Misleading demo | T2,T3 | Inspect DB and UI by role |
| S7 | Seeded reports | Journals balanced; stock and references reconcile | Incorrect money or stock | T3,T4 | SQL invariants plus existing integration assertions |
| S8 | Nontransactional external effect required | Block until design/compensation agreed | Side effects survive rollback | T2 | Preflight and failure rehearsal |

## Architecture decisions

| Decision | Options | Proposed approach | Risk / reversibility |
|---|---|---|---|
| Separate seed | Modify FND-008 vs standalone | Standalone command after baseline | Preserves test contract; remove independently |
| Workflow integrity | Insert final rows vs services/RPC | Use owning service/RPC and existing validated workflow where possible | Integration harness has test-only setup; review before reuse |
| Repeat | Blind rerun vs marker + refusal | Marker and preflight, exact protocol determined in T1 | Avoids duplicate financial effects; uncertain commit requires inspection |
| Database | Reset vs preserve | Preserve; never reset implicitly | Collisions may block until explicitly resolved |

## Executable guardrails

No guardrails pack configured. `pnpm arch:check` enforces the executable subset of ARCH-001; run at final integration if application imports change. `pnpm check:migrations` ensures migration naming; no migration changes planned. These checks do not prove financial invariants.

## Resource references

Use installed repository APIs and existing local harness (`scripts/lib/local-host.mjs`, `scripts/lib/db-url.mjs`); no new external package or SDK is proposed.

## Files to study

- `scripts/db-seed.mjs`, `scripts/db-seed-local.mjs`, `scripts/db-guard.mjs`: baseline and guard semantics.
- `scripts/verify-int-002.mjs`: validated cross-cycle scenario, actor setup, rollback, status and balance assertions; its fixed 2041 test data and rollback behavior are not suitable unchanged as demo.
- `scripts/verify-int-001.mjs`, `scripts/verify-c-009.mjs`, `scripts/verify-pr-007.mjs` and cycle-specific verification scripts: report and individual workflow evidence.
- `src/core/{dokumen,inventory,ledger,pengadaan}/` and each `src/modules/<cycle>/`: owning operations, authorization, and result contracts.
- `supabase/seeds/`, `supabase/seed-version`, `docs/product/items/FND-008-seed-deterministik-reset/` and `docs/product/items/INT-002-rantai-end-to-end/`: baseline prerequisites and invariants.

## Target file structure

Proposed `scripts/db-seed-demo.mjs` orchestration, `scripts/demo-seed/` for scenario/manifest and verification helpers, and a separate package script `db:seed:demo`; final paths may change after discovery. Documentation location to be chosen alongside existing setup guidance. No edits to baseline SQL or applied migrations.

## Phase plan and detailed tasks

**T1 — preflight and lifecycle:** Study existing guard, DB target and seed metadata. Design marker strategy, concurrency handling, transaction boundary and repeat/unknown-outcome handling; prove S2, S3, S4 and S5 with snapshots in disposable local DB. Do not reset current DB.

**T2 — fixture inventory:** Enumerate required masters, actors, existing service APIs, date/period constraints and all intended scenarios. Define pending and completed records for each cycle and explicitly mark unsupported scenarios (S6, S8). Freeze fictional fixture values and expected balances before writing generators.

**T3 — create workflows:** Implement separate scenario modules in dependency order: masters/periods → procurement and inventory → production → sales and receivables → payroll and payments → cross-cycle reports. Use approved service/RPC boundaries; record actor and status histories; do not directly write core-owned balances or journals (S1, S6, S7). Establish deterministic identifiers/traceability and handle document numbering using owner APIs.

**T4 — verification and handoff:** Run from fresh baseline in an isolated local DB, then independently against prepopulated fixture DB. Verify stock movements/balances, balanced journals, consistent payments/outstanding, status histories, role access, report totals, dates and UI rendering. Run repeat/failure tests; run `pnpm verify` and `pnpm check:migrations` as applicable. Record commands and observed results; provide an explicit operator command only after checks pass (S1–S8).

## Risks and rollback

Cross-cycle integration can fail due to ordering, periods, authorization or existing records. Use transaction rollback and snapshots; avoid changing existing records. Printed or external storage effects require explicit handling before use. A successful committed seed cannot safely be undone by a blanket delete: design selective cleanup and dependency checks before offering cleanup. Never run reset without explicit authorization.

## Verification

Read-only initial inventory; disposable DB rehearsal; repeated run and injected failure; exact journal debit/credit totals, stock movement-to-balance reconciliation, status history and references, and report cross-checks. Smoke review as HR, Accounting, Direksi, Finance and relevant cycle roles. Record limitations and preserve logs. Full verification is pending implementation.

## Handoff and review status

Status per 2026-12-01: status coverage is implemented and verified on the local demo database. `pnpm db:seed:demo` runs the baseline transaction phases plus dedicated coverage phases for Pendapatan, Pengadaan, Produksi, and Penggajian. `pnpm db:seed:demo:check` checks journal balance, stock-to-movement reconciliation, shipment/document/invoice alignment, document status alignment, status history presence, and that every reachable document status has at least one example. `PERIODE_GAJI:DIBATALKAN` is reached through `DIPERIKSA -> BATAL`, not by inserting a final state.

The coverage phases are `db-seed-demo-sales-statuses.mjs`, `db-seed-demo-sales-sj-draft.mjs`, `db-seed-demo-procurement-statuses.mjs`, `db-seed-demo-procurement-po-issued.mjs`, `db-seed-demo-production-statuses.mjs`, `db-seed-demo-payroll-statuses.mjs`, and `db-seed-demo-payroll-cancelled.mjs`. Each is transactional, guarded by a domain marker, and uses core services or the owning domain RPC for status, stock, and journal effects.

Existing changes to `package.json` and lockfile belong to the current worktree and must not be overwritten. A fresh-database run and independent tech-lead review remain pending; no production data or migration was changed.

## Per-task coverage and self-review

T1: S2–S5; T2: S6,S8; T3: S1,S6,S7; T4: S1–S8. Open questions Q1–Q5 remain explicit; no unsupported counts, dates, account mappings or business rules are asserted.
