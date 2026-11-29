import { parseDecimal } from "../../../core/ledger/money.ts";

/**
 * PG-011 filter rules (Q-08, Q-09, Q-11, Q-13) and the PD-009 aging formula
 * (Q-03). ARCH-01 forbids importing the pendapatan module, so the formula is
 * reproduced here verbatim; unifying it into core remains recorded tech debt.
 */

export const STATUS_INVOICE_DIZINKAN = [
  "TERCATAT",
  "DIBAYAR_SEBAGIAN",
  "LUNAS",
] as const;
export type StatusInvoiceLaporan = (typeof STATUS_INVOICE_DIZINKAN)[number];

export interface AgingBucketSpec {
  key: string;
  label: string;
  minDays: number | null;
  maxDays: number | null;
}

export const AGING_BUCKETS: readonly AgingBucketSpec[] = [
  {
    key: "BELUM_JATUH_TEMPO",
    label: "Belum Jatuh Tempo",
    minDays: null,
    maxDays: 0,
  },
  { key: "1_30", label: "1–30 Hari", minDays: 1, maxDays: 30 },
  { key: "31_60", label: "31–60 Hari", minDays: 31, maxDays: 60 },
  { key: "61_90", label: "61–90 Hari", minDays: 61, maxDays: 90 },
  { key: "OVER_90", label: "> 90 Hari", minDays: 91, maxDays: null },
];

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function tanggalValid(tanggal: string): boolean {
  if (!POLA_TANGGAL.test(tanggal)) return false;
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return false;
  const uji = new Date(Date.UTC(tahun, bulan - 1, hari));
  return (
    uji.getUTCFullYear() === tahun &&
    uji.getUTCMonth() === bulan - 1 &&
    uji.getUTCDate() === hari
  );
}

export function hariIniIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

/** Q-08: a free range whose empty value defaults to the current month. */
export function rentangBulanBerjalan(hariIni = hariIniIso()): {
  dari: string;
  sampai: string;
} {
  const [tahun, bulan] = hariIni.slice(0, 10).split("-");
  const akhir = new Date(Date.UTC(Number(tahun), Number(bulan), 0)).getUTCDate();
  return {
    dari: `${tahun}-${bulan}-01`,
    sampai: `${tahun}-${bulan}-${String(akhir).padStart(2, "0")}`,
  };
}

export function validasiRentang(
  dari: string | undefined,
  sampai: string | undefined,
): string | null {
  const mulai = dari ?? "";
  const akhir = sampai ?? "";
  if (!mulai && !akhir) return null;
  if (!tanggalValid(mulai) || !tanggalValid(akhir)) {
    return "Format tanggal tidak valid. Gunakan YYYY-MM-DD.";
  }
  if (mulai > akhir) {
    return "Tanggal mulai tidak boleh melebihi tanggal akhir.";
  }
  return null;
}

export function validasiPerTanggal(
  tanggal: string | undefined,
  hariIni = hariIniIso(),
): string | null {
  const nilai = tanggal ?? "";
  if (!tanggalValid(nilai)) return "Pilih tanggal laporan.";
  if (nilai > hariIni.slice(0, 10)) {
    return "Tanggal laporan tidak boleh melebihi hari ini.";
  }
  return null;
}

export function validasiStatus(status: string | undefined): string | null {
  const nilai = status ?? "";
  if (nilai === "") return null;
  if (!(STATUS_INVOICE_DIZINKAN as readonly string[]).includes(nilai)) {
    return `Status tidak dikenal. Nilai yang diterima: ${STATUS_INVOICE_DIZINKAN.join(", ")}.`;
  }
  return null;
}

/** Q-04: LUNAS is opt-in; DIBATALKAN (and other statuses) never appear. */
export function statusesLaporan(status: string | undefined): readonly string[] {
  const nilai = status ?? "";
  if (nilai === "LUNAS") return STATUS_INVOICE_DIZINKAN;
  if (nilai === "TERCATAT" || nilai === "DIBAYAR_SEBAGIAN") return [nilai];
  return ["TERCATAT", "DIBAYAR_SEBAGIAN"];
}

export function besokIso(tanggal: string): string {
  const h = new Date(`${tanggal.slice(0, 10)}T00:00:00Z`);
  h.setUTCDate(h.getUTCDate() + 1);
  return h.toISOString().slice(0, 10);
}

/** PD-009 `hitungUmurDanBucket`, reproduced without changing its semantics. */
export function hitungUmurDanBucket(
  jatuhTempo: string,
  tanggalLaporan: string,
): { umurHari: number; bucket: AgingBucketSpec } {
  const pJt = jatuhTempo.slice(0, 10).split("-").map(Number);
  const pLap = tanggalLaporan.slice(0, 10).split("-").map(Number);
  const dtJt = Date.UTC(pJt[0], pJt[1] - 1, pJt[2]);
  const dtLap = Date.UTC(pLap[0], pLap[1] - 1, pLap[2]);

  const umurHari = Math.floor((dtLap - dtJt) / (1000 * 60 * 60 * 24));

  for (const b of AGING_BUCKETS) {
    const geMin = b.minDays === null || umurHari >= b.minDays;
    const leMax = b.maxDays === null || umurHari <= b.maxDays;
    if (geMin && leMax) return { umurHari, bucket: b };
  }

  return { umurHari, bucket: AGING_BUCKETS[0] };
}

/** Q-11: one payment row; comma-joined refs, truncated with a count. */
export function ringkasInvoiceRef(nomor: readonly string[], batas = 60): string {
  const daftar = nomor.filter((item) => item.length > 0);
  if (daftar.length === 0) return "—";
  const gabung = daftar.join(", ");
  if (gabung.length <= batas) return gabung;
  const awal = daftar.slice(0, 2).join(", ");
  const tersisa = daftar.length - 2;
  return tersisa > 0
    ? `${awal}, … (+${tersisa})`
    : `${awal.slice(0, Math.max(1, batas - 1))}…`;
}

const SKALA_QTY = BigInt(10_000);

/** Exact qty sum for one invoice (numeric(18,4)), with no floating point. */
export function jumlahQty(values: readonly string[]): string {
  let total = BigInt(0);
  for (const value of values) {
    const terkali = parseDecimal(value, {
      scale: 4,
      allowNegative: false,
      rejectExcessPrecision: true,
      maxWholeDigits: 14,
    });
    if (terkali === null) continue;
    total += terkali;
  }
  const bulat = total / SKALA_QTY;
  const pecahan = (total % SKALA_QTY).toString().padStart(4, "0").replace(/0+$/, "");
  return pecahan ? `${bulat}.${pecahan}` : bulat.toString();
}
