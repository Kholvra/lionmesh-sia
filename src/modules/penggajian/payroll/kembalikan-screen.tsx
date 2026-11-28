import { Suspense } from "react";

import { cekIzin } from "@/lib/auth";
import { LoadingState } from "@/components/ui/states";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { returnPayroll } from "@/modules/penggajian/payroll/persetujuan-actions";
import { PageHeader } from "@/components/ui/page-header";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { TidakBerwenang } from "@/modules/penggajian/shared/states";

async function Konten({ periodeId }: { periodeId: string }) {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "periksa_payroll") && !cekIzin(sesi.peran, "setujui_payroll")) {
    return <TidakBerwenang pesan="Draft dikembalikan oleh Accounting atau Direksi." />;
  }
  return (
    <FormAksi
      aksi={returnPayroll}
      batalHref={`/penggajian/payroll?periode=${periodeId}`}
      isian={[{ name: "alasan", label: "Alasan pengembalian", wajib: true, lebar: true }]}
      judul="Kembalikan draft payroll"
      kirimLabel="Kembalikan ke HR"
      tersembunyi={{ periodeId }}
    />
  );
}

export function KembalikanPayrollScreen({ periodeId }: { periodeId: string }) {
  return (
    <>
      <PageHeader
        back={{ href: `/penggajian/payroll?periode=${periodeId}`, label: "Draft payroll" }}
        description="Alasan wajib dan tampil bagi HR. Draft menjadi Revisi sampai HR menghitung ulang."
        breadcrumb={[{ label: "Siklus Penggajian", accent: true }, "GJ-005 Memeriksa dan menyetujui payroll"]}
        variant="page"
        title="Kembalikan draft payroll"
      />
      <Suspense fallback={<LoadingState judul="Memuat pengembalian payroll" teks="Form dan riwayat draft sedang disiapkan." variant="compact" />}>
        <Konten periodeId={periodeId} />
      </Suspense>
    </>
  );
}
