import { Suspense } from "react";

import { LoadingState } from "@/components/ui/states";
import { returnPayroll } from "@/modules/penggajian/payroll/persetujuan-actions";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";

async function Konten({ periodeId }: { periodeId: string }) {
  return (
    <FormAksi
      aksi={returnPayroll}
      batalHref={`/penggajian/payroll?periode=${periodeId}`}
      konfirmasi={{ judul: "Kembalikan draft ke HR?", pesan: "Draft menjadi Revisi sampai HR menghitung ulang. Alasan pengembalian tampil bagi HR.", ya: "Ya, kembalikan" }}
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
