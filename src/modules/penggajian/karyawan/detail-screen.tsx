import { Suspense } from "react";
import type { ReactNode } from "react";

import { Notice } from "@/components/ui-adopt/alert/notice";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { TableActionLink } from "@/modules/penggajian/shared/table-action-link";
import { PageHeader } from "@/components/ui/page-header";
import { formatRupiah } from "@/lib/format/money";
import { addGajiPokok } from "@/modules/penggajian/karyawan/actions";
import { GajiPokokForm } from "@/modules/penggajian/karyawan/components/gaji-pokok-form";
import { KaryawanNotFound } from "@/modules/penggajian/karyawan/components/state-helpers";
import { pathKaryawanStatus, pathKaryawanUbah } from "@/modules/penggajian/karyawan/constants";
import { formatTanggal, formatWaktu } from "@/modules/penggajian/karyawan/format";
import { getKaryawan, type DetailKaryawan } from "@/modules/penggajian/karyawan/queries";
import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";
import { KEADAAN_GAJI, STATUS_KARYAWAN } from "@/modules/penggajian/karyawan/status";
import { ui } from "@/modules/penggajian/ui/kelas";

const PESAN = {
  dibuat: "Karyawan tersimpan.",
  diubah: "Perubahan data karyawan tersimpan.",
  gaji: "Gaji pokok baru tersimpan. Entri lama tetap ada di riwayat.",
  nonaktif: "Karyawan dinonaktifkan. Data dan riwayatnya tetap tersimpan.",
} as const satisfies Record<string, string>;
const TABLE_VIEWPORT_CLASS =
  "w-full min-w-0 max-w-full overflow-x-auto rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-strong)] bg-[var(--bg-surface)]";
const TABLE_CLASS =
  "w-full min-w-max border-separate border-spacing-0 text-start text-[color:var(--text-primary)]";
const SR_ONLY_CLASS =
  "absolute h-[var(--border-width-default)] w-[var(--border-width-default)] overflow-hidden whitespace-nowrap p-0 [clip:rect(0,0,0,0)] [clip-path:inset(50%)]";
const TABLE_HEAD_CLASS = "sticky top-0 z-1 bg-[var(--bg-subtle)]";
const TABLE_HEADER_CELL_CLASS =
  "h-[var(--table-header-height)] whitespace-nowrap border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] px-[var(--space-4)] py-[var(--space-2)] text-start text-[length:var(--font-size-caption)] font-medium uppercase leading-[var(--line-height-caption)] tracking-[var(--letter-spacing-caption)] text-[color:var(--ink-500)] [&[data-align=right]]:text-end";
const TABLE_CELL_CLASS =
  "h-[var(--table-row-height)] whitespace-nowrap border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] group-last:border-b-0 [&[data-align=right]]:tabular-nums [&[data-align=right]]:text-end";


type PesanKaryawan = keyof typeof PESAN;

function pesanDikenal(pesan: string | undefined): pesan is PesanKaryawan {
  return typeof pesan === "string" && Object.hasOwn(PESAN, pesan);
}

function Fakta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ui.fact}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Bidang({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ui.bidangBaca}>
      <span className={ui.bidangLabel}>{label}</span>
      <div className={ui.bidangNilai}>{children}</div>
    </div>
  );
}

function KartuIdentitas({ karyawan }: { karyawan: DetailKaryawan }) {
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Identitas tersimpan</h2>
      <div className={ui.formGrid}>
        {karyawan.nik ? <Bidang label="NIK"><span className={ui.numeric}>{karyawan.nik}</span></Bidang> : null}
        <Bidang label="Nama">{karyawan.nama}</Bidang>
        {karyawan.departemen ? <Bidang label="Departemen">{karyawan.departemen}</Bidang> : null}
        {karyawan.jabatan ? <Bidang label="Jabatan">{karyawan.jabatan}</Bidang> : null}
        {karyawan.tanggalMasuk ? <Bidang label="Tanggal masuk">{formatTanggal(karyawan.tanggalMasuk)}</Bidang> : null}
        <Bidang label="Status"><StatusBadge status={karyawan.status} statuses={STATUS_KARYAWAN} /></Bidang>
        {karyawan.tanggalKeluar ? <Bidang label="Tanggal keluar">{formatTanggal(karyawan.tanggalKeluar)}</Bidang> : null}
      </div>
    </section>
  );
}

