import { cekIzin } from "@/lib/auth/permissions";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { ErrorState } from "@/components/ui/states";
import { listTarifPpn, tarifUntukTanggal } from "@/core/pajak";
import { hariIniJakarta } from "@/lib/format/date";
import type { Profile } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { FakturForm } from "./components/faktur-form";
import styles from "./faktur.module.css";
import { listPengirimanSiapFaktur } from "./queries";

type FakturBaruScreenProps = {
  profile: Profile;
};

export async function FakturBaruScreen({ profile }: FakturBaruScreenProps) {
  const canIssue = cekIzin(profile.peran, "terbitkan_faktur");

  if (!canIssue) {
    return (
      <NoPermissionState
        requiredRole="Accounting"
        teks="Anda tidak berwenang menerbitkan faktur. Hanya peran Accounting yang memiliki akses ini."
      />
    );
  }

  const supabase = createAdminClient();
  const today = hariIniJakarta();
  const [pengirimanList, tarifRes] = await Promise.all([
    listPengirimanSiapFaktur(),
    supabase ? listTarifPpn(supabase) : Promise.resolve(null),
  ]);
  const versiTarif = tarifRes?.ok ? tarifRes.data : [];
  const tarifPpn = tarifUntukTanggal(versiTarif, today);
  const tarifError =
    tarifRes && !tarifRes.ok
      ? tarifRes.message
      : `Tarif PPN belum tersedia untuk tanggal ${today}.`;

  return (
    <section aria-label="Buat faktur baru" className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.breadcrumb}>
            Siklus Pendapatan / Faktur Penjualan / Baru
          </p>
          <h1 className={styles.title}>Buat Faktur Penjualan</h1>
          <p className={styles.description}>
            Pilih surat jalan yang telah dikirim untuk menghitung DPP, PPN, dan
            menyiapkan draf faktur penjualan.
          </p>
        </div>
      </header>

      {tarifPpn === null ? (
        <ErrorState
          judul="Tarif PPN belum tersedia"
          teks={tarifError}
          variant="compact"
        />
      ) : (
        <FakturForm
          pengirimanList={pengirimanList}
          tarifPpnVersions={versiTarif}
        />
      )}
    </section>
  );
}
