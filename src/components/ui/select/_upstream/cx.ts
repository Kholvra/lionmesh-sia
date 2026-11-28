/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/utils/cx.ts
 * Docs: https://untitledui.com/react/components/select
 * Adopted: 2026-11-28
 * Rewire: colors only → globals.css v2 tokens; upstream structure, spacing, radii,
 *          shadows, motion and behavior kept verbatim; lucide icon swaps and local
 *          import paths only; provenance header added.
 */
type ClassValue = string | number | boolean | null | undefined | ClassValue[] | Record<string, unknown>;

const appendClasses = (values: ClassValue[], out: string[]): void => {
    for (const value of values) {
        if (!value) {
            continue;
        }
        if (typeof value === "string" || typeof value === "number") {
            out.push(String(value));
        } else if (Array.isArray(value)) {
            appendClasses(value, out);
        } else if (typeof value === "object") {
            for (const [name, enabled] of Object.entries(value)) {
                if (enabled) {
                    out.push(name);
                }
            }
        }
    }
};

/**
 * Joins the truthy classes inside style objects.
 * Dependency deviation: upstream used `extendTailwindMerge` for conflict
 * resolution; this local version only joins (it does not de-duplicate).
 */
export const cx = (...values: ClassValue[]): string => {
    const classes: string[] = [];
    appendClasses(values, classes);

    return classes.join(" ");
};

/**
 * This function does nothing besides helping us to be able to
 * sort the classes inside style objects which is not supported
 * by the Tailwind IntelliSense by default.
 */
export function sortCx<T extends Record<string, string | number | Record<string, string | number | Record<string, string | number>>>>(classes: T): T {
    return classes;
}
