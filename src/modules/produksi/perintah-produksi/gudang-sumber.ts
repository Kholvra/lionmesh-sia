import type { KonteksProduksi } from "@/core/produksi";
import { getBomVersi } from "@/core/produksi";
import { listSaldoStok } from "@/core/inventory";
import { listGudang } from "@/core/master";
import { fail, ok, type Result } from "@/lib/result";
import { pilihGudangSumberBahan } from "@/modules/produksi/gudang-default";
import { hitungKebutuhanKg, parsePersenScrap } from "@/modules/produksi/kebutuhan-bahan";
import type { SpkCreateInput } from "@/modules/produksi/validation";

/**
 * The user never picks a warehouse when creating an SPK. The source warehouse
 * is derived from the first BOM component and the requested quantity, then
 * stored on the SPK for stock checks, material requests, and material issues.
 */
export async function tentukanGudangSumberBahan(
  ctx: KonteksProduksi,
  input: Pick<SpkCreateInput, "bomVersiId" | "targetQty">,
): Promise<Result<string>> {
  const [versi, gudang] = await Promise.all([
    getBomVersi(ctx.supabase, input.bomVersiId),
    listGudang(ctx.supabase, { aktif: true }),
  ]);
  if (!versi.ok) return versi;
  if (!versi.data) return fail("Versi BOM tidak ditemukan.");
  if (gudang.error) return fail(gudang.error);
  if (gudang.data.length === 0) {
    return fail("Belum ada gudang aktif untuk sumber bahan.");
  }

  const komponen = [...versi.data.komponen]
    .sort((a, b) => a.urutan - b.urutan)[0];
  if (!komponen) return fail("Versi BOM tidak memiliki komponen bahan.");

  const saldo = await listSaldoStok(ctx.supabase, {
    produkId: komponen.komponen_produk_id,
  });
  if (!saldo.ok) return saldo;

  const kebutuhanKg = hitungKebutuhanKg(
    Number(input.targetQty),
    Number(komponen.qty_per_unit),
    parsePersenScrap(versi.data.toleransi_scrap),
  );
  const gudangId = pilihGudangSumberBahan(gudang.data, saldo.data, kebutuhanKg);
  return gudangId
    ? ok(gudangId)
    : fail("Belum ada gudang aktif untuk sumber bahan.");
}
