import { StatusBadge } from "@/components/ui";
import type { StatusOption } from "@/components/ui";
import { formatRupiah } from "@/lib/format/money";
import { rentangPeriode, sudahTervalidasi } from "@/modules/penggajian/periode/rules";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { DraftView } from "@/modules/penggajian/payroll/queries";
import { labelDraft } from "@/modules/penggajian/payroll/status";
import { ui } from "@/modules/penggajian/ui/kelas";

type HasilPemeriksaan = "sesuai" | "periksa" | "belum";

const HASIL: readonly StatusOption[] = [
  { value: "sesuai", label: "Sesuai", tone: "success" },
  { value: "periksa", label: "Perlu diperiksa", tone: "danger" },
  { value: "belum", label: "Belum diperiksa", tone: "neutral" },
];

const KOLOM_PEMERIKSAAN = [
  { id: "pemeriksaan", header: "Pemeriksaan" },
  { id: "bukti", header: "Bukti" },
  { id: "hasil", header: "Hasil" },
] as const;

const KOLOM_RINGKASAN = [
  { id: "periode", header: "Periode" },
  { id: "rentang", header: "Rentang kerja" },
  { id: "pemeriksaan", header: "Pemeriksaan" },
  { id: "status", header: "Status" },
] as const;

/** Whole-rupiah values from the draft become cents for the canonical formatter. */
const rupiah = (n: number) => formatRupiah(BigInt(Math.round(n)) * BigInt(100));

/**
 * Accounting checklist. Totals that can be recomputed from the draft are
 * compared against the server summary; anything unverifiable is reported as
 * unchecked instead of asserting a fact the client cannot establish.
 */
export function DaftarPemeriksaan({ draft, periode, profileId }: { draft: DraftView; periode: PeriodeGaji; profileId: string }) {
  const r = draft.ringkasan;
  const rincian = draft.baris;
  const jumlahTambah = rincian?.reduce((t, b) => t + b.totalTambah, 0);
  const jumlahKurang = rincian?.reduce((t, b) => t + b.totalKurang, 0);
  const bandingkan = (dariRincian: number | undefined, dariRingkasan: number, nama: string) =>
    dariRincian === undefined
      ? { bukti: `${rupiah(dariRingkasan)} — rincian ${nama} tidak tersedia`, hasil: "belum" as const }
      : {
          bukti: `Ringkasan ${rupiah(dariRingkasan)} · rincian ${rupiah(dariRincian)}`,
          hasil: (dariRincian === dariRingkasan ? "sesuai" : "periksa") as HasilPemeriksaan,
        };
  const bruto = bandingkan(jumlahTambah, r.totalBruto, "bruto");
  const potongan = bandingkan(jumlahKurang, r.totalPotongan, "potongan");
  const netoCocok = r.totalBruto - r.totalPotongan === r.totalNeto;
  const baris: readonly [string, string, HasilPemeriksaan][] = [
    ["Data kerja", sudahTervalidasi(periode.status) ? "Presensi dan lembur tervalidasi" : `Periode berstatus ${periode.status}`, sudahTervalidasi(periode.status) ? "sesuai" : "periksa"],
    ["Total bruto", bruto.bukti, bruto.hasil],
    ["Total potongan", potongan.bukti, potongan.hasil],
    ["Total neto", `${rupiah(r.totalNeto)} (bruto − potongan)`, netoCocok ? "sesuai" : "periksa"],
    ["Karyawan tanpa angka", draft.ditandai.length ? draft.ditandai.map((d) => d.nama).join(", ") : "Tidak ada", draft.ditandai.length === 0 ? "sesuai" : "periksa"],
    ["Pemisahan tugas", `${draft.dihitungOleh} menyusun, Accounting memeriksa`, draft.dihitungOlehProfileId !== profileId ? "sesuai" : "periksa"],
  ];
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Daftar pemeriksaan</h2>
      <TabelData
        baris={baris.map(([nama, bukti, hasil]) => ({
          key: nama,
          cells: { pemeriksaan: nama, bukti, hasil: <StatusBadge status={hasil} statuses={HASIL} /> },
        }))}
        caption="Daftar pemeriksaan payroll"
        kolom={KOLOM_PEMERIKSAAN}
        pesanKosong="Belum ada pemeriksaan."
      />
    </section>
  );
}

export function RingkasanDireksi({ draft, periode }: { draft: DraftView; periode: PeriodeGaji }) {
  const diperiksa = draft.riwayat.some((x) => x.ke === "DIPERIKSA");
  const status = [
    {
      value: "s",
      label: draft.status === "DIPERIKSA" ? "Menunggu keputusan" : labelDraft(draft.status),
      tone: draft.status === "DIPERIKSA" ? "warning" : "neutral",
    },
  ] as const;
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Ringkasan yang disetujui</h2>
      <TabelData
        baris={[{
          key: draft.periodeId,
          cells: {
            periode: periode.nama,
            rentang: rentangPeriode(periode),
            pemeriksaan: diperiksa ? "Accounting selesai" : "Belum diperiksa",
            status: <StatusBadge status="s" statuses={status} />,
          },
        }]}
        caption="Ringkasan payroll"
        kolom={KOLOM_RINGKASAN}
        pesanKosong="Belum ada ringkasan payroll."
      />
    </section>
  );
}
