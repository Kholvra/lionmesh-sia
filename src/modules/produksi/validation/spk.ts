import { z } from "zod";

import {
  desimalSchema,
  fieldErrors,
  idSchema,
  tanggalSchema,
  teksOpsionalSchema,
} from "./common.ts";

export const PESAN_TARGET = "Target jumlah harus lebih dari nol.";
export const PESAN_TANGGAL_TARGET =
  "Tanggal target selesai tidak boleh sebelum tanggal perintah dibuat.";

/** Input for PR-002 WO creation; number and status are owned by core/dokumen. */
export const spkCreateSchema = z
  .object({
    produkId: idSchema("Produk"),
    bomVersiId: idSchema("Versi BOM"),
    gudangId: idSchema("Gudang"),
    tanggalPerintah: tanggalSchema("Tanggal perintah"),
    tglTargetSelesai: tanggalSchema("Tanggal target selesai"),
    targetQty: desimalSchema({
      label: "Target jumlah",
      min: "positif",
      pesanMin: PESAN_TARGET,
    }),
    keterangan: teksOpsionalSchema("Keterangan"),
  })
  .superRefine((input, ctx) => {
    if (input.tglTargetSelesai < input.tanggalPerintah) {
      ctx.addIssue({
        code: "custom",
        path: ["tglTargetSelesai"],
        message: PESAN_TANGGAL_TARGET,
      });
    }
  });

export type SpkCreateInput = z.infer<typeof spkCreateSchema>;

/** PR-002 AC-13: only target, target date, and warehouse are editable. */
export const spkEditSchema = z.object({
  woId: idSchema("Perintah produksi"),
  versi: z.coerce.number().int().min(0, "Versi dokumen tidak valid."),
  tanggalPerintah: tanggalSchema("Tanggal perintah"),
  tglTargetSelesai: tanggalSchema("Tanggal target selesai"),
  gudangId: idSchema("Gudang"),
  targetQty: desimalSchema({
    label: "Target jumlah",
    min: "positif",
    pesanMin: PESAN_TARGET,
  }),
}).superRefine((input, ctx) => {
  if (input.tglTargetSelesai < input.tanggalPerintah) {
    ctx.addIssue({
      code: "custom",
      path: ["tglTargetSelesai"],
      message: PESAN_TANGGAL_TARGET,
    });
  }
});

export type SpkEditInput = z.infer<typeof spkEditSchema>;

export function parseSpkEditForm(formData: FormData): {
  input: SpkEditInput | null;
  fieldErrors: Record<string, string>;
} {
  const hasil = spkEditSchema.safeParse({
    woId: formData.get("wo_id"),
    versi: formData.get("versi"),
    tanggalPerintah: formData.get("tanggal_perintah"),
    tglTargetSelesai: formData.get("tgl_target_selesai"),
    gudangId: formData.get("gudang_id"),
    targetQty: formData.get("target_qty"),
  });

  if (hasil.success) return { input: hasil.data, fieldErrors: {} };
  return { input: null, fieldErrors: fieldErrors(hasil.error) };
}

export function parseSpkCreateForm(formData: FormData): {
  input: SpkCreateInput | null;
  fieldErrors: Record<string, string>;
} {
  const hasil = spkCreateSchema.safeParse({
    produkId: formData.get("produk_id"),
    bomVersiId: formData.get("bom_versi_id"),
    gudangId: formData.get("gudang_id"),
    tanggalPerintah: formData.get("tanggal_perintah"),
    tglTargetSelesai: formData.get("tgl_target_selesai"),
    targetQty: formData.get("target_qty"),
    keterangan: formData.get("keterangan"),
  });

  if (hasil.success) return { input: hasil.data, fieldErrors: {} };
  return { input: null, fieldErrors: fieldErrors(hasil.error) };
}
