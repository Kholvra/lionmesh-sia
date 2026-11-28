"use client";

import { ErrorState } from "@/components/ui/states";
import type { RouteErrorProps } from "@/lib/route-error-props";

export default function Error({ reset }: RouteErrorProps) {
  return <ErrorState reset={reset} />;
}
