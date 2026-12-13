const BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const ZONA_WAKTU = "Asia/Jakarta";

function offsetZonaMs(zona: string): number {
  const bagian = new Intl.DateTimeFormat("en-US", {
    timeZone: zona,
    timeZoneName: "longOffset",
  }).formatToParts(new Date());
  const nama = bagian.find((item) => item.type === "timeZoneName")?.value ?? "";
  const cocok = /^GMT([+-])(\d{2}):(\d{2})$/.exec(nama);
  if (!cocok) {
    throw new Error(`Zona waktu ${zona} tidak dikenal.`);
  }
  const menit = Number(cocok[2]) * 60 + Number(cocok[3]);
  return (cocok[1] === "-" ? -menit : menit) * 60_000;
}

const OFFSET_JAKARTA_MS = offsetZonaMs(ZONA_WAKTU);

function formatOffset(ms: number): string {
  const menit = Math.round(ms / 60_000);
  const tanda = menit < 0 ? "-" : "+";
  const nilai = Math.abs(menit);
  return `${tanda}${String(Math.floor(nilai / 60)).padStart(2, "0")}:${String(nilai % 60).padStart(2, "0")}`;
}

export function isoWaktuJakarta(waktuLokal: string): string {
  // `datetime-local` submits `YYYY-MM-DDTHH:MM` with no seconds while the core
  // time schema requires them. Complete the minute-only form and leave values
  // that already carry seconds exactly as they are.
  const waktu = /T\d{2}:\d{2}$/.test(waktuLokal) ? `${waktuLokal}:00` : waktuLokal;
  return `${waktu}${formatOffset(OFFSET_JAKARTA_MS)}`;
}

/** Today in the SIA time zone as the ISO `YYYY-MM-DD` the server actions expect. */
export function hariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_WAKTU }).format(
    new Date(),
  );
}

/** Hour/minute separator; the canonical choice is documented in design tokens §13. */
export type TimePunctuation = "." | ":";

export interface FormatWaktuOptions {
  /**
   * Defaults to `":"`, the canonical time separator (design tokens §13).
   * Pass `"."` only for legacy copy that still needs it.
   */
  readonly punctuation?: TimePunctuation;
}

interface BagianTanggal {
  hari: string;
  bulan: string;
  tahun: string;
  jam: string;
  menit: string;
}

function bagianTanggal(value: string | Date): BagianTanggal | null {
  const waktu = value instanceof Date ? value.getTime() : Date.parse(value);
  if (Number.isNaN(waktu)) return null;

  const tanggal = new Date(waktu + OFFSET_JAKARTA_MS);
  return {
    hari: String(tanggal.getUTCDate()).padStart(2, "0"),
    bulan: BULAN_SINGKAT[tanggal.getUTCMonth()] ?? "—",
    tahun: String(tanggal.getUTCFullYear()),
    jam: String(tanggal.getUTCHours()).padStart(2, "0"),
    menit: String(tanggal.getUTCMinutes()).padStart(2, "0"),
  };
}

export function formatTanggal(value: string | Date): string {
  const bagian = bagianTanggal(value);
  if (!bagian) return "—";
  return `${bagian.hari} ${bagian.bulan} ${bagian.tahun}`;
}

export function formatTanggalWaktu(
  value: string | Date,
  options: FormatWaktuOptions = {},
): string {
  const bagian = bagianTanggal(value);
  if (!bagian) return "—";
  const punctuation = options.punctuation ?? ":";
  return `${bagian.hari} ${bagian.bulan} ${bagian.tahun} ${bagian.jam}${punctuation}${bagian.menit}`;
}
