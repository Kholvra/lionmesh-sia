import Link from "next/link";
import { LockKeyhole } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export interface ForbiddenStateProps {
  /** Full-page boundary or the shell content area. */
  variant?: "full" | "shell";
}

const FRAME = {
  full: "min-h-[70vh]",
  shell: "min-h-[50vh]",
} as const;

/** Route-level 403: keep the HTTP identity distinct from inline permission states. */
export function ForbiddenState({ variant = "shell" }: ForbiddenStateProps) {
  return (
    <section
      aria-labelledby="forbidden-title"
      className={`grid place-content-center justify-items-center gap-[var(--space-5)] text-center ${FRAME[variant]}`}
      role="alert"
    >
      <div className="grid justify-items-center gap-[var(--space-3)]">
        <span className="grid size-[var(--space-16)] place-items-center rounded-full bg-[var(--bg-subtle)] text-[color:var(--brand-600)]">
          <LockKeyhole aria-hidden="true" className="size-[var(--space-6)]" />
        </span>
        <p className="m-0 font-bold text-[color:var(--brand-600)] text-[length:var(--font-size-display)] leading-[var(--line-height-title)] tracking-[-0.04em]">
          403
        </p>
      </div>

      <div className="grid max-w-[52ch] gap-[var(--space-2)]">
        <h1
          className="m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-title)] leading-[var(--line-height-title)]"
          id="forbidden-title"
        >
          Akses ditolak
        </h1>
        <p className="m-0 text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]">
          Peran Anda tidak memiliki izin untuk halaman ini. Hubungi administrator bila akses ini dibutuhkan.
        </p>
      </div>

      <Link className={buttonVariants({ variant: "outline" })} href="/">
        Kembali ke dashboard
      </Link>
    </section>
  );
}
