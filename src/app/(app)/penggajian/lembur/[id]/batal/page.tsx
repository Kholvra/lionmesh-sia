import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { BatalLemburScreen } from "@/modules/penggajian/presensi/lembur-screens";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default async function BatalLemburPage({ params }: Props) {
  const { id } = await params;
  await sesiPenggajian();
  return <BatalLemburScreen id={id} />;
}
