import { cekIzin } from "@/lib/auth";
import type { SesiPenggajian } from "@/modules/penggajian/akun/akun";

/*
 * GJ-004 "Siapa boleh melihat" (P-13): HR and Accounting see every component,
 * Finance sees the net per employee for transfers, Direksi only the totals.
 * The read matrix is expressed with the domain actions in MATRIKS_IZIN.
 */
export type AksesPayroll = { ringkasan: boolean; neto: boolean; rincian: boolean; hitung: boolean };

export function aksesPayroll(sesi: SesiPenggajian): AksesPayroll {
  const p = sesi.peran;
  // Salary/PTKP access is HR + Accounting; identity alone would also admit Finance.
  const rincian = cekIzin(p, "baca_gaji_ptkp_karyawan");
  // Finance reads net amounts for transfers, HR and Accounting for checks.
  const neto = cekIzin(p, "baca_data_karyawan");
  // Direksi sees totals through the payroll report action, not employee data.
  return {
    ringkasan: neto || cekIzin(p, "lihat_laporan_payroll"),
    neto,
    rincian,
    hitung: cekIzin(p, "hitung_payroll"),
  };
}
