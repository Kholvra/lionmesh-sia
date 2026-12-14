import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";

import { LoadingState } from "@/components/ui/states";
import { requireSesi } from "@/lib/auth/server";
import { ProduksiActorProvider } from "@/modules/produksi/context/actor-context";

// The actor comes from the session cookie, so this subtree cannot be prerendered.
export const instant = false;

async function ProduksiShell({ children }: { children: ReactNode }) {
  await connection();
  const { profile } = await requireSesi();

  return (
    <ProduksiActorProvider userRole={profile.peran}>
      {children}
    </ProduksiActorProvider>
  );
}

export default function ProduksiLayout({ children }: { children: ReactNode }) {
  // `connection()` above must sit behind a Suspense boundary; otherwise Next
  // refuses to render the subtree and the route stays on its loading shell.
  return (
    <Suspense fallback={<LoadingState judul="Memuat data produksi..." variant="compact" />}>
      <ProduksiShell>{children}</ProduksiShell>
    </Suspense>
  );
}
