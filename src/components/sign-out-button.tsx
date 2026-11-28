"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/notice";
import { signOutAction } from "@/lib/auth/server";

const DARK_CLASS = [
  "rounded-full border border-[color:var(--status-danger-text)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-size-body)] text-[color:var(--text-inverse)]",
  "transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:not-disabled:border-[color:var(--status-danger-text)] hover:not-disabled:bg-[var(--status-danger-text)] hover:not-disabled:text-[color:var(--text-on-brand-pressed)]",
  "disabled:opacity-70",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus-dark)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]",
].join(" ");

export function SignOutButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function signOut() {
    if (isBusy) return;
    setError(null);
    setIsBusy(true);
    try {
      const result = await signOutAction();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      setError("Gagal keluar. Silakan coba lagi.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <>
      <button
        aria-busy={isBusy || undefined}
        className={`${DARK_CLASS} ${isBusy ? "cursor-wait" : "cursor-pointer disabled:cursor-not-allowed"}`}
        data-busy={isBusy ? "true" : undefined}
        disabled={isBusy}
        onClick={signOut}
        type="button"
      >
        Keluar
      </button>
      {error && <Notice tone="danger">{error}</Notice>}
    </>
  );
}