function KartuPajakRekening({ karyawan }: { karyawan: DetailKaryawan }) {
  if (!karyawan.ptkpKode && !karyawan.rekening) return null;
  const berlaku = karyawan.gajiPokok?.find((g) => g.keadaan === "berlaku");
  const dijadwalkan = karyawan.gajiPokok?.filter((g) => g.keadaan === "dijadwalkan") ?? [];
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>{karyawan.ptkpKode ? "Penggajian" : "Rekening"}</h2>
      <dl className={ui.facts}>
        {karyawan.tipe ? <Fakta label="Tipe">{karyawan.tipe}</Fakta> : null}
        {karyawan.ptkpKode ? <Fakta label="Status PTKP">{karyawan.ptkpKode}</Fakta> : null}
        {karyawan.rekening ? (
          <Fakta label="Rekening">
            {karyawan.rekening.namaBank} · <span className={ui.numeric}>{karyawan.rekening.nomor}</span> · a.n.{" "}
            {karyawan.rekening.namaPemilik}
          </Fakta>
        ) : null}
        {berlaku ? <Fakta label="Gaji pokok berlaku">{formatRupiah(BigInt(berlaku.nominal) * BigInt(100))} sejak {formatTanggal(berlaku.tanggalBerlaku)}</Fakta> : null}
        {dijadwalkan.map((g) => <Fakta key={g.id} label="Gaji pokok dijadwalkan">{formatRupiah(BigInt(g.nominal) * BigInt(100))} mulai {formatTanggal(g.tanggalBerlaku)}</Fakta>)}
      </dl>
    </section>
  );
}

function KartuGaji({ karyawan, bolehTambah }: { karyawan: DetailKaryawan; bolehTambah: boolean }) {
  if (!karyawan.gajiPokok) return null;
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Riwayat gaji pokok</h2>
      <div className={TABLE_VIEWPORT_CLASS}>
        <table className={TABLE_CLASS}>
          <caption className={SR_ONLY_CLASS}>Riwayat gaji pokok {karyawan.nama}</caption>
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <th className={TABLE_HEADER_CELL_CLASS} scope="col">Berlaku sejak</th>
              <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Gaji pokok</th>
              <th className={TABLE_HEADER_CELL_CLASS} scope="col">Keadaan</th>
              <th className={TABLE_HEADER_CELL_CLASS} scope="col">Dicatat</th>
            </tr>
          </thead>
          <tbody>
            {karyawan.gajiPokok.map((entri) => (
              <tr className="group" key={entri.id}>
                <td className={TABLE_CELL_CLASS}>{formatTanggal(entri.tanggalBerlaku)}</td>
                <td className={TABLE_CELL_CLASS} data-align="right">{formatRupiah(BigInt(entri.nominal) * BigInt(100))}</td>
                <td className={TABLE_CELL_CLASS}><StatusBadge status={entri.keadaan} statuses={KEADAAN_GAJI} /></td>
                <td className={TABLE_CELL_CLASS}>{entri.oleh} · {formatWaktu(entri.pada)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bolehTambah ? <GajiPokokForm aksi={addGajiPokok.bind(null, karyawan.id)} /> : null}
    </section>
  );
}

function RiwayatPerubahan({ karyawan }: { karyawan: DetailKaryawan }) {
  if (!karyawan.riwayat) return null;
  return (
    <aside className={ui.card}>
      <h2 className={ui.cardTitle}>Riwayat perubahan</h2>
      <ol className={ui.timeline}>
        {karyawan.riwayat.map((catatan) => (
          <li key={catatan.id}>
            <span>{catatan.keterangan}</span>
            <span className={ui.timelineMeta}>{catatan.oleh} · {formatWaktu(catatan.pada)}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

async function DetailKonten({ id, pesan }: { id: string; pesan?: string }) {
  const akses = await aksesSesi();
  const karyawan = await getKaryawan(id, akses);
  if (!karyawan) {
    return (
      <>
        <PageHeader title="Detail karyawan" />
        <KaryawanNotFound />
      </>
    );
  }

  const bolehUbah = akses.bolehMengubah && karyawan.status === "AKTIF";
  return (
    <>
      <PageHeader
        description="Lihat identitas dan informasi payroll tanpa menghapus riwayat lama."
        title={`Detail karyawan / ${karyawan.nama}`}
      />
      <div className={ui.stack}>
        {pesanDikenal(pesan) ? <Notice title={PESAN[pesan]} tone="success" /> : null}
        <div className={ui.grid}>
          <div className={`${ui.span8} ${ui.stack}`}>
            <KartuIdentitas karyawan={karyawan} />
            <KartuPajakRekening karyawan={karyawan} />
            <div className={ui.formActions}>
              {bolehUbah ? (
                <>
                  <TableActionLink href={pathKaryawanUbah(id)}>Edit data</TableActionLink>
                  <TableActionLink href={pathKaryawanStatus(id)}>Ubah status</TableActionLink>
                </>
              ) : null}
            </div>
            <KartuGaji bolehTambah={bolehUbah} karyawan={karyawan} />
          </div>
          <div className={ui.span4}>
            <RiwayatPerubahan karyawan={karyawan} />
          </div>
        </div>
      </div>
    </>
  );
}

export function KaryawanDetailScreen({ id, pesan }: { id: string; pesan?: string }) {
  return (
    <Suspense fallback={<PageHeader description="Memuat data karyawan…" title="Detail karyawan" />}>
      <DetailKonten id={id} pesan={pesan} />
    </Suspense>
  );
}
