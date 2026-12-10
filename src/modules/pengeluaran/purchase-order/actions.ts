"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  batalkanPurchaseOrder,
  catatKonfirmasiPo,
  getPengadaanExecutionContext,
  getTarifPpn,
  terbitkanPurchaseOrder,
} from "@/core/pengadaan";
import { cekIzin } from "@/lib/auth/permissions";
import type { Result } from "@/lib/result";
import { PATH_PO } from "./constants";
import type { PoActionState } from "./form-state";
import {
  parseKonfirmasiPo,
  parsePembatalanPo,
  parseTanggalPo,
  parseTerbitkanPo,
} from "./schema";

const PESAN_SESI = "Sesi Anda sudah berakhir. Silakan masuk lagi.";
const PESAN_IZIN = "Anda tidak berwenang menerbitkan atau membatalkan purchase order";
const PESAN_IZIN_TARIF = "Anda tidak berwenang melihat tarif PPN";

export async function terbitkanPoAction(
  prevState: PoActionState,
  formData: FormData,
): Promise<PoActionState> {
  void prevState;
  const context = await getPengadaanExecutionContext();
  if (!context.ok) return { status: "error", message: PESAN_SESI };
  if (!cekIzin(context.data.peran, "pilih_pemasok_po")) {
    return { status: "error", message: PESAN_IZIN };
  }

  const parsed = parseTerbitkanPo(formData);
  if (!parsed.input) {
    return { status: "error", message: parsed.message ?? "Data purchase order tidak valid." };
  }

  const hasil = await terbitkanPurchaseOrder(context.data.supabase, {
    permintaanId: parsed.input.permintaanId,
    versi: parsed.input.versi,
    tanggal: parsed.input.tanggal,
    baris: parsed.input.baris.map((row) => ({ itemId: row.itemId, qty: row.qty })),
    actorId: context.data.actorId,
  });
  if (!hasil.ok) return { status: "error", message: hasil.message };

  revalidatePath(PATH_PO);
  // Land on the new PO instead of leaving the form on screen; the success
  // notice sits above the date field and is easy to miss from the button.
  redirect(`${PATH_PO}?po=${hasil.data.dokumen.id}`);
}

export async function batalkanPoAction(
  prevState: PoActionState,
  formData: FormData,
): Promise<PoActionState> {
  void prevState;
  const context = await getPengadaanExecutionContext();
  if (!context.ok) return { status: "error", message: PESAN_SESI };
  if (!cekIzin(context.data.peran, "pilih_pemasok_po")) {
    return { status: "error", message: PESAN_IZIN };
  }

  const parsed = parsePembatalanPo(formData);
  if (!parsed.input) {
    return { status: "error", message: parsed.message ?? "Data pembatalan tidak valid." };
  }

  const hasil = await batalkanPurchaseOrder(context.data.supabase, {
    dokumenId: parsed.input.dokumenId,
    versi: parsed.input.versi,
    alasan: parsed.input.alasan,
    actorId: context.data.actorId,
  });
  if (!hasil.ok) return { status: "error", message: hasil.message };

  revalidatePath(PATH_PO);
  return { status: "success", message: "PO dan permintaan dibatalkan." };
}

export async function catatKonfirmasiAction(
  prevState: PoActionState,
  formData: FormData,
): Promise<PoActionState> {
  void prevState;
  const context = await getPengadaanExecutionContext();
  if (!context.ok) return { status: "error", message: PESAN_SESI };
  if (!cekIzin(context.data.peran, "pilih_pemasok_po")) {
    return { status: "error", message: PESAN_IZIN };
  }

  const parsed = parseKonfirmasiPo(formData);
  if (!parsed.input) {
    return { status: "error", message: parsed.message ?? "Data konfirmasi tidak valid." };
  }

  const hasil = await catatKonfirmasiPo(context.data.supabase, {
    dokumenId: parsed.input.dokumenId,
    catatan: parsed.input.catatan,
    actorId: context.data.actorId,
  });
  if (!hasil.ok) return { status: "error", message: hasil.message };

  revalidatePath(PATH_PO);
  return { status: "success", message: "Konfirmasi pemasok tersimpan." };
}

/**
 * Resolves the PPN rate for a date the user picked in the PO form. The rate is
 * versioned by date, so the client cannot derive it from the rate loaded for
 * today; without this call the printed total and the stored tax disagree.
 */
export async function ambilTarifPpnAction(
  tanggal: string,
): Promise<Result<string | null>> {
  const context = await getPengadaanExecutionContext();
  if (!context.ok) return { ok: false, message: PESAN_SESI };
  if (!cekIzin(context.data.peran, "pilih_pemasok_po")) {
    return { ok: false, message: PESAN_IZIN_TARIF };
  }

  const parsed = parseTanggalPo(tanggal);
  if (!parsed.tanggal) {
    return { ok: false, message: parsed.message ?? "Tanggal PO tidak valid." };
  }

  const hasil = await getTarifPpn(context.data.supabase, parsed.tanggal);
  if (!hasil.ok) return { ok: false, message: hasil.message };
  return { ok: true, data: hasil.data };
}
