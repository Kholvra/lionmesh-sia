/*
 * Money arithmetic for the payroll reports. Amounts arrive from the database
 * as decimal text ("3000578.00") and are summed as bigint cents, never as a
 * JavaScript number (ISSUE-001 F13).
 */

/** "3000578.00" or "-12" → cents. Rejects anything that is not a plain decimal. */
export function dariDesimal(nilai: string): bigint {
  const cocok = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(nilai.trim());
  if (!cocok) throw new Error(`Nominal tidak valid: ${nilai}`);
  const sen = BigInt(`${cocok[2]}${(cocok[3] ?? "").padEnd(2, "0")}`);
  return cocok[1] === "-" ? -sen : sen;
}

export function jumlahkan(nilai: readonly string[]): bigint {
  return nilai.reduce((total, n) => total + dariDesimal(n), BigInt(0));
}

export type BarisLedger = { akunPeran: string; debit: bigint; kredit: bigint; debitAkrual: bigint; kreditAkrual: bigint };

export function cariLedger(ledger: readonly BarisLedger[], peran: string): BarisLedger {
  return ledger.find((l) => l.akunPeran === peran) ?? { akunPeran: peran, debit: BigInt(0), kredit: BigInt(0), debitAkrual: BigInt(0), kreditAkrual: BigInt(0) };
}

export type Rekonsiliasi = {
  bebanLedger: bigint;
  bebanRincian: bigint;
  tklLedger: bigint;
  tklRincian: bigint;
  cocok: boolean;
};

/**
 * AC-07, AC-08: the per department and type breakdown comes from the approved
 * draft, the totals from the general ledger. They must agree; the screen shows
 * both and says so.
 */
export function rekonsiliasi(
  ledger: readonly BarisLedger[],
  rincian: readonly { tipe: string; beban: string }[],
): Rekonsiliasi {
  const tklLedger = cariLedger(ledger, "tenaga_kerja_langsung").debitAkrual;
  const adminLedger = cariLedger(ledger, "beban_gaji_admin").debitAkrual;
  const tklRincian = jumlahkan(rincian.filter((r) => r.tipe === "PRODUKSI").map((r) => r.beban));
  const adminRincian = jumlahkan(rincian.filter((r) => r.tipe === "NON_PRODUKSI").map((r) => r.beban));
  const bebanLedger = tklLedger + adminLedger;
  const bebanRincian = tklRincian + adminRincian;
  return { bebanLedger, bebanRincian, tklLedger, tklRincian, cocok: bebanLedger === bebanRincian && tklLedger === tklRincian };
}
