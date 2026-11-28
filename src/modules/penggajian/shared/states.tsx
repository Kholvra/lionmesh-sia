import Link from "next/link";

import { submitButtonClassName } from "@/components/ui/submit-button";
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
        <Link className={submitButtonClassName({ variant: aksi.utama ? "primary" : "secondary" })} href={aksi.href}>
          {aksi.label}
        </Link>
      ) : null}
    </section>
  );
}
