import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { Suspense } from "react";

import { LoadingState } from "@/components/ui/states";
import { StatusBadge } from "@/modules/penggajian/shared/status-badge";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { formatRupiah } from "@/lib/format/money";
import { retryTransfer } from "@/modules/penggajian/pembayaran/actions";
import { getPembayaran } from "@/modules/penggajian/pembayaran/queries";
import { BUKTI_TIPE } from "@/modules/penggajian/pembayaran/rules";
import { HASIL_TRANSFER, STATUS_TRANSFER } from "@/modules/penggajian/pembayaran/status";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";
import { FormAksi } from "@/modules/penggajian/shared/form-aksi";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { TabelData } from "@/modules/penggajian/shared/tabel-data";
import type { KolomTabel } from "@/modules/penggajian/shared/tabel-data";

const ITEM = "GJ-006 Membayar gaji";
const TINDAKAN: Record<string, string> = { DIBAYAR: "Jangan transfer ulang", GAGAL_TRANSFER: "Periksa rekening", BELUM: "Menunggu batch", DITUNDA: "Perbaiki rekening" };

async function Konten({ periodeId, karyawanId }: { periodeId: string; karyawanId: string }) {
  const sesi = await sesiPenggajian();
  const view = await getPembayaran(sesi, periodeId);
  const baris = view?.baris.find((b) => b.karyawanId === karyawanId);
  const judul = <PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Periksa transfer gagal" variant="page" />;
  if (!view || !baris) return <>{judul}<Keadaan aksi={{ href: `/penggajian/pembayaran?periode=${periodeId}`, label: "Kembali ke pembayaran", utama: true }} judul="Data transfer tidak ditemukan" pesan="Tautannya mungkin salah." /></>;
  if (view.statusDraft !== "GAGAL_TRANSFER" || baris.status !== "GAGAL_TRANSFER") {
    return <>{judul}<Keadaan aksi={{ href: `/penggajian/pembayaran?periode=${periodeId}`, label: "Kembali ke pembayaran", utama: true }} judul="Tidak ada transfer gagal untuk karyawan ini" pesan="Hanya transfer berstatus gagal yang bisa diproses ulang." /></>;
  }
  return (
    <>
      <PageHeader
        back={{ href: `/penggajian/pembayaran?periode=${periodeId}`, label: "Pembayaran gaji" }}
        description="Hanya penerima yang gagal yang diproses ulang. Transfer berhasil tidak diulang."
        breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]}
        variant="page"
        title={`Periksa transfer gagal / ${baris.nama}`}
      />
      <div className={ui.stack}>
        <Notice title={`Transfer ${baris.nama} tercatat gagal (${baris.percobaan.length} percobaan). Periksa rekening dan cocokkan bukti transfer ulang.`} tone="danger" />
        <TableCardRoot>
          <TableCardHeader title="Hasil transfer" />
          <TabelData
            baris={view.baris.map((b) => ({
              key: b.karyawanId,
              nilaiUrut: { karyawan: b.nama },
              cells: {
                karyawan: b.nama,
                neto: <span className={`${ui.right} ${ui.numeric}`}>{b.nominal !== undefined ? formatRupiah(BigInt(b.nominal) * BigInt(100)) : "—"}</span>,
                hasil: <StatusBadge status={b.status} statuses={STATUS_TRANSFER} />,
                tindakan: TINDAKAN[b.status],
              },
            }))}
            caption="Hasil transfer per karyawan"
            kolom={[
              { id: "karyawan", header: "Karyawan", urut: true },
              { id: "neto", header: "Neto", align: "right" },
              { id: "hasil", header: "Hasil" },
              { id: "tindakan", header: "Tindakan" },
            ] as readonly KolomTabel[]}
            pesanKosong="Belum ada hasil transfer."
          />
        </TableCardRoot>
        <FormAksi
          aksi={retryTransfer.bind(null, periodeId, karyawanId)}
          batalHref={`/penggajian/pembayaran?periode=${periodeId}`}
          isian={[
            { name: "alasan", label: "Alasan transfer ulang", wajib: true, contoh: "Rekening diperbaiki HR: nomor tertukar satu digit" },
            { name: "bukti", label: "Bukti transfer", jenis: "file", wajib: true, terima: BUKTI_TIPE.join(",") },
            { name: "hasil", label: "Hasil transfer ulang", jenis: "pilihan", wajib: true, pilihan: [...HASIL_TRANSFER] },
            { name: "referensi", label: "Referensi bank" },
          ]}
          judul={`Transfer ulang ${baris.nama}`}
          kirimLabel="Konfirmasi hasil transfer ulang"
        />
      </div>
    </>
  );
}

export function UlangTransferScreen({ periodeId, karyawanId }: { periodeId: string; karyawanId: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat transfer gagal" teks="Hasil transfer dan percobaan sedang disiapkan." variant="compact" />}>
      <Konten karyawanId={karyawanId} periodeId={periodeId} />
    </Suspense>
  );
}
