import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PesananForm } from "./components/pesanan-form";
import { getFormReferenceData } from "./queries";
import type { PesananDetail } from "./types";

type PesananBaruScreenProps = {
  profile: Profile;
  initialPesanan?: PesananDetail | null;
};

export async function PesananBaruScreen({
  profile,
  initialPesanan,
}: PesananBaruScreenProps) {
  const canCreate = cekIzin(profile.peran, "buat_pesanan");

  if (!canCreate) {
    return (
      <NoPermissionState
        judul="Akses ditolak"
        requiredRole="Penjualan"
        teks="Hanya peran Penjualan yang berwenang membuat atau mengubah draf pesanan. Hubungi administrator bila akses ini dibutuhkan."
      />
    );
  }

  const refData = await getFormReferenceData();
  const isEdit = Boolean(initialPesanan);

  return (
    <section
      aria-label="Formulir pesanan penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        breadcrumb={[
          "Siklus Pendapatan",
          "Pesanan Penjualan",
          isEdit ? `Ubah ${initialPesanan?.nomor}` : "Baru",
        ]}
        description="Pesanan baru disimpan sebagai draf sebelum diverifikasi dan dicek exposure batas kreditnya oleh Penjualan lain."
        title={isEdit ? `Ubah Pesanan ${initialPesanan?.nomor}` : "Buat Pesanan Penjualan"}
      />

      {refData.error || refData.tarifPpn === null ? (
        <ErrorState
          judul="Data pendukung pesanan gagal dimuat"
          teks={
            refData.error ??
            "Tarif PPN belum tersedia untuk tanggal hari ini."
          }
          variant="compact"
        />
      ) : refData.pelangganList.length === 0 || refData.produkList.length === 0 ? (
        <EmptyState
          judul="Data pendukung belum tersedia"
          teks="Pesanan memerlukan pelanggan aktif dan produk aktif. Lengkapi master pelanggan atau produk terlebih dahulu."
          variant="compact"
        />
      ) : (
        <PesananForm
          initialPesanan={initialPesanan}
          pelangganList={refData.pelangganList}
          produkList={refData.produkList}
          tarifPpnVersions={refData.tarifPpnVersions}
        />
      )}
    </section>
  );
}
