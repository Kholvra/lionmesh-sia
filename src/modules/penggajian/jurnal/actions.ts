"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { assertIzin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AksiState } from "@/modules/penggajian/karyawan/actions";
import { teks } from "@/modules/penggajian/shared/form";

const BASE = "/penggajian/laporan/jurnal";

/**
 * AC-09: Accounting corrects a payroll journal only by posting a reversal.
 * balik_jurnal_payroll leaves the original untouched and refuses a second reversal.
 */
export async function reverseJurnal(_state: AksiState, formData: FormData): Promise<AksiState> {
  const hasil = await assertIzin("jurnal_payroll");
  if (!hasil.ok) return { ok: false, message: "Hanya Accounting yang membalik jurnal payroll." };
  const jurnalId = teks(formData, "jurnalId");
  const periodeId = teks(formData, "periodeId");
  const alasan = teks(formData, "alasan");
  if (!alasan) return { ok: false, message: "Alasan jurnal pembalik wajib diisi.", fieldErrors: { alasan: "Alasan jurnal pembalik wajib diisi." } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("balik_jurnal_payroll", { p_jurnal_id: jurnalId, p_alasan: alasan });
  if (error) return { ok: false, message: error.message };
  revalidatePath(BASE);
  revalidatePath("/penggajian/laporan");
  redirect(`${BASE}?periode=${periodeId}&pesan=dibalik`);
}
