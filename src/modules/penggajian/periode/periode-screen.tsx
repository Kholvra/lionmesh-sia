import Link from "next/link";
import { Suspense } from "react";

import { ActionStateNotice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { LoadingState } from "@/components/ui/states";
import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { TabelData, type BarisTabel } from "@/modules/penggajian/shared/tabel-data";
import { cekIzin } from "@/lib/auth";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { formatWaktu } from "@/modules/penggajian/karyawan/format";
import { authorizeKoreksi } from "@/modules/penggajian/periode/actions";
import { listPeriodeTerbaru } from "@/modules/penggajian/periode/queries";
import { labelStatusPeriode, rentangPeriode } from "@/modules/penggajian/periode/rules";
import { STATUS_PERIODE } from "@/modules/penggajian/periode/status";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan } from "@/modules/penggajian/shared/states";

const PESAN: Record<string, string> = {
  diotorisasi: "Otorisasi koreksi tersimpan. HR bisa membuka kembali periode dengan alasan.",
  dibuka: "Periode dibuka kembali. Perbaiki data lalu simpan rekap ulang, atau tunggu validasi ulang Supervisor.",
};

function barisPeriode(periode: PeriodeGaji): BarisTabel {
  const otorisasi = periode.otorisasi.find((o) => o.dipakaiPada === null);
  return {
    key: periode.id,
    cells: {
      periode: <strong>{periode.nama}</strong>,
      rentang: rentangPeriode(periode),
      status: <StatusBadge status={periode.status} statuses={STATUS_PERIODE} />,
      riwayat: (
        <details>
          <summary className="cursor-pointer font-semibold text-[color:var(--text-link)]">Lihat riwayat ({periode.riwayat.length})</summary>
          {otorisasi ? <p className={ui.cardHint}>Otorisasi koreksi dari {otorisasi.oleh}: {otorisasi.alasan}</p> : null}
          <ol className={`${ui.timeline} mt-[var(--space-4)]`}>
            {[...periode.riwayat].reverse().map((r) => (
              <li key={r.id}>
                <span>{r.dari ? `${labelStatusPeriode(r.dari as PeriodeGaji["status"])} → ` : ""}{labelStatusPeriode(r.ke as PeriodeGaji["status"])}</span>
                {r.alasan ? <span>Alasan: {r.alasan}</span> : null}
                <span className={ui.timelineMeta}>{r.oleh} · {formatWaktu(r.pada)}</span>
              </li>
            ))}
          </ol>
        </details>
      ),
    },
  };
}

async function KontenPeriode({ pesan }: { pesan?: string }) {
  const sesi = await sesiPenggajian();
  const bisaOtorisasi = cekIzin(sesi.peran, "otorisasi_koreksi_periode");
  const periode = await listPeriodeTerbaru();
  const tertutup = periode.filter((p) => p.status !== "TERBUKA").map((p) => ({ value: p.id, label: p.nama }));
  return (
    <div className={ui.stack}>
      {pesan && PESAN[pesan] ? <ActionStateNotice judulSukses={PESAN[pesan]} state={{ status: "success" }} /> : null}
      {bisaOtorisasi ? (
        <FormAksi
          aksi={authorizeKoreksi}
          isian={[
            { name: "periodeId", label: "Periode tertutup", jenis: "pilihan", wajib: true, pilihan: tertutup },
            { name: "alasan", label: "Alasan otorisasi", wajib: true },
          ]}
          judul="Beri otorisasi koreksi periode tertutup"
          kirimLabel="Beri otorisasi"
        />
      ) : (
        <div className="flex justify-end">
          <Link className={buttonVariants({ variant: "default" })} href="/penggajian/presensi/koreksi">Koreksi presensi periode tertutup</Link>
        </div>
      )}
      {periode.length === 0 ? (
        <Keadaan aksi={{ href: "/penggajian/rekap", label: "Lihat rekap presensi & lembur" }} judul="Belum ada periode penggajian" pesan="Periode akan tampil di sini setelah dibuat." />
      ) : null}
      {periode.length > 0 ? (
        <TableCardRoot>
          <TableCardHeader title="Daftar periode penggajian" badge={`${periode.length} periode`} />
          <TabelData
            baris={periode.map(barisPeriode)}
            caption="Daftar periode penggajian"
            kolom={[
              { id: "periode", header: "Periode" },
              { id: "rentang", header: "Rentang tanggal" },
              { id: "status", header: "Status" },
              { id: "riwayat", header: "Riwayat status" },
            ]}
            pesanKosong="Belum ada periode penggajian."
          />
        </TableCardRoot>
      ) : null}
    </div>
  );
}

export function PeriodeScreen({ pesan }: { pesan?: string }) {
  return (
    <>
      <PageHeader
        description="Periode tertutup hanya bisa dibuka kembali oleh HR dengan otorisasi Manajemen dan alasan."
        variant="page"
        title="Periode penggajian"
      />
      <Suspense fallback={<LoadingState judul="Memuat periode penggajian" teks="Daftar periode dan riwayat status sedang disiapkan." variant="compact" />}>
        <KontenPeriode pesan={pesan} />
      </Suspense>
    </>
  );
}
