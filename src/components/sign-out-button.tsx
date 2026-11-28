"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { signOutAction } from "@/lib/auth/server";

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
      <Button
        busy={isBusy}
        onClick={signOut}
        type="button"
        variant="destructive"
      >
        Keluar
      </Button>
      {error && <Notice tone="danger">{error}</Notice>}
    </>
  );
}
