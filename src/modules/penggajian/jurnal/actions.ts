"use server";

import { revalidatePath } from "next/cache";

import type { AksiState } from "@/modules/penggajian/karyawan/actions";
import { teks } from "@/modules/penggajian/shared/form";
import { balikJurnal, tandaiDiposting, ulangJurnalPembayaran } from "@/modules/penggajian/jurnal/service";

function segarkan(): void {
  revalidatePath("/penggajian/jurnal");
  revalidatePath("/penggajian/laporan");
  revalidatePath("/penggajian/payroll");
  revalidatePath("/penggajian/pembayaran");
}

export async function balikJurnalPayroll(
  _state: AksiState,
  formData: FormData,
): Promise<AksiState> {
  const hasil = await balikJurnal(teks(formData, "jurnalId"), teks(formData, "alasan"));
  segarkan();
  return hasil.ok ? { ok: true, data: { id: hasil.data.jurnalId } } : hasil;
}

export async function ulangJurnalPembayaranAction(
  _state: AksiState,
  formData: FormData,
): Promise<AksiState> {
  const hasil = await ulangJurnalPembayaran(teks(formData, "periodeId"));
  if (hasil.ok) {
    const status = await tandaiDiposting(teks(formData, "periodeId"));
    segarkan();
    return status.ok
      ? { ok: true, data: { id: `${hasil.data.jumlah}` } }
      : { ok: false, message: status.message };
  }
  segarkan();
  return { ok: false, message: hasil.message };
}

export async function tandaiDipostingAction(
  _state: AksiState,
  formData: FormData,
): Promise<AksiState> {
  const hasil = await tandaiDiposting(teks(formData, "periodeId"));
  segarkan();
  return hasil.ok ? { ok: true, data: { id: hasil.data.status } } : hasil;
}
