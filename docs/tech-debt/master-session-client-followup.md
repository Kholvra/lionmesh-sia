# Master data reads: one caller-scoped client in the pengadaan context

Status: follow-up after the PG-002/PG-004/PG-005 review, 2026-12-06.

## Problem

`produk_master` and `pemasok_aman` filter with `is_active_staff()`, which reads
the caller's JWT. The procurement queries therefore cannot use the service-role
client for those views. The three fixes each create a session client locally:

- `src/modules/pengeluaran/permintaan/queries.ts`
- `src/modules/pengeluaran/pemilihan/queries.ts`
- `src/modules/pengeluaran/purchase-order/queries.ts`

Each repeats the same `createClient()` call and the same explanatory comment.
The same pattern is still needed on the remaining procurement screens named in
the PG-002 PR: penerimaan, QC, invoice, and the purchase reports.

## Proposed contract

Extend the trusted procurement context
(`src/core/pengadaan/server.ts`) to return both clients:

```ts
interface PengadaanExecutionContext {
  supabase: SupabaseClient; // service role for document tables
  readClient: SupabaseClient; // caller-scoped for JWT-filtered master views
  actorId: string;
  peran: Peran | null;
}
```

Modules then read `context.data.readClient` instead of constructing a client
and re-explaining the rule. Core owns the contract; module queries stay thin.

## Why it is not in the three bugfix PRs

The context is core-owned and shared by every procurement screen. Changing it in
one of the three branches would either duplicate the core change in the other
two or make the PRs depend on each other. The review recorded it as a follow-up:
fix the immediate empty views first, then move the client selection to core.

## Acceptance

- One place creates the caller-scoped client for procurement reads.
- The three queries and the remaining screens use the context field.
- `pnpm arch:check` still reports no cross-module import.
- `pnpm verify:master-session` stays green; it guards the view contract.
