import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { common } from "./kelas";

/** Read denial with a working way out; an empty list would contradict the gate. */
export function AksesDitolak({ pesan }: { pesan: string }) {
  return (
    <section
      aria-label="Akses ditolak"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
      role="alert"
    >
      <div className={common.emptyState}>
        <h1 className={common.title}>Akses ditolak</h1>
        <p className={common.description}>{pesan}</p>
        <Link className={buttonVariants({ variant: "outline" })} href="/">
          Kembali ke dashboard
        </Link>
      </div>
    </section>
  );
}
