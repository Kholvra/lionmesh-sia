import { z } from "zod";

import { pindahStatusDokumen } from "@/core/dokumen/service";
import { postJournal as postJournalLedger, reverseJournal } from "@/core/ledger/service";
import type { AksiDomain } from "@/lib/auth/permissions";
import { parseRpcResult } from "@/lib/parse-rpc-result";
import { fail, ok, type Result } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { withAdminAction } from "@/lib/with-admin-action";
import { PICU_JURNAL, SUMBER_JURNAL } from "@/modules/penggajian/jurnal/konstanta";
import {
  bacaDataAkrual,
  bacaPercobaanBerhasil,
  bacaPeriode,
  sumberSudahDijurnal,
} from "@/modules/penggajian/jurnal/queries";
import { susunBarisAkrual, susunBarisPembayaran } from "@/modules/penggajian/jurnal/rules";
import { sumberNomorPembayaran } from "@/modules/penggajian/jurnal/sumber";
import { ajukanAkrualSchema, balikJurnalSchema, jurnalPeriodeSchema } from "@/modules/penggajian/jurnal/schema";

export type HasilPosting = { jurnalId: string; sumberNomor: string };

const hasilJurnalSchema = z.object({
  jurnal_id: z.string(),
  total_debit: z.string(),
  total_kredit: z.string(),
});

