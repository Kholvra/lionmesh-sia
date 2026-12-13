interface PrRingkas {
  dokumenId: string;
  woId: string | null;
}

interface PoRingkas {
  dokumenId: string;
  permintaanId: string;
}

interface PenerimaanRingkas {
  poId: string;
  status: string;
}

/**
 * TERIMA_BAHAN is allowed only when a receipt linked to this WO's PR/PO chain
 * has passed QC. The transition itself stays the same registry entry.
 */
export function adaPenerimaanQcLulus(
  prs: readonly PrRingkas[],
  pos: readonly PoRingkas[],
  penerimaan: readonly PenerimaanRingkas[],
  woId: string,
): boolean {
  const prIds = new Set(
    prs.filter((item) => item.woId === woId).map((item) => item.dokumenId),
  );
  if (prIds.size === 0) return false;
  const poIds = new Set(
    pos
      .filter((item) => prIds.has(item.permintaanId))
      .map((item) => item.dokumenId),
  );
  if (poIds.size === 0) return false;
  return penerimaan.some(
    (item) => poIds.has(item.poId) && item.status === "QC_LULUS",
  );
}
