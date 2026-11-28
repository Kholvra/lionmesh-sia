import Link from "next/link";

import { NoPermissionState, StatusBadge } from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import common from "../permintaan/permintaan.module.css";
import { labelAktor } from "./actor";
import { InvoiceActions } from "./components/invoice-actions";
import { InvoiceForm } from "./components/invoice-form";
import { InvoiceItemsTable } from "./components/invoice-items-table";
import { InvoiceTable } from "./components/invoice-table";
import { PenerimaanTable } from "./components/penerimaan-table";
import { PATH_INVOICE } from "./constants";
import {
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_INVOICE,
} from "./format";
import {
  getInvoicePageData,
  hariIniJakarta,
  PERAN_BACA_INVOICE,
} from "./queries";
type Props = {
  profile: Profile;
  invoiceId?: string;
  penerimaanId?: string;
};

export async function InvoiceScreen({ invoiceId, penerimaanId, profile }: Props) {
  const canCatat = cekIzin(profile.peran, "catat_invoice_utang");
  const canSahkan = cekIzin(profile.peran, "sahkan_pencocokan");
  const bolehBaca =
    profile.peran !== null && PERAN_BACA_INVOICE.includes(profile.peran);
  const data = await getInvoicePageData(profile.peran, { invoiceId });
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const namaProduk = (id: string): string => produkById.get(id)?.nama ?? id;

  const kandidat = penerimaanId
    ? data.kandidat.find((item) => item.header.dokumenId === penerimaanId)
    : undefined;

  return (
    <section aria-label="Invoice pemasok" className={common.page}>
      <header className={common.header}>
        <div>
          <p className={common.breadcrumb}>Siklus Pengeluaran / Invoice Pemasok</p>
          <h1 className={common.title}>Invoice pemasok</h1>
          <p className={common.description}>
            Cocokkan invoice dengan PO dan qty lulus QC. Utang hanya diakui setelah
            invoice cocok dan disahkan Accounting.
          </p>
        </div>
      </header>
      <div className={common.layout}>
        {!bolehBaca ? (
          <NoPermissionState
            requiredRole="Akuntansi, Keuangan, Pembelian, atau Manajemen"
            teks="Bagian ini hanya untuk Akuntansi, Keuangan, Pembelian, dan Manajemen. Hubungi administrator bila Anda membutuhkan akses."
          />
        ) : (
          <>
            <div>
          <section className={common.listPanel} aria-labelledby="daftar-invoice">
            <div className={common.panelCard}>
              <div className={common.panelHeader}>
                <div>
                  <h2 className={common.panelTitle} id="daftar-invoice">
                    Daftar invoice
                  </h2>
                  <p className={common.panelMeta}>
                    {data.daftar.length} invoice · Aktor: {labelAktor(profile.peran)}
                  </p>
                </div>
              </div>

              <InvoiceTable
                errorMessage={data.error ?? undefined}
                rows={data.daftar}
              />
            </div>
          </section>

          <section
            aria-labelledby="penerimaan-siap-invoice"
            style={{ marginTop: "var(--space-6)" }}
          >
            <div className={common.panelCard}>
              <div className={common.panelHeader}>
                <div>
                  <h2 className={common.panelTitle} id="penerimaan-siap-invoice">
                    Penerimaan siap ditagih
                  </h2>
                  <p className={common.panelMeta}>
                    QC final dan belum punya invoice aktif.
                  </p>
                </div>
              </div>

              <PenerimaanTable rows={data.kandidat} />
            </div>
          </section>
        </div>

        <section className={common.panel} aria-label="Detail invoice">
          <div className={common.panelCard}>
            {kandidat ? (
              <>
                <header className={common.detailHeader}>
                  <div>
                    <h2 className={common.detailNumber}>{kandidat.header.nomor}</h2>
                    <p className={common.detailSubtitle}>
                      Catat invoice untuk penerimaan ini ·{" "}
                      {formatTanggalSingkat(kandidat.header.tanggal)}
                    </p>
                  </div>
                </header>

                {canCatat ? (
                  <InvoiceForm
                    baris={kandidat.items.map((item) => ({
                      penerimaanItemId: item.penerimaanItemId,
                      label: namaProduk(item.produkId),
                      qtyLulus: item.qtyLulus,
                      hargaPo: item.hargaPo,
                    }))}
                    hariIni={hariIniJakarta()}
                    penerimaanId={kandidat.header.dokumenId}
                    penerimaanNomor={kandidat.header.nomor}
                    tarifPpn={data.tarifPpn}
                  />
                ) : (
                  <p className={common.emptyState}>
                    Hanya Accounting yang dapat mencatat invoice.
                  </p>
                )}
              </>
            ) : terpilih ? (
              <>
                <header className={common.detailHeader}>
                  <div>
                    <h2 className={common.detailNumber}>{terpilih.header.nomor}</h2>
                    <p className={common.detailSubtitle}>
                      {terpilih.header.nomorInvoice} · {terpilih.header.pemasokNama} ·{" "}
                      {terpilih.header.penerimaanNomor ?? "penerimaan"}
                    </p>
                  </div>
                  <StatusBadge
                    status={terpilih.header.status}
                    statuses={STATUS_INVOICE}
                  />
                </header>

                <dl className={common.details}>
                  <div className={common.detailItem}>
                    <dt className={common.detailLabel}>DPP</dt>
                    <dd className={common.detailValue}>
                      {formatRupiah(rupiahKeCents(terpilih.header.dppTotal))}
                    </dd>
                  </div>
                  <div className={common.detailItem}>
                    <dt className={common.detailLabel}>PPN</dt>
                    <dd className={common.detailValue}>
                      {formatRupiah(rupiahKeCents(terpilih.header.ppnNilai))}
                    </dd>
                  </div>
                  <div className={common.detailItem}>
                    <dt className={common.detailLabel}>Total invoice (DPP + PPN)</dt>
                    <dd className={common.detailValue}>
                      {formatRupiah(rupiahKeCents(terpilih.header.total))}
                    </dd>
                  </div>
                  <div className={common.detailItem}>
                    <dt className={common.detailLabel}>Jatuh tempo</dt>
                    <dd className={common.detailValue}>
                      {formatTanggalSingkat(terpilih.header.jatuhTempo)} (
                      {terpilih.header.terminHari} hari)
                    </dd>
                  </div>
                </dl>

                {terpilih.header.catatan ? (
                  <p className={common.messageError} role="alert">
                    Selisih: {terpilih.header.catatan}
                  </p>
                ) : null}

                <InvoiceItemsTable
                  items={terpilih.items.map((item) => ({
                    id: item.id,
                    label: namaProduk(item.produkId),
                    qty: item.qty,
                    qtyLulus: item.qtyLulus,
                    hargaSatuanDpp: item.hargaSatuanDpp,
                    hargaPo: item.hargaPo,
                  }))}
                />

                <InvoiceActions
                  baris={terpilih.items.map((item) => ({
                    penerimaanItemId: item.penerimaanItemId,
                    label: namaProduk(item.produkId),
                    qty: item.qty,
                    hargaSatuanDpp: item.hargaSatuanDpp,
                    qtyLulus: item.qtyLulus,
                  }))}
                  bisaBatal={canCatat}
                  bisaKoreksi={canCatat}
                  bisaSahkan={canSahkan}
                  dokumenId={terpilih.header.dokumenId}
                  ppnNilai={terpilih.header.ppnNilai}
                  status={terpilih.header.status}
                  versi={terpilih.header.versi}
                />

                <hr className={common.sectionDivider} />

                <section aria-labelledby="riwayat-invoice">
                  <h3 className={common.panelTitle} id="riwayat-invoice">
                    Riwayat status
                  </h3>
                  {terpilih.riwayat.length === 0 ? (
                    <p className={common.emptyState}>Belum ada riwayat.</p>
                  ) : (
                    <ol className={common.historyList}>
                      {terpilih.riwayat.map((item) => (
                        <li className={common.historyItem} key={item.id}>
                          <span className={common.historyAction}>
                            {labelAksi(item.aksi)} · {item.status_asal ?? "—"} →{" "}
                            {item.status_tujuan}
                          </span>
                          <span className={common.historyMeta}>
                            {formatTanggal(item.created_at)}
                            {item.alasan ? ` · ${item.alasan}` : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </>
            ) : invoiceId || penerimaanId ? (
              <div>
                <h2 className={common.panelTitle}>Dokumen tidak ditemukan</h2>
                <Link className={common.secondaryButton} href={PATH_INVOICE}>
                  Kembali ke daftar
                </Link>
              </div>
            ) : (
              <p className={common.emptyState}>
                Pilih invoice untuk melihat detail, atau pilih penerimaan siap ditagih
                untuk mencatat invoice baru.
              </p>
            )}
          </div>
        </section>
          </>
        )}
      </div>
    </section>
  );
}
