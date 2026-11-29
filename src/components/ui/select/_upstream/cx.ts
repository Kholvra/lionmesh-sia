/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/utils/cx.ts
 * Docs: https://untitledui.com/react/components/select
 * Adopted: 2026-11-28
 * Rewire: colors only → globals.css v2 tokens; upstream structure, spacing, radii,
 *          shadows, motion and behavior kept verbatim; lucide icon swaps and local
 *          import paths only; naive join replaced with clsx + tailwind-merge.
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge class recipes with caller classes so the caller wins conflicts. */
export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(...inputs));
}

/** Back-compat alias for the family's upstream-style `cx(...)` call sites. */
export const cx = cn;

/**
 * This function does nothing besides helping us to be able to
 * sort the classes inside style objects which is not supported
 * by the Tailwind IntelliSense by default.
 */
export function sortCx<T extends Record<string, string | number | Record<string, string | number | Record<string, string | number>>>>(classes: T): T {
    return classes;
}
