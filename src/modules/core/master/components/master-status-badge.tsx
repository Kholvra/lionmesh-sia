import { Badge } from "@/components/ui-adopt/badge/badge";

import { STATUS_MASTER, statusMaster } from "../format";

/** Replaces the generic StatusBadge at master call sites with the adopted badge. */
export function StatusMasterBadge({
  aktif,
  className,
}: {
  aktif: boolean;
  className?: string;
}) {
  const status = statusMaster(aktif);
  const option = STATUS_MASTER.find((item) => item.value === status);
  if (!option) return null;

  return (
    <Badge className={className} color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}
