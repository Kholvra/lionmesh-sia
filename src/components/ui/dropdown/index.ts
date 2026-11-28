"use client";

/*
 * Provenance: staging barrel for the adopted Untitled UI React dropdown family
 *   https://github.com/untitleduico/react/tree/main/components/base/dropdown
 *   https://untitledui.com/react/components/dropdowns
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changes from source: no barrel in the source family; this file only re-exports the staged
 *   dropdown.tsx and row-actions.tsx after the vanilla adoption (upstream structure/spacing/
 *   radius/shadow/motion verbatim; color values only rewired to our tokens). The root UI barrel
 *   is owned by the orchestrator and is intentionally untouched.
 */

export * from "./dropdown";
export * from "./row-actions";
