import type { KetersediaanBarisInfo } from "./types";

type GudangRef = { id: string; kode: string; nama: string };

/**
 * Suggests the warehouse to preselect for one order line. Prefers a warehouse
 * whose available stock covers the remaining need, otherwise the largest
 * availability; ties break on code then id so the choice is deterministic.
 * Rows without stock anywhere keep an empty selection for the user to decide.
 */
export function pilihGudangAlokasi(
  baris: KetersediaanBarisInfo,
  gudangList: readonly GudangRef[],
): string {
  const kandidat = gudangList
    .map((gudang) => ({
      gudang,
      tersedia: baris.tersediaPerGudang[gudang.id]?.tersediaQty ?? 0,
    }))
    .filter((item) => item.tersedia > 0);

  if (kandidat.length === 0) return "";

  const menutupi = kandidat.filter(
    (item) => item.tersedia >= baris.qtySisaKebutuhan,
  );
  const pool = menutupi.length > 0 ? menutupi : kandidat;

  pool.sort(
    (a, b) =>
      b.tersedia - a.tersedia ||
      a.gudang.kode.localeCompare(b.gudang.kode) ||
      a.gudang.id.localeCompare(b.gudang.id),
  );

  return pool[0]?.gudang.id ?? "";
}
