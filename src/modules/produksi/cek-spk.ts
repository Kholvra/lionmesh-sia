import { muatSpkList } from "@/modules/produksi/queries";

/**
 * Server-side existence check for the four `[nomorSpk]` routes.
 * Query failures stay visible in the screen; only a definitive miss becomes 404.
 */
export async function spkDitemukan(nomorSpk: string): Promise<boolean> {
  const hasil = await muatSpkList();
  if (!hasil.ok) return true;
  return hasil.data.some(
    (item) => item.nomorSpk.toLowerCase() === nomorSpk.toLowerCase(),
  );
}
