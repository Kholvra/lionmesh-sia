"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/** Shows a one-shot success toast for the message carried by the redirect. */
export function ToastPesan({ pesan }: { pesan: string }) {
  useEffect(() => {
    toast.success(pesan);
  }, [pesan]);

  return null;
}
