import type { StatusOption } from "@/components/ui";
import { Badge } from "@/components/ui/badge/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import { Notice } from "@/components/ui/alert/notice";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_PENERIMAAN,
} from "./format";
import { STATUS_PO } from "../purchase-order/format";
import { DetailBarangTable } from "./components/detail-barang-table";
import { ExceptionList } from "./components/exception-list";
import { PoSiapTable } from "./components/po-siap-table";
import { PenerimaanActions } from "./components/penerimaan-actions";
import { PenerimaanTable } from "./components/penerimaan-table";
import { TerimaForm } from "./components/terima-form";
import { PATH_PENERIMAAN } from "./constants";
import { getPenerimaanPageData, hariIniJakarta } from "./queries";
import { gudangUntukPo, klasifikasiPo } from "./gudang";

type Props = {
  profile: Profile;
  penerimaanId?: string;
  poId?: string;
};

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly StatusOption[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  return option ? <Badge color={option.tone}>{option.label}</Badge> : null;
}

export async function PenerimaanScreen({ penerimaanId, poId, profile }: Props) {
  const canCatat = cekIzin(profile.peran, "catat_penerimaan");
  const canTutup = cekIzin(profile.peran, "tutup_exception_selisih");
  const data = await getPenerimaanPageData(profile.peran, { penerimaanId, poId });
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const produkNama = new Map(data.produk.map((item) => [item.id, item.nama]));
  const namaProduk = (produkId: string): string =>
    produkById.get(produkId)?.nama ?? produkId;
  const satuanProduk = (produkId: string): string =>
    produkById.get(produkId)?.satuan_dasar_kode ?? "";

  const poTerpilih = poId
    ? data.poSiapTerima.find((item) => item.header.dokumenId === poId)
    : undefined;

  const kategoriPo = poTerpilih
    ? klasifikasiPo(
        poTerpilih.items.map((item) => produkById.get(item.produkId)?.tipe ?? ""),
      )
    : "TIDAK_DIKENAL";
  const gudangPilihan = gudangUntukPo(data.gudang, kategoriPo);
  return (
    <section aria-label="Penerimaan barang" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Catat barang yang datang untuk PO yang sudah terbit. Penerimaan belum menambah stok dan belum membuat jurnal; keduanya terjadi setelah QC."
        title="Penerimaan barang"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="min-w-0 col-span-6 grid gap-[var(--space-6)]">
          <section className="min-w-0" aria-labelledby="po-terima">
            <PoSiapTable
              headerBadge={`${data.poSiapTerima.length} PO`}
              headerDescription="PO dengan sisa qty · Klik baris untuk mencatat penerimaan"
              headerTitle="PO siap diterima"
              rows={data.poSiapTerima}
              selectedId={poId}
            />
          </section>

          <section className="min-w-0" aria-labelledby="exception-terbuka">
            <ExceptionList
              bisaTutup={canTutup}
              exception={data.exception}
              headerBadge={`${data.exception.length} selisih`}
              headerDescription="Selisih qty yang menunggu keputusan Purchasing"
              headerTitle="Selisih qty"
              produkNama={produkNama}
            />
          </section>

          <section className="min-w-0" aria-labelledby="daftar-penerimaan">
            <PenerimaanTable
              errorMessage={data.error ?? undefined}
              headerBadge={`${data.daftar.length} dokumen`}
              headerDescription="Klik baris untuk melihat detail"
              headerTitle="Daftar penerimaan"
              rows={data.daftar}
              selectedId={penerimaanId}
            />
          </section>

        </div>

        <section className="min-w-0 col-span-6" aria-label="Detail penerimaan">
          {poTerpilih ? (
            <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <PanelHeader
                action={
                  <StatusLabel
                    status={poTerpilih.header.status}
                    statuses={STATUS_PO}
                  />
                }
                id="detail-po-penerimaan"
                meta={`${poTerpilih.header.pemasokNama} · ${formatTanggalSingkat(poTerpilih.header.tanggal)}`}
                title={poTerpilih.header.nomor}
              />

              {canCatat ? (
                kategoriPo === "CAMPURAN" ? (
                  <Notice title="PO campuran bahan dan barang jadi" tone="warning">
                    Catat penerimaan bahan dan barang jadi sebagai dua penerimaan
                    terpisah agar gudang tujuan sesuai kategorinya.
                  </Notice>
                ) : (
                  <TerimaForm
                    baris={poTerpilih.items.map((item) => ({
                      poItemId: item.poItemId,
                      produkId: item.produkId,
                      label: namaProduk(item.produkId),
                      qtyPo: item.qtyPo,
                      sisa: item.sisa,
                      satuan: satuanProduk(item.produkId),
                    }))}
                    gudang={gudangPilihan.map((item) => ({ id: item.id, nama: item.nama }))}
                    poId={poTerpilih.header.dokumenId}
                    poNomor={poTerpilih.header.nomor}
                    tanggal={hariIniJakarta()}
                    versiPo={poTerpilih.header.versi}
                  />
                )
              ) : (
                <EmptyState
                  message="Hanya Gudang yang dapat mencatat penerimaan."
                  variant="inline"
                />
              )}
            </div>
          ) : terpilih ? (
            <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <PanelHeader
                action={
                  <StatusLabel
                    status={terpilih.header.status}
                    statuses={STATUS_PENERIMAAN}
                  />
                }
                id="detail-penerimaan"
                meta={`${terpilih.header.poNomor ?? "PO"} · ${formatTanggalSingkat(terpilih.header.tanggal)} · ${terpilih.header.gudangNama}`}
                title={terpilih.header.nomor}
              />

                <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Jenis penerimaan</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.jenis === "PENUH" ? "Penuh" : "Sebagian"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Gudang tujuan</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.gudangNama}
                    </dd>
                  </div>
                </dl>

                <DetailBarangTable
                  rows={terpilih.items.map((item) => ({
                    id: item.id,
                    barang: namaProduk(item.produkId),
                    qtyPo: formatQty(item.qtyPo),
                    diterima: formatQty(item.qtyDiterima),
                    satuan: satuanProduk(item.produkId),
                    lulus:
                      item.qtyLulus === null ? "Belum" : formatQty(item.qtyLulus),
                  }))}
                />

                {canCatat && terpilih.bisaDibatalkan ? (
                  <PenerimaanActions
                    dokumenId={terpilih.header.dokumenId}
                    versi={terpilih.header.versi}
                  />
                ) : null}

                <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section className="min-w-0" aria-labelledby="riwayat-penerimaan">
                  <PanelHeader
                    id="riwayat-penerimaan"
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
          ) : penerimaanId || poId ? (
            <EmptyState
              actionHref={PATH_PENERIMAAN}
              actionLabel="Kembali ke daftar"
              message="Penerimaan atau PO tidak tersedia."
              title="Dokumen tidak ditemukan"
              variant="compact"
            />
          ) : (
            <EmptyState
              message="Pilih penerimaan untuk melihat detail, atau pilih PO siap diterima untuk mencatat penerimaan baru."
              title="Belum ada penerimaan dipilih"
              variant="compact"
            />
          )}
        </section>
      </div>
    </section>
  );
}
