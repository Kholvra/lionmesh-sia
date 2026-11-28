"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SubmitButton } from "@/components/ui/submit-button";

export function RefreshButton({ label }: { label: string }) {
  const router = useRouter();
  const [memuat, startTransition] = useTransition();

  return (
    <SubmitButton
      busy={memuat}
      busyLabel="Muat…"
      className="flex-none"
      onClick={() => startTransition(() => router.refresh())}
      size="md"
      type="button"
    >
      {label}
    </SubmitButton>
  );
}
