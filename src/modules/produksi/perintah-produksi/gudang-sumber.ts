import type { KonteksProduksi } from "@/core/produksi";
import { getBomVersi } from "@/core/produksi";
import { listSaldoStok } from "@/core/inventory";
import { listGudang, listProdukRingkas } from "@/core/master";
import { fail, ok, type Result } from "@/lib/result";
import { pilihGudangSumberBahan, type SaldoGudang } from "@/modules/produksi/gudang-default";
import { hitungKebutuhanKg, parsePersenScrap } from "@/modules/produksi/kebutuhan-bahan";
import { konversiStokTeksKeTon } from "@/modules/produksi/satuan-stok";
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

  const [saldo, produk] = await Promise.all([
    listSaldoStok(ctx.supabase, {
      produkId: komponen.komponen_produk_id,
    }),
    // Actions run with the admin client, where produk_master (filtered by
    // is_active_staff) is empty. Read the base product rows instead.
    listProdukRingkas(ctx.supabase),
  ]);
  if (!saldo.ok) return saldo;
  if (produk.error) return fail(produk.error);
  const komponenProduk = produk.data.find(
    (item) => item.id === komponen.komponen_produk_id,
  );
  if (!komponenProduk) return fail("Produk komponen tidak ditemukan.");

  const saldoTon: SaldoGudang[] = [];
  for (const item of saldo.data) {
    const qtyTon = konversiStokTeksKeTon(
      item.qty,
      komponenProduk.satuan_dasar_kode,
    );
    if (qtyTon === null) {
      return fail("Satuan dasar komponen belum didukung untuk kebutuhan bahan.");
    }
    saldoTon.push({ gudang_id: item.gudang_id, qtyTon });
  }

  const kebutuhanKg = hitungKebutuhanKg(
    Number(input.targetQty),
    Number(komponen.qty_per_unit),
    parsePersenScrap(versi.data.toleransi_scrap),
  );
  const gudangId = pilihGudangSumberBahan(
    gudang.data,
    saldoTon,
    kebutuhanKg === null ? null : kebutuhanKg / 1000,
  );
  return gudangId
    ? ok(gudangId)
    : fail("Belum ada gudang aktif untuk sumber bahan.");
}
