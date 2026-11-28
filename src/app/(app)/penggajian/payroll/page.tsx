import { PayrollScreen } from "@/modules/penggajian/payroll/payroll-screen";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPayroll } from "@/modules/penggajian/payroll/akses";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; pesan?: string }> };

export default async function PayrollPage({ searchParams }: Props) {
  const { periode, pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!aksesPayroll(sesi).ringkasan) {
    forbidden();
  }
  return <PayrollScreen periodeId={periode} pesan={pesan} />;
}
