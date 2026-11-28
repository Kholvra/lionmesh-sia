"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/notice";
import styles from "@/components/auth.module.css";
import { signOutAction } from "@/lib/auth/server";

export function SignOutButton({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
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
    }
  }

  return (
    <>
      <button
        className={
          variant === "light"
            ? styles.signOutLight
            : "rounded-full border border-[color:var(--ink-700)] px-4 py-2 text-sm text-[color:var(--sidebar-text)] transition hover:border-[color:var(--sidebar-muted)] hover:bg-[color:var(--sidebar-hover)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus-dark)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
        }
        onClick={signOut}
        type="button"
      >
        Keluar
      </button>
      {error && <Notice tone="danger">{error}</Notice>}
    </>
  );
}
