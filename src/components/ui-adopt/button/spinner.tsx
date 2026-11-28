/**
 * ADOPTED from coss ui — https://coss.com/ui/docs/components/spinner
 * Source: cosscom/ui (https://github.com/cosscom/ui),
 *   apps/ui/public/r/spinner.json → registry/default/ui/spinner.tsx
 * License: MIT — Copyright (c) 2025 coss.com and Origin UI.
 * Adopted: 2026-11-28.
 *
 * Changes from source (rewire list):
 * - Replaced registry `cn` (clsx + tailwind-merge) with an inline class join; no new dependencies.
 * - Kept Tailwind `animate-spin` for continuous rotation: our token set has no spin-duration
 *   token (gap reported to the orchestrator).
 * - Added "use client" so the icon component is RSC-safe at import sites.
 */
"use client";

import { Loader2Icon } from "lucide-react";
import type * as React from "react";

export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof Loader2Icon>): React.ReactElement {
  return (
    <Loader2Icon
      aria-label="Loading"
      className={["animate-spin", className].filter(Boolean).join(" ")}
      role="status"
      {...props}
    />
  );
}
