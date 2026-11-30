"use client";

import { useEffect, useId } from "react";
import { toast } from "sonner";

export interface ErrorToastProps {
  message: string;
  title?: string;
  /** Stable id prevents duplicate toasts when a server subtree re-renders. */
  toastId?: string;
}

/** Renders nothing; server and client surfaces use this to emit one error toast. */
export function ErrorToast({ message, title = "Terjadi kesalahan", toastId }: ErrorToastProps) {
  const generatedId = useId();
  const id = toastId ?? `error-${generatedId.replace(/:/g, "")}`;

  useEffect(() => {
    if (!message) return;
    toast.error(title, { description: message, id });
  }, [id, message, title]);

  return null;
}