function tanggalJakarta(waktu: string | Date): string {
  const instan = typeof waktu === "string" ? new Date(waktu) : waktu;
  if (Number.isNaN(instan.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instan);
}

/** Approve and post one balanced accrual in the same database transaction. */
export async function ajukanAkrual(
  periodeId: string,
  catatan: string,
): Promise<Result<HasilPosting>> {
  const input = ajukanAkrualSchema.safeParse({ periodeId, catatan });
  if (!input.success) return fail(input.error.issues[0]?.message ?? "Data persetujuan tidak valid.");

  return withAdminAction({ service: "jurnal", assertAksi: "setujui_payroll" }, async ({ getAdmin }) => {
    const admin = getAdmin();
    if (!admin.ok) return admin;
    const data = await bacaDataAkrual(admin.data, input.data.periodeId);
    if (!data) return fail("Draft payroll tidak ditemukan.");
    if (data.periode.status !== "DIPERIKSA") {
      return fail(`Persetujuan ditolak: payroll berstatus ${data.periode.status}, bukan Diperiksa Accounting.`);
    }
    const baris = susunBarisAkrual(data.baris);
    if (!baris.ok) return fail(baris.message);

    // The RPC checks Direksi through auth.uid() and records that user as the
    // journal actor, so it runs on the signed-in session, not the admin client.
    const supabase = await createClient();
    const { data: hasil, error } = await supabase.rpc("gj007_akrual_payroll", {
      p_periode_gaji_id: input.data.periodeId,
      p_catatan: input.data.catatan || "Disetujui dan dikunci",
      p_baris: baris.data.map((b) => ({ akun_peran: b.akunPeran, debit: b.debit, kredit: b.kredit })),
    });
    if (error) return fail(error.message);
    const jurnal = parseRpcResult(hasilJurnalSchema, hasil, "Respons jurnal akrual tidak valid.");
    if (!jurnal.ok) return fail(jurnal.message);
    return ok({ jurnalId: jurnal.data.jurnal_id, sumberNomor: data.periode.nomor });
  });
}

/** PRE-05/PRE-04: one journal per successful attempt, never before payment. */
async function postingPembayaran(
  periodeId: string,
  aksi: AksiDomain,
): Promise<Result<{ jumlah: number }>> {
  const input = jurnalPeriodeSchema.safeParse({ periodeId });
  if (!input.success) return fail(input.error.issues[0]?.message ?? "Periode tidak valid.");

  return withAdminAction({ service: "jurnal", assertAksi: aksi }, async ({ actorId, getAdmin }) => {
    const admin = getAdmin();
    if (!admin.ok) return admin;
    const percobaan = await bacaPercobaanBerhasil(admin.data, input.data.periodeId);
    const periode = await bacaPeriode(admin.data, input.data.periodeId);
    if (!periode) return fail("Periode payroll tidak ditemukan.");
    const sudah = await sumberSudahDijurnal(
      admin.data,
      SUMBER_JURNAL.pembayaran,
      percobaan.map((p) => p.id),
    );
    let jumlah = 0;
    for (const p of percobaan) {
      if (sudah.has(p.id)) continue;
      // Diagnostics use the same readable reference the journal will store, so a
      // blank teller reference never leaves an empty "()" in the message.
      const nomorSumber = sumberNomorPembayaran(p.referensi, periode.nomor);
      const baris = susunBarisPembayaran(p.nominal);
      if (!baris.ok) return fail(`${baris.message} (${nomorSumber})`);
      const tanggal = tanggalJakarta(p.pada);
      if (!tanggal) return fail(`Tanggal transfer ${nomorSumber} tidak valid.`);
      const hasil = await postJournalLedger(admin.data, {
        tanggal,
        sumberTipe: SUMBER_JURNAL.pembayaran,
        sumberId: p.id,
        sumberNomor: nomorSumber,
        sumberPemicu: p.ulang ? PICU_JURNAL.ulang : PICU_JURNAL.bayar,
        baris: baris.data,
        actorId,
      });
      if (!hasil.ok) return fail(hasil.message);
      jumlah += 1;
    }
    return ok({ jumlah });
  });
}

/** Called by GJ-006 after a successful batch or retry; safe to repeat. */
export function jurnalPembayaranSetelahTransfer(
  periodeId: string,
): Promise<Result<{ jumlah: number }>> {
  return postingPembayaran(periodeId, "bayar_gaji");
}

/** Accounting may repair an interrupted payment journal without repeating the transfer. */
export function ulangJurnalPembayaran(
  periodeId: string,
): Promise<Result<{ jumlah: number }>> {
  return postingPembayaran(periodeId, "jurnal_payroll");
}

/** D-60(a): move DIBAYAR → DIPOSTING only when every payment journal exists. */
export async function tandaiDiposting(
  periodeId: string,
  aksi: AksiDomain = "jurnal_payroll",
): Promise<Result<{ status: string }>> {
  return withAdminAction({ service: "dokumen", assertAksi: aksi }, async ({ actorId, getAdmin }) => {
    const admin = getAdmin();
    if (!admin.ok) return admin;
    const periode = await bacaPeriode(admin.data, periodeId);
    if (!periode) return fail("Periode payroll tidak ditemukan.");
    if (periode.status !== "DIBAYAR") {
      return ok({ status: periode.status });
    }
    const percobaan = await bacaPercobaanBerhasil(admin.data, periodeId);
    const sudah = await sumberSudahDijurnal(
      admin.data,
      SUMBER_JURNAL.pembayaran,
      percobaan.map((p) => p.id),
    );
    if (percobaan.length === 0 || percobaan.some((p) => !sudah.has(p.id))) {
      return fail("Belum semua jurnal pembayaran tersedia; status DIPOSTING ditunda.");
    }
    const hasil = await pindahStatusDokumen(admin.data, {
      dokumenId: periode.dokumenId,
      versi: periode.versi,
      statusTujuan: "DIPOSTING",
      aksi: "POSTING",
      actorId,
      alasan: "Jurnal akrual dan seluruh jurnal pembayaran sudah dibuat",
    });
    if (!hasil.ok) return fail(hasil.message);
    return ok({ status: "DIPOSTING" });
  });
}

/** D-35/D-43: corrections are new reversing journals; the original is untouched. */
export async function balikJurnal(
  jurnalId: string,
  alasan: string,
): Promise<Result<HasilPosting>> {
  const input = balikJurnalSchema.safeParse({ jurnalId, alasan });
  if (!input.success) return fail(input.error.issues[0]?.message ?? "Data koreksi tidak valid.");

  return withAdminAction({ service: "jurnal", assertAksi: "jurnal_payroll" }, async ({ actorId, getAdmin }) => {
    const admin = getAdmin();
    if (!admin.ok) return admin;
    const { data: jurnal, error } = await admin.data
      .from("jurnal")
      .select("id, sumber_tipe, sumber_nomor")
      .eq("id", input.data.jurnalId)
      .maybeSingle<{ id: string; sumber_tipe: string; sumber_nomor: string }>();
    if (error) return fail(error.message);
    if (!jurnal) return fail("Jurnal tidak ditemukan.");
    if (jurnal.sumber_tipe !== SUMBER_JURNAL.akrual && jurnal.sumber_tipe !== SUMBER_JURNAL.pembayaran) {
      return fail("Hanya jurnal payroll yang bisa dikoreksi dari layar ini.");
    }

    const hasil = await reverseJournal(admin.data, {
      jurnalId: jurnal.id,
      tanggal: tanggalJakarta(new Date()),
      sumberId: crypto.randomUUID(),
      sumberNomor: `${jurnal.sumber_nomor}-KOREKSI`,
      sumberPemicu: `${PICU_JURNAL.koreksi}: ${input.data.alasan}`,
      actorId,
    });
    if (!hasil.ok) return fail(hasil.message);
    return ok({ jurnalId: hasil.data.jurnalId, sumberNomor: jurnal.sumber_nomor });
  });
}
