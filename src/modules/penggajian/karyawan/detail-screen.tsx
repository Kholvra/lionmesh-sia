import Link from "next/link";
import { Suspense } from "react";

import { Notice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/states";
import { BidangBaca } from "@/modules/penggajian/shared/bidang-baca";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { TableRoot, TableHeader, TableHead, TableBody, TableRow, TableCell, TableCardRoot } from "@/components/ui/table";
import { formatRupiah } from "@/lib/format/money";
import { addGajiPokok } from "@/modules/penggajian/karyawan/actions";
import { GajiPokokForm } from "@/modules/penggajian/karyawan/components/gaji-pokok-form";
import { KaryawanNotFound } from "@/modules/penggajian/karyawan/components/state-helpers";
import { PATH_KARYAWAN, pathKaryawanStatus, pathKaryawanUbah } from "@/modules/penggajian/karyawan/constants";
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
const SR_ONLY_CLASS =
  "absolute h-[var(--border-width-default)] w-[var(--border-width-default)] overflow-hidden whitespace-nowrap p-0 [clip:rect(0,0,0,0)] [clip-path:inset(50%)]";

const ITEM = "Detail karyawan";


type PesanKaryawan = keyof typeof PESAN;

function pesanDikenal(pesan: string | undefined): pesan is PesanKaryawan {
  return typeof pesan === "string" && Object.hasOwn(PESAN, pesan);
}

function KartuIdentitas({ karyawan }: { karyawan: DetailKaryawan }) {
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Identitas tersimpan</h2>
      <div className={ui.formGrid}>
        {karyawan.nik ? <BidangBaca label="NIK"><span className={ui.numeric}>{karyawan.nik}</span></BidangBaca> : null}
        <BidangBaca label="Nama">{karyawan.nama}</BidangBaca>
        {karyawan.departemen ? <BidangBaca label="Departemen">{karyawan.departemen}</BidangBaca> : null}
        {karyawan.jabatan ? <BidangBaca label="Jabatan">{karyawan.jabatan}</BidangBaca> : null}
        {karyawan.tanggalMasuk ? <BidangBaca label="Tanggal masuk">{formatTanggal(karyawan.tanggalMasuk)}</BidangBaca> : null}
        <BidangBaca label="Status"><StatusBadge status={karyawan.status} statuses={STATUS_KARYAWAN} /></BidangBaca>
        {karyawan.tanggalKeluar ? <BidangBaca label="Tanggal keluar">{formatTanggal(karyawan.tanggalKeluar)}</BidangBaca> : null}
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
      <div className={ui.formGrid}>
        {karyawan.tipe ? <BidangBaca label="Tipe">{karyawan.tipe}</BidangBaca> : null}
        {karyawan.ptkpKode ? <BidangBaca label="Status PTKP">{karyawan.ptkpKode}</BidangBaca> : null}
        {karyawan.rekening ? (
          <BidangBaca label="Rekening">
            {karyawan.rekening.namaBank} · <span className={ui.numeric}>{karyawan.rekening.nomor}</span> · a.n. {karyawan.rekening.namaPemilik}
          </BidangBaca>
        ) : null}
        {berlaku ? <BidangBaca label="Gaji pokok berlaku"><span className={ui.numeric}>{formatRupiah(BigInt(berlaku.nominal) * BigInt(100))}</span> sejak {formatTanggal(berlaku.tanggalBerlaku)}</BidangBaca> : null}
        {dijadwalkan.map((g) => <BidangBaca key={g.id} label="Gaji pokok dijadwalkan"><span className={ui.numeric}>{formatRupiah(BigInt(g.nominal) * BigInt(100))}</span> mulai {formatTanggal(g.tanggalBerlaku)}</BidangBaca>)}
      </div>
    </section>
  );
}

function KartuGaji({ karyawan, bolehTambah }: { karyawan: DetailKaryawan; bolehTambah: boolean }) {
  if (!karyawan.gajiPokok) return null;
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Riwayat gaji pokok</h2>
      <TableCardRoot size="sm">
        <TableRoot size="sm">
          <caption className={SR_ONLY_CLASS}>Riwayat gaji pokok {karyawan.nama}</caption>
          <TableHeader className="sticky top-0 z-1">
            <TableHead id="berlaku" label="Berlaku sejak" />
            <TableHead align="right" id="gaji" label="Gaji pokok" />
            <TableHead id="keadaan" label="Keadaan" />
            <TableHead id="dicatat" label="Dicatat" />
          </TableHeader>
          <TableBody>
            {karyawan.gajiPokok.map((entri) => (
              <TableRow id={entri.id} key={entri.id}>
                <TableCell>{formatTanggal(entri.tanggalBerlaku)}</TableCell>
                <TableCell align="right" className={ui.numeric}>
                  {formatRupiah(BigInt(entri.nominal) * BigInt(100))}
                </TableCell>
                <TableCell>
                  <StatusBadge status={entri.keadaan} statuses={KEADAAN_GAJI} />
                </TableCell>
                <TableCell>{entri.oleh} · {formatWaktu(entri.pada)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableRoot>
      </TableCardRoot>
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
        <PageHeader back={{ href: PATH_KARYAWAN, label: "Data karyawan" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Detail karyawan" variant="page" />
        <KaryawanNotFound />
      </>
    );
  }

  const bolehUbah = akses.bolehMengubah && karyawan.status === "AKTIF";
  return (
    <>
      <PageHeader
        back={{ href: PATH_KARYAWAN, label: "Data karyawan" }}
        breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]}
        description="Lihat identitas dan informasi payroll tanpa menghapus riwayat lama."
        title={`Detail karyawan / ${karyawan.nama}`}
        variant="page"
      />
      <div className={ui.stack}>
        {pesanDikenal(pesan) ? <Notice title={PESAN[pesan]} tone="success" /> : null}
        <div className={ui.grid}>
          <div className={`${ui.span8} ${ui.stack}`}>
            <KartuIdentitas karyawan={karyawan} />
            <KartuPajakRekening karyawan={karyawan} />
            {bolehUbah ? (
              <div className={ui.actions}>
                <Link className={buttonVariants({ variant: "outline" })} href={pathKaryawanUbah(id)}>Ubah data</Link>
                <Link className={buttonVariants({ variant: "outline" })} href={pathKaryawanStatus(id)}>Ubah status</Link>
              </div>
            ) : null}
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
    <Suspense fallback={<><PageHeader back={{ href: PATH_KARYAWAN, label: "Data karyawan" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Detail karyawan" variant="page" /><LoadingState judul="Memuat data karyawan" variant="compact" /></>}>
      <DetailKonten id={id} pesan={pesan} />
    </Suspense>
  );
}
