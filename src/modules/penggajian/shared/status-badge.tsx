"use client";

/*
 * Payroll-local adapter: the status-list convention stays, the visual is the
 * adopted Badge from ui-adopt/badge (tone -> color, compact -> size sm).
 */
import { useEffect } from "react";

import { Badge, type BadgeTone } from "@/components/ui-adopt/badge/badge";

export type StatusTone = BadgeTone;
export type StatusOption = { value: string; label: string; tone: StatusTone };

export type StatusBadgeProps = {
  status: string;
  statuses: readonly StatusOption[];
  className?: string;
  onInvalidStatus?: (status: string) => void;
  /** Both densities share the adopted compact badge. */
  variant?: "default" | "compact";
};

export function StatusBadge({
  className,
  onInvalidStatus,
  status,
  statuses,
}: StatusBadgeProps) {
  const option = statuses.find((candidate) => candidate.value === status);
  const isValid = option !== undefined;

  useEffect(() => {
    if (isValid) return;

    if (onInvalidStatus) {
      onInvalidStatus(status);
    } else if (process.env.NODE_ENV !== "production") {
      console.error("StatusBadge received a status outside its provided list.", status);
    }
  }, [isValid, onInvalidStatus, status]);

  if (!option) return null;

  return (
    <Badge className={className} color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}
