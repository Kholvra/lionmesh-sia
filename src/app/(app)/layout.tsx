import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Sidebar } from "@/components/shell/sidebar";
import { LoadingState } from "@/components/ui/states";
import { requireSesi } from "@/lib/auth/server";

import styles from "./layout.module.css";

// The shell reads the session cookie, so it cannot be prerendered.
export const instant = false;

async function AppShell({ children }: { children: ReactNode }) {
  // The session read uses the clock, so it must run at request time.
  await connection();
  const { profile } = await requireSesi();
  if (!profile.peran) redirect("/login?alasan=peran");

  return (
    <div className="min-h-screen min-w-[var(--layout-min-width)]">
      <a
        className="absolute start-[var(--space-3)] top-[var(--space-3)] z-20 -translate-y-[200%] rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--text-primary)] no-underline focus-visible:translate-y-0 focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
        href="#konten"
      >
        Lewati ke konten
      </a>
      <Sidebar
        nama={profile.display_name ?? "Pengguna"}
        peran={profile.peran}
      />
      <main
        className={`${styles.main} min-h-screen ms-[var(--layout-sidebar-width)] p-[var(--layout-page-gap)] focus:outline-none`}
        id="konten"
        tabIndex={-1}
      >
        {children}
      </main>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat halaman..." variant="compact" />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
