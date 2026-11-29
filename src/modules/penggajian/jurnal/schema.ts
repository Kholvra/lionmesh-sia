import { z } from "zod";

const periodeId = z
  .string()
  .uuid("Pilih periode payroll yang valid.")
  .transform((value) => value as string);

export const ajukanAkrualSchema = z.object({
  periodeId,
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").default(""),
});

export const jurnalPeriodeSchema = z.object({ periodeId });

export const balikJurnalSchema = z.object({
  jurnalId: z.string().uuid("Jurnal yang dibalik tidak valid."),
  alasan: z
    .string()
    .trim()
    .min(1, "Alasan koreksi wajib diisi.")
    .max(500, "Alasan koreksi maksimal 500 karakter."),
});

export const filterLaporanSchema = z.object({
  periodeId: periodeId.optional(),
  tab: z.enum(["payroll", "tkl"]).default("payroll"),
});

export type AjukanAkrualInput = z.infer<typeof ajukanAkrualSchema>;
export type BalikJurnalInput = z.infer<typeof balikJurnalSchema>;
export type FilterLaporanInput = z.infer<typeof filterLaporanSchema>;
