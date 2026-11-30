import { EmptyState, ErrorState, PageHeader } from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { FakturForm } from "./components/faktur-form";
import { getTarifPpnUntukTanggal, listPengirimanSiapFaktur } from "./queries";
import type { PengirimanSiapFakturRef } from "./types";
import { PAGE_CLASS } from "./ui";

type FakturBaruScreenProps = {
  profile: Profile;
};

export async function FakturBaruScreen({ profile }: FakturBaruScreenProps) {
  const canIssue = cekIzin(profile.peran, "terbitkan_faktur");

  if (!canIssue) {
    return (
      <section aria-label="Buat faktur" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki izin untuk membuat faktur penjualan."
          variant="compact"
        />
      </section>
    );
  }

  let pengirimanList: PengirimanSiapFakturRef[];
  let tarifPpn: number | null;
  try {
    const supabase = createAdminClient();
    const today = new Date().toISOString().split("T")[0];
    [pengirimanList, tarifPpn] = await Promise.all([
      listPengirimanSiapFaktur(),
      getTarifPpnUntukTanggal(supabase, today),
    ]);
  } catch {
    return (
      <section aria-label="Buat faktur baru" className={PAGE_CLASS}>
        <ErrorState
          judul="Data pengiriman gagal dimuat"
          teks="Terjadi kendala saat menyiapkan formulir faktur. Silakan coba lagi nanti."
          variant="compact"
        />
      </section>
    );
  }

  return (
    <section aria-label="Buat faktur baru" className={PAGE_CLASS}>
      <PageHeader
        breadcrumb={["Siklus Pendapatan", "Faktur Penjualan", "Baru"]}
        description="Pilih surat jalan yang telah dikirim untuk menghitung DPP, PPN, dan menyiapkan draf faktur penjualan."
        title="Buat Faktur Penjualan"
      />

      {pengirimanList.length === 0 ? (
        <EmptyState
          judul="Belum ada pengiriman siap difakturkan"
          teks="Surat jalan yang telah dikirim dan belum difakturkan akan muncul di sini."
          variant="compact"
        />
      ) : null}

      <FakturForm
        pengirimanList={pengirimanList}
        tarifPpnDefault={tarifPpn ?? 0.11}
      />
    </section>
  );
}
