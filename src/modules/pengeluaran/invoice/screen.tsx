import { Badge } from "@/components/ui/badge/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { common } from "@/modules/pengeluaran/ui/kelas";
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
  const satuanProduk = (id: string): string =>
    produkById.get(id)?.satuan_dasar_kode ?? "";

  const kandidat = penerimaanId
    ? data.kandidat.find((item) => item.header.dokumenId === penerimaanId)
    : undefined;
  const statusOption = terpilih
    ? statusInvoiceOption(terpilih.header.status)
    : undefined;

  return (
    <section aria-label="Invoice pemasok" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Cocokkan invoice dengan PO dan qty lulus QC. Utang hanya diakui setelah invoice cocok dan disahkan Accounting."
        title="Invoice pemasok"
      />
      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="min-w-0 col-span-6 grid gap-[var(--space-6)]">
          <section className="min-w-0" aria-labelledby="penerimaan-siap-invoice">
            <PenerimaanTable
              headerBadge={`${data.kandidat.length} penerimaan`}
              headerDescription="QC final dan belum punya invoice aktif · Klik baris untuk mencatat invoice"
              headerTitle="Penerimaan siap ditagih"
              rows={data.kandidat}
              selectedId={penerimaanId}
            />
          </section>

          <section className="min-w-0" aria-labelledby="daftar-invoice">
            <InvoiceTable
              errorMessage={data.error ?? undefined}
              headerBadge={`${data.daftar.length} invoice`}
              headerDescription="Klik baris untuk melihat detail"
              headerTitle="Daftar invoice"
              rows={data.daftar}
              selectedId={invoiceId}
            />
          </section>

        </div>

        <section className="min-w-0 col-span-6" aria-label="Detail invoice">
          {kandidat ? (
            <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <PanelHeader
                id="detail-kandidat-invoice"
                meta={`Catat invoice untuk penerimaan ini · ${formatTanggalSingkat(kandidat.header.tanggal)}`}
                title={kandidat.header.nomor}
              />

              {canCatat ? (
                <InvoiceForm
                  baris={kandidat.items.map((item) => ({
                    penerimaanItemId: item.penerimaanItemId,
                    label: namaProduk(item.produkId),
                    qtyLulus: item.qtyLulus,
                    hargaPo: item.hargaPo,
                    satuan: satuanProduk(item.produkId),
                  }))}
                  hariIni={hariIniJakarta()}
                  penerimaanId={kandidat.header.dokumenId}
                  penerimaanNomor={kandidat.header.nomor}
                  tarifPpn={data.tarifPpn}
                />
              ) : (
                <EmptyState
                  message="Hanya Accounting yang dapat mencatat invoice."
                  variant="inline"
                />
              )}
            </div>
          ) : terpilih ? (
            <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <PanelHeader
                action={
                  statusOption ? (
                    <Badge color={statusOption.tone} size="sm" type="color">
                      {statusOption.label}
                    </Badge>
                  ) : undefined
                }
                id="detail-invoice"
                meta={`${terpilih.header.nomorInvoice} · ${terpilih.header.pemasokNama} · ${terpilih.header.penerimaanNomor ?? "penerimaan"}`}
                title={terpilih.header.nomor}
              />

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
                    satuan: satuanProduk(item.produkId),
                  }))}
                />

                <InvoiceActions
                  baris={terpilih.items.map((item) => ({
                    penerimaanItemId: item.penerimaanItemId,
                    label: namaProduk(item.produkId),
                    qty: item.qty,
                    hargaSatuanDpp: item.hargaSatuanDpp,
                    qtyLulus: item.qtyLulus,
                    satuan: satuanProduk(item.produkId),
                  }))}
                  bisaBatal={canCatat}
                  bisaKoreksi={canCatat}
                  bisaSahkan={canSahkan}
                  dokumenId={terpilih.header.dokumenId}
                  ppnNilai={terpilih.header.ppnNilai}
                  status={terpilih.header.status}
                  versi={terpilih.header.versi}
                />

                <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section className="min-w-0" aria-labelledby="riwayat-invoice">
                  <PanelHeader
                    id="riwayat-invoice"
                    meta={`${terpilih.riwayat.length} catatan`}
                    title="Riwayat status"
                  />
                  {terpilih.riwayat.length === 0 ? (
                    <EmptyState
                      message="Belum ada riwayat status."
                      variant="inline"
                    />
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
            </div>
          ) : invoiceId || penerimaanId ? (
            <EmptyState
              actionHref={PATH_INVOICE}
              actionLabel="Kembali ke daftar"
              message="Invoice atau penerimaan tidak tersedia."
              title="Dokumen tidak ditemukan"
              variant="compact"
            />
          ) : (
            <EmptyState
              message="Pilih invoice untuk melihat detail, atau pilih penerimaan siap ditagih untuk mencatat invoice baru."
              title="Belum ada invoice dipilih"
              variant="compact"
            />
          )}
        </section>
      </div>
    </section>
  );
}
