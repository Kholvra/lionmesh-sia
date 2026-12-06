export const PATH_PERMINTAAN = "/pengeluaran/permintaan";
export const PATH_PERMINTAAN_BARU = `${PATH_PERMINTAAN}/baru`;

export function pathPermintaan(id: string): string {
  return `${PATH_PERMINTAAN}/${encodeURIComponent(id)}`;
}
