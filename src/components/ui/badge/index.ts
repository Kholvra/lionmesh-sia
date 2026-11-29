/*
 * Provenance: local barrel for the adopted badge family.
 * Source: Untitled UI React Badge (MIT) — see ./badge.tsx.
 * Adopted: 2026-11-28
 * No visual or behavioural changes here; this file re-exports the family's
 * public API and keeps the status-list type used by existing call sites.
 */

import type { BadgeTone } from "./badge";

export * from "./badge";

/** Status-list entry consumed by call sites that render status labels as badges. */
export type StatusOption = { value: string; label: string; tone: BadgeTone };
