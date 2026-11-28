/**
 * ADOPTED from coss ui — https://coss.com/ui/docs/components/spinner
 * Source: cosscom/ui (https://github.com/cosscom/ui),
 *   apps/ui/public/r/spinner.json → registry/default/ui/spinner.tsx
 * License: MIT — Copyright (c) 2025 coss.com and Origin UI.
 * Adopted: 2026-11-28.
 *
 * Rewire list (vanilla rule — upstream verbatim except color values):
 * - Replaced registry `cn` (clsx + tailwind-merge) with an inline class join;
 *   no new dependencies. Upstream class `animate-spin` kept verbatim: our token
 *   set has no spin-duration token (gap reported to the orchestrator).
 * - Lucide `Loader2Icon` and props/behavior are upstream verbatim; no colors to map.
 * - No "use client" directive (upstream has none); the icon has no client hooks.
 */

import { Loader2Icon } from "lucide-react";
import type React from "react";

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
