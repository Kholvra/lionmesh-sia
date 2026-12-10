import { Suspense } from "react";

import { StatusBadge, type StatusOption } from "@/modules/penggajian/shared/status-badge";
import { LoadingState } from "@/components/ui/states";
import { formatTanggalWaktu } from "@/lib/format/date";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { getPeriodeDipilih } from "@/modules/penggajian/presensi/queries";
import { rentangPeriode } from "@/modules/penggajian/periode/rules";
import { aksesRekap } from "@/modules/penggajian/rekap/queries";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import type { RiwayatStatus } from "@/modules/penggajian/shared/riwayat";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { ALUR_PENGGAJIAN, langkahPenggajian, Stepper } from "@/modules/penggajian/shared/stepper";

type Peristiwa = { label: string; tone: StatusOption["tone"] };

/** Names each period transition the way the prototype timeline does. */
function peristiwa(r: RiwayatStatus): Peristiwa {
  if (r.dari === null) return { label: "Dibuka", tone: "neutral" };
  if (r.dari === "TERBUKA" && r.ke === "REKAP") return { label: "Disimpan", tone: "info" };
  if (r.dari === "REKAP" && r.ke === "REKAP") return { label: "Divalidasi", tone: "success" };
  if (r.ke === "TERVALIDASI") return { label: "Tervalidasi", tone: "success" };
  if (r.dari === "REKAP" && r.ke === "TERBUKA") return { label: "Dikembalikan", tone: "danger" };
  if (r.dari === "TERVALIDASI" && r.ke === "REKAP") return { label: "Dibuka ulang", tone: "warning" };
  if (r.ke === "DIBAYAR") return { label: "Dibayar", tone: "success" };
  if (r.ke === "DIPOSTING") return { label: "Diposting", tone: "success" };
  return { label: "Perubahan status", tone: "info" };
}

async function Konten({ periodeId }: { periodeId?: string }) {
  const sesi = await sesiPenggajian();
  const judul = <PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, "Memvalidasi presensi dan lembur"]} title="Riwayat rekap" variant="page" />;
  const periode = await getPeriodeDipilih(periodeId);
  if (!periode) return <>{judul}<Keadaan aksi={{ href: "/penggajian/rekap", label: "Kembali ke rekap" }} judul="Belum ada riwayat rekap" pesan="Riwayat terisi setelah HR menyimpan rekap pertama periode ini." /></>;
  return (
    <>
      <PageHeader back={{ href: `/penggajian/rekap?periode=${periode.id}`, label: aksesRekap(sesi).hr ? "Rekap presensi & lembur" : "Validasi rekap presensi & lembur" }} description={`${periode.nama} · ${rentangPeriode(periode)}`} title="Riwayat rekap" variant="page" />
      <div className={ui.stack}>
        <Stepper aktif={langkahPenggajian(periode.status)} langkah={ALUR_PENGGAJIAN} />
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Linimasa keputusan</h2>
          <ol className={ui.linimasa}>
            {periode.riwayat.map((r) => {
              const p = peristiwa(r);
              return (
                <li data-tone={p.tone} key={r.id}>
                  <span className={ui.linimasaKepala}>
                    <strong>{r.oleh}</strong>
                    <StatusBadge status="x" statuses={[{ value: "x", label: p.label, tone: p.tone }]} />
                    <span className={ui.timelineMeta}>{formatTanggalWaktu(r.pada)}</span>
                  </span>
                  {r.alasan ? <span>{r.alasan}</span> : null}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}

export function RiwayatRekapScreen({ periodeId }: { periodeId?: string }) {
  return (
    <Suspense fallback={<><PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, "Memvalidasi presensi dan lembur"]} title="Riwayat rekap" variant="page" /><LoadingState judul="Memuat riwayat rekap" variant="compact" /></>}>
      <Konten periodeId={periodeId} />
    </Suspense>
  );
}
