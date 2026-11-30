import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { formatTanggalWaktu } from "@/lib/format/date";
import { StatusBadge, type StatusOption } from "@/modules/penggajian/shared/status-badge";
import { ui } from "@/modules/penggajian/ui/kelas";
import type { RiwayatStatus } from "@/modules/penggajian/shared/riwayat";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { BarisTabel, KolomTabel } from "@/modules/penggajian/shared/tabel-data";

type RiwayatTabelProps = {
  riwayat: readonly RiwayatStatus[];
  statuses: readonly StatusOption[];
  kejadian: (r: RiwayatStatus) => string;
  /** A row that has not happened yet, e.g. the coming validation (Figma "Belum divalidasi"). */
  berikutnya?: { kejadian: string; oleh: string; status: string; statuses: readonly StatusOption[] };
};

const KOLOM: readonly KolomTabel[] = [
  { id: "kejadian", header: "Kejadian" },
  { id: "oleh", header: "Oleh" },
  { id: "status", header: "Status" },
];

/** Figma "Riwayat status": event, actor, and resulting status per row, oldest first. */
export function RiwayatTabel({ berikutnya, kejadian, riwayat, statuses }: RiwayatTabelProps) {
  const baris: BarisTabel[] = riwayat.map((r) => ({
    key: r.id,
    cells: {
      kejadian: (
        <>
          {kejadian(r)} · {formatTanggalWaktu(r.pada)}
          {r.alasan ? <div className={ui.timelineMeta}>Alasan: {r.alasan}</div> : null}
        </>
      ),
      oleh: r.oleh,
      status: <StatusBadge status={r.ke} statuses={statuses} />,
    },
  }));
  if (berikutnya) {
    baris.push({
      key: "berikutnya",
      cells: {
        kejadian: berikutnya.kejadian,
        oleh: berikutnya.oleh,
        status: <StatusBadge status={berikutnya.status} statuses={berikutnya.statuses} />,
      },
    });
  }

  return (
    <TableCardRoot>
      <TableCardHeader title="Riwayat status" />
      <TabelData
        baris={baris}
        caption="Riwayat status"
        kolom={KOLOM}
        pesanKosong="Belum ada riwayat status."
        variant="compact"
      />
    </TableCardRoot>
  );
}
