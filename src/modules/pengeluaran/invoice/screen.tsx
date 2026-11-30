import Link from "next/link";

import { Badge } from "@/components/ui/badge/badge";
import { buttonVariants } from "@/components/ui/button";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { common } from "@/modules/pengeluaran/ui/kelas";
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
  statusInvoiceOption,
} from "./format";
import { getInvoicePageData, hariIniJakarta } from "./queries";
type Props = {
  profile: Profile;
  invoiceId?: string;
  penerimaanId?: string;
};

export async function InvoiceScreen({ invoiceId, penerimaanId, profile }: Props) {
  if (!cekIzin(profile.peran, "lihat_invoice_pemasok")) {
    return <NoPermissionState requiredRole="peran yang berwenang" teks="Peran Anda tidak memiliki akses ke invoice pemasok." />;
  }
  const canCatat = cekIzin(profile.peran, "catat_invoice_utang");
  const canSahkan = cekIzin(profile.peran, "sahkan_pencocokan");
  const data = await getInvoicePageData(profile.peran, { invoiceId });
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const namaProduk = (id: string): string => produkById.get(id)?.nama ?? id;

  const kandidat = penerimaanId
    ? data.kandidat.find((item) => item.header.dokumenId === penerimaanId)
    : undefined;
  const statusOption = terpilih
    ? statusInvoiceOption(terpilih.header.status)
    : undefined;

  return (
    <section aria-label="Invoice pemasok" className="w-full max-w-[var(--layout-content-max)] mx-auto">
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
      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="min-w-0 col-span-6">
          <section aria-labelledby="daftar-invoice">
            <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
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
            <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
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

        <section className="min-w-0 col-span-6" aria-label="Detail invoice">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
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
                  {statusOption ? (
                    <Badge color={statusOption.tone} size="sm" type="color">
                      {statusOption.label}
                    </Badge>
                  ) : null}
                </header>

                <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">DPP</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {formatRupiah(rupiahKeCents(terpilih.header.dppTotal))}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">PPN</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {formatRupiah(rupiahKeCents(terpilih.header.ppnNilai))}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Total invoice (DPP + PPN)</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {formatRupiah(rupiahKeCents(terpilih.header.total))}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Jatuh tempo</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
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

                <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section aria-labelledby="riwayat-invoice">
                  <h3 className={common.panelTitle} id="riwayat-invoice">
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
            ) : invoiceId || penerimaanId ? (
              <div>
                <h2 className={common.panelTitle}>Dokumen tidak ditemukan</h2>
                <Link className={buttonVariants({ variant: "outline" })} href={PATH_INVOICE}>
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
      </div>
    </section>
  );
}
