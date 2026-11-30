import Link from "next/link";

import { cekIzin, type Peran } from "@/lib/auth";
import { approvePayroll, checkPayroll } from "@/modules/penggajian/payroll/persetujuan-actions";
import type { DraftView } from "@/modules/penggajian/payroll/queries";
import { terkunci } from "@/modules/penggajian/payroll/status";
import { Notice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";

/** Accounting checks a calculated draft; Direksi approves a checked one; both may return it with a reason. */
export function PanelPersetujuan({ draft, peran }: { draft: DraftView; peran: Peran | null }) {
  const bisaPeriksa = cekIzin(peran, "periksa_payroll");
  const bisaSetujui = cekIzin(peran, "setujui_payroll");
  const kembali = (label: string) => (
    <Link className={buttonVariants({ variant: "destructive-outline" })} href={`/penggajian/payroll/${draft.periodeId}/kembalikan`}>{label}</Link>
  );
  if (bisaPeriksa && draft.status === "DIPERIKSA") {
    return <div className={ui.formActions}>{kembali("Kembalikan ke HR")}</div>;
  }
  if (bisaSetujui && draft.status === "DIPERIKSA") {
    return (
      <div className={ui.formActions}>
        <FormAksi
          aksi={approvePayroll}
          isian={[]}
          kirimLabel="Setujui payroll"
          konfirmasi={{ judul: "Setujui dan kunci payroll?", pesan: "Draft dikunci dan jurnal akrual dibuat. Tidak ada buka kunci; koreksi hanya lewat jurnal pembalik.", ya: "Ya, setujui", destructive: false }}
          tersembunyi={{ periodeId: draft.periodeId }}
        />
        {kembali("Kembalikan dengan alasan")}
      </div>
    );
  }

  return null;
}

export function TombolVerifikasiPayroll({ draft, peran }: { draft: DraftView; peran: Peran | null }) {
  if (!cekIzin(peran, "periksa_payroll") || draft.status !== "DRAFT_TERHITUNG") return null;
  return <FormAksi aksi={checkPayroll} isian={[]} kirimLabel="Verifikasi & teruskan" tersembunyi={{ periodeId: draft.periodeId }} />;
}

export function StatusPersetujuan({ draft, peran }: { draft: DraftView; peran: Peran | null }) {
  if (terkunci(draft.status)) return <Notice title="Draft disetujui dan dikunci" tone="success"><p>Tidak ada aksi buka kunci. Koreksi hanya lewat jurnal pembalik di pembukuan gaji.</p></Notice>;
  if (cekIzin(peran, "setujui_payroll") && draft.status === "DRAFT_TERHITUNG") return <Notice title="Menunggu pemeriksaan Accounting" tone="info"><p>Persetujuan Direksi baru bisa setelah draft diperiksa.</p></Notice>;
  return null;
}
