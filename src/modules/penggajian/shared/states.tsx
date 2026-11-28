import Link from "next/link";

import { buttonVariants } from "@/components/ui-adopt/button";
import { ui } from "@/modules/penggajian/ui/kelas";

type KeadaanProps = {
  judul: string;
  pesan: string;
  aksi?: { href: string; label: string; utama?: boolean };
};

/** Empty, unauthorized, and not-found states share one layout. */
export function Keadaan({ aksi, judul, pesan, peringatan }: KeadaanProps & { peringatan?: boolean }) {
  return (
    <section className={`${ui.card} ${ui.empty}`} role={peringatan ? "alert" : "status"}>
      <h2 className={ui.cardTitle}>{judul}</h2>
      <p>{pesan}</p>
      {aksi ? (
        <Link className={buttonVariants({ variant: aksi.utama ? "default" : "outline" })} href={aksi.href}>
          {aksi.label}
        </Link>
      ) : null}
    </section>
  );
}
