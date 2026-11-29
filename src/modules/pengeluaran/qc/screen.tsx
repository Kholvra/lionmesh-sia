import Link from "next/link";

import { Notice } from "@/components/ui/alert/notice";
import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { buttonVariants } from "@/components/ui/button";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import { AksesDitolak } from "@/modules/pengeluaran/ui/akses-ditolak";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_QC,
} from "./format";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { LokasiForm } from "./components/lokasi-form";
import { QcDaftarTable } from "./components/qc-daftar-table";
import { QcForm } from "./components/qc-form";
import { QcHasilTable } from "./components/qc-hasil-table";
import { PATH_QC } from "./constants";
import { getQcPageData } from "./queries";

type Props = {
  profile: Profile;
  penerimaanId?: string;
};

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly { value: string; label: string; tone: BadgeTone }[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

export async function QcScreen({ penerimaanId, profile }: Props) {
  const canQc = cekIzin(profile.peran, "catat_qc_bahan");
  const canGudang = cekIzin(profile.peran, "catat_pengeluaran_retur");
  if (!cekIzin(profile.peran, "lihat_hasil_qc")) {
    return <AksesDitolak pesan="Peran Anda tidak memiliki akses ke QC bahan." />;
  }
  const data = await getQcPageData(profile.peran, penerimaanId);
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const namaProduk = (id: string): string => produkById.get(id)?.nama ?? id;

  const isi = (
    <>
      <section className="min-w-0 col-span-6" aria-labelledby="daftar-qc">
        <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
          <div className={common.panelHeader}>
            <div>
              <h2 className={common.panelTitle} id="daftar-qc">
                Penerimaan
              </h2>
              <p className={common.panelMeta}>
                {data.daftar.length} dokumen · Aktor: {labelAktor(profile.peran)}
              </p>
            </div>
          </div>

          {data.error ? <Notice tone="error">{data.error}</Notice> : null}

          <QcDaftarTable rows={data.daftar} />
        </div>
      </section>

      <section className="min-w-0 col-span-6" aria-label="Detail QC">
        <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
          {terpilih ? (
            <>
              <header className={common.detailHeader}>
                <div>
                  <h2 className={common.detailNumber}>{terpilih.header.nomor}</h2>
                  <p className={common.detailSubtitle}>
                    {terpilih.header.poNomor ?? "PO"} ·{" "}
                    {formatTanggalSingkat(terpilih.header.tanggal)} ·{" "}
                    {terpilih.header.gudangNama}
                  </p>
                </div>
                <StatusLabel status={terpilih.header.status} statuses={STATUS_QC} />
              </header>

              {terpilih.header.status === "DITERIMA" && canQc ? (
                <QcForm
                  baris={terpilih.items.map((item) => ({
                    id: item.id,
                    label: namaProduk(item.produkId),
                    qtyDiterima: item.qtyDiterima,
                  }))}
                  penerimaanId={terpilih.header.dokumenId}
                  versi={terpilih.header.versi}
                />
              ) : (
                <>
                  <QcHasilTable
                    rows={terpilih.items.map((item) => {
                      const gagal =
                        item.qtyLulus === null
                          ? null
                          : Number(item.qtyDiterima) - Number(item.qtyLulus);
                      return {
                        id: item.id,
                        barang: namaProduk(item.produkId),
                        diterima: formatQty(item.qtyDiterima),
                        lulus:
                          item.qtyLulus === null ? "—" : formatQty(item.qtyLulus),
                        gagal: gagal === null ? "—" : formatQty(String(gagal)),
                        gagalTersedia: formatQty(item.qtyGagalTersedia),
                      };
                    })}
                  />

                  {terpilih.header.status === "DITERIMA" && !canQc ? (
                    <p className={common.emptyState}>
                      Hanya QC yang dapat mencatat hasil pemeriksaan.
                    </p>
                  ) : null}
                </>
              )}

              {terpilih.items.some(
                (item) =>
                  item.qtyLulus !== null &&
                  Number(item.qtyDiterima) - Number(item.qtyLulus) > 0,
              ) && canGudang ? (
                <section aria-labelledby="lokasi-pemisahan" className="mt-[var(--space-5)] pt-[var(--space-4)] border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]">
                  <h3 className={common.panelTitle} id="lokasi-pemisahan">
                    Pemisahan barang gagal
                  </h3>
                  <p className={common.panelMeta}>
                    Dicatat Gudang sebagai teks; tidak membuat mutasi stok.
                  </p>
                  {terpilih.items
                    .filter(
                      (item) =>
                        item.qtyLulus !== null &&
                        Number(item.qtyDiterima) - Number(item.qtyLulus) > 0,
                    )
                    .map((item) => (
                      <LokasiForm
                        key={item.id}
                        label={namaProduk(item.produkId)}
                        lokasi={item.lokasiPemisahan}
                        penerimaanItemId={item.id}
                        qtyGagal={String(
                          Number(item.qtyDiterima) - Number(item.qtyLulus),
                        )}
                      />
                    ))}
                </section>
              ) : null}

              <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

              <section aria-labelledby="riwayat-qc">
                <h3 className={common.panelTitle} id="riwayat-qc">
                  Riwayat status
                </h3>
                {terpilih.riwayat.length === 0 ? (
                  <p className={common.emptyState}>Belum ada riwayat.</p>
                ) : (
                  <ol className="grid gap-[var(--space-2)] mt-[var(--space-3)] mr-0 mb-0 ml-0 p-0 list-none">
                    {terpilih.riwayat.map((item) => (
                      <li className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]" key={item.id}>
                        <span className="text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)]">
                          {labelAksi(item.aksi)} · {item.status_asal ?? "—"} →{" "}
                          {item.status_tujuan}
                        </span>
                        <span className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
                          {formatTanggal(item.created_at)}
                          {item.alasan ? ` · ${item.alasan}` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          ) : penerimaanId ? (
            <div>
              <h2 className={common.panelTitle}>Penerimaan tidak ditemukan</h2>
              <Link className={buttonVariants({ variant: "outline" })} href={PATH_QC}>
                Kembali ke daftar
              </Link>
            </div>
          ) : (
            <p className={common.emptyState}>
              Pilih penerimaan untuk mencatat hasil QC.
            </p>
          )}
        </div>
      </section>
    </>
  );

  return (
    <section aria-label="QC bahan" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <header className={common.header}>
        <div>
          <p className={common.breadcrumb}>Siklus Pengeluaran / QC Bahan</p>
          <h1 className={common.title}>QC bahan</h1>
          <p className={common.description}>
            Catat qty lulus dan gagal per baris penerimaan. Qty lulus masuk stok dan
            jurnal dalam satu transaksi; qty gagal dipisahkan dan bisa diretur.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">{isi}</div>
    </section>
  );
}
