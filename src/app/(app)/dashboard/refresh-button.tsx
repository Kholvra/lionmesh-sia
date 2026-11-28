"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui-adopt/button";

export function RefreshButton({ label }: { label: string }) {
  const router = useRouter();
  const [memuat, startTransition] = useTransition();

  return (
    <Button
      busy={memuat}
      className="flex-none"
      onClick={() => startTransition(() => router.refresh())}
      size="default"
      type="button"
    >
      {label}
    </Button>
  );
}
