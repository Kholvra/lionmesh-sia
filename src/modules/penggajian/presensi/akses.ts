import { cekIzin } from "@/lib/auth/permissions";
import type { SesiPenggajian } from "@/modules/penggajian/akun/akun";

/*
 * Readers from GJ-002 "Siapa boleh melihat" (P-08): HR reads everyone and a
 * linked Karyawan reads only their own rows. The database enforces the same
 * split (presensi_aman, lembur_aman); these flags only decide which screen to
 * show. HR-wide reads follow the HR-only `rekap_presensi` permission; there is
 * no permission action for the linked-Karyawan self view, so that composite
 * still checks the role and the linked employee id.
 */
export type AksesPresensi = {
  bolehMembaca: boolean;
  bolehCatatAtasNama: boolean;
  bolehAjukanLembur: boolean;
  mandiri: boolean;
};

export function aksesPresensi(sesi: SesiPenggajian): AksesPresensi {
  const hr = cekIzin(sesi.peran, "rekap_presensi");
  const mandiri = sesi.peran === "Karyawan" && sesi.karyawanId !== null;
  return {
    bolehMembaca: hr || mandiri,
    bolehCatatAtasNama: hr && cekIzin(sesi.peran, "catat_presensi_mandiri"),
    bolehAjukanLembur: (hr || mandiri) && cekIzin(sesi.peran, "ajukan_lembur_mandiri"),
    mandiri,
  };
}
