import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { Suspense } from "react";

import { cekIzin } from "@/lib/auth";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Notice } from "@/components/ui/alert/notice";
import { LoadingState } from "@/components/ui/states";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { formatRpLedger, formatRupiah } from "@/lib/format/money";
import { formatWaktu } from "@/modules/penggajian/karyawan/format";
import { overrideKomponen } from "@/modules/penggajian/payroll/actions";
import { getDraft } from "@/modules/penggajian/payroll/queries";
import type { Komponen } from "@/modules/penggajian/payroll/types";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { KolomTabel } from "@/modules/penggajian/shared/tabel-data";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan } from "@/modules/penggajian/shared/states";

const KOLOM: readonly KolomTabel[] = [
  { id: "komponen", header: "Komponen" },
  { id: "dasar", header: "Dasar hitung" },
  { id: "versi", header: "Versi tarif" },
  { id: "nilai", header: "Nilai", align: "right" },
];

async function Konten({ periodeId, karyawanId, pesan }: { periodeId: string; karyawanId: string; pesan?: string }) {
  const sesi = await sesiPenggajian();
  const draft = await getDraft(sesi, periodeId);
  const baris = draft?.baris?.find((b) => b.karyawanId === karyawanId);
  if (!baris) {
    return (
      <Keadaan
        aksi={{ href: `/penggajian/payroll?periode=${periodeId}`, label: "Kembali ke draft payroll", utama: true }}
        judul="Rincian tidak tersedia"
        pesan="Rincian per karyawan hanya untuk HR dan Accounting, dan hanya bila draft sudah dihitung."
        peringatan
      />
    );
  }
  const bisaKoreksi = cekIzin(sesi.peran, "hitung_payroll") && (draft?.status === "DRAFT_TERHITUNG" || draft?.status === "REVISI");
  const komponenKaryawan = baris.komponen.filter((k) => k.jenis !== "pemberi_kerja");
  const komponenPemberiKerja = baris.komponen.filter((k) => k.jenis === "pemberi_kerja");
  const barisTabel = [
    ...komponenKaryawan.map((k: Komponen) => ({
      key: k.kode,
      cells: {
        komponen: (
          <>
            {k.label}
            {k.koreksi ? <div className={ui.timelineMeta}>Dikoreksi {k.koreksi.oleh} · {formatWaktu(k.koreksi.pada)} · semula {formatRupiah(BigInt(k.koreksi.nilaiSemula) * BigInt(100))} · {k.koreksi.alasan}</div> : null}
          </>
        ),
        dasar: k.dasar,
        versi: k.versiTarif ?? "Histori gaji pokok",
        nilai: <span className={ui.numeric}>{k.jenis === "kurang" ? "−" : ""}{formatRupiah(BigInt(k.nilai) * BigInt(100))}</span>,
      },
    })),
    {
      key: "neto",
      cells: {
        komponen: <strong>Gaji bersih</strong>,
        dasar: `Penambah ${formatRupiah(BigInt(baris.totalTambah) * BigInt(100))} − potongan ${formatRupiah(BigInt(baris.totalKurang) * BigInt(100))}`,
        versi: "—",
        nilai: <strong className={ui.numeric}>{formatRupiah(BigInt(baris.neto) * BigInt(100))}</strong>,
      },
    },
    {
      key: "selisih",
      cells: {
        komponen: "Selisih pembulatan",
        dasar: "Hitungan mentah dikurangi hasil pembulatan per komponen",
        versi: "—",
        nilai: <span className={ui.numeric}>{formatRpLedger(BigInt(Math.round(baris.selisihPembulatan)) * BigInt(100))}</span>,
      },
    },
  ];
  return (
    <div className={ui.stack}>
      {pesan === "dikoreksi" ? <ActionStateNotice judulSukses="Koreksi tersimpan dengan alasan, pelaku, dan waktu." state={{ status: "success" }} /> : null}
      {baris.perluPenyesuaianTahunan ? (
        <Notice title="PPh 21 masa pajak terakhir: perlu penyesuaian tahunan" tone="warning">
          <p>Nilai di bawah masih dari TER. Isi nilai manual hasil penyesuaian tahunan dengan alasan lewat koreksi komponen PPh 21.</p>
        </Notice>
      ) : null}
      <TableCardRoot>
        <TableCardHeader title={`${baris.nama} · ${baris.nik} · ${baris.departemen}`} />
        <TabelData
          baris={barisTabel}
          caption={`Komponen gaji ${baris.nama}`}
          kolom={KOLOM}
          pesanKosong="Belum ada komponen gaji."
        />
      </TableCardRoot>
      {komponenPemberiKerja.length > 0 ? (
        <TableCardRoot>
          <TableCardHeader
            title="Kontribusi BPJS pemberi kerja"
            description="Beban perusahaan, bukan potongan gaji karyawan; dijurnal terpisah dari utang BPJS pekerja."
          />
          <TabelData
            baris={komponenPemberiKerja.map((k) => ({
              key: k.kode,
              cells: {
                komponen: k.label,
                dasar: k.dasar,
                versi: k.versiTarif ?? "—",
                nilai: (
                  <span className={ui.numeric}>
                    {formatRupiah(BigInt(Math.round(k.nilai)) * BigInt(100))}
                  </span>
                ),
              },
            }))}
            caption={`Kontribusi pemberi kerja ${baris.nama}`}
            kolom={KOLOM}
            pesanKosong="Belum ada kontribusi pemberi kerja."
          />
        </TableCardRoot>
      ) : null}
      {bisaKoreksi ? (
        <FormAksi
          aksi={overrideKomponen.bind(null, periodeId, karyawanId)}
          isian={[
            { name: "kode", label: "Komponen", jenis: "pilihan", wajib: true, pilihan: komponenKaryawan.map((k) => ({ value: k.kode, label: k.label })) },
            { name: "nilai", label: "Nilai baru (rupiah)", wajib: true, contoh: "350000" },
            { name: "alasan", label: "Alasan koreksi", wajib: true, lebar: true },
          ]}
          judul="Koreksi manual komponen"
          kirimLabel="Simpan koreksi"
        />
      ) : null}
    </div>
  );
}

export function RincianGajiScreen({ periodeId, karyawanId, pesan }: { periodeId: string; karyawanId: string; pesan?: string }) {
  return (
    <>
      <PageHeader back={{ href: `/penggajian/payroll?periode=${periodeId}`, label: "Draft payroll" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, "Menghitung payroll"]} title="Rincian gaji karyawan" variant="page" />
      <Suspense fallback={<LoadingState judul="Memuat rincian gaji" teks="Komponen dan dasar perhitungan sedang disiapkan." variant="compact" />}>
        <Konten karyawanId={karyawanId} periodeId={periodeId} pesan={pesan} />
      </Suspense>
    </>
  );
}
