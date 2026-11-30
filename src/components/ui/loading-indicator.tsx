/**
 * ADOPTED from Untitled UI — loading indicator, Line simple variant.
 * Source: https://github.com/untitleduico/react/tree/main/components/application/loading-indicator
 * License: MIT, Copyright (c) 2025 Untitled UI.
 * Adopted: 2026-11-30.
 *
 * Rewire list:
 * - Keep the Line simple geometry and motion; remove unused variants.
 * - Map brand/track colors to Lionmesh design tokens.
 * - Add an accessible status/live region and reduced-motion fallback.
 */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const SIZES = {
  sm: {
    root: "gap-[var(--space-3)]",
    label: "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    spinner: "size-[var(--space-8)]",
  },
  md: {
    root: "gap-[var(--space-4)]",
    label: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    spinner: "size-[var(--space-10)]",
  },
  lg: {
    root: "gap-[var(--space-4)]",
    label: "text-[length:var(--font-size-section)] leading-[var(--line-height-section)]",
    spinner: "size-[var(--space-12)]",
  },
} as const;

export interface LoadingIndicatorProps {
  label?: string;
  size?: keyof typeof SIZES;
  className?: string;
}

export function LoadingIndicator({
  className,
  label = "Memuat…",
  size = "sm",
}: LoadingIndicatorProps) {
  const styles = SIZES[size];

  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center", styles.root, className)}
      role="status"
    >
      <svg
        aria-hidden="true"
        className={cn("animate-spin motion-reduce:animate-none", styles.spinner)}
        fill="none"
        viewBox="0 0 32 32"
      >
        <circle
          className="text-[var(--bg-subtle)]"
          cx="16"
          cy="16"
          r="14"
          stroke="currentColor"
          strokeWidth="4"
        />
        <circle
          className="stroke-[var(--brand-500)]"
          cx="16"
          cy="16"
          fill="none"
          r="14"
          strokeDasharray="100"
          strokeDashoffset="75"
          strokeLinecap="round"
          strokeWidth="4"
        />
      </svg>
      {label ? (
        <span className={cn("font-medium text-[color:var(--text-secondary)]", styles.label)}>
          {label}
        </span>
      ) : null}
    </div>
  );
}
