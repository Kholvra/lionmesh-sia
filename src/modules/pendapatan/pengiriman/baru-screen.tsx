import { cekIzin } from "@/lib/auth/permissions";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import type { Profile } from "@/lib/auth/types";
import { PengirimanForm } from "./components/pengiriman-form";
import styles from "./pengiriman.module.css";
import { listPesananSiapKirim } from "./queries";

type PengirimanBaruScreenProps = {
  profile: Profile;
};

export async function PengirimanBaruScreen({
  profile,
}: PengirimanBaruScreenProps) {
  const canCreate = cekIzin(profile.peran, "buat_pengiriman");

  if (!canCreate) {
    return (
      <NoPermissionState
        requiredRole="Gudang atau Pengiriman"
        teks="Hanya peran Gudang atau Pengiriman yang berwenang membuat surat jalan."
      />
    );
  }

  const pesananList = await listPesananSiapKirim();

  return (
    <section aria-label="Buat pengiriman baru" className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.breadcrumb}>
            Siklus Pendapatan / Pengiriman & Surat Jalan / Baru
          </p>
          <h1 className={styles.title}>Buat Pengiriman & Surat Jalan</h1>
          <p className={styles.description}>
            Pilih pesanan berstatus Siap Kirim atau Terkirim Sebagian untuk
            menyiapkan draf surat jalan.
          </p>
        </div>
      </header>

      <PengirimanForm pesananList={pesananList} />
    </section>
  );
}
