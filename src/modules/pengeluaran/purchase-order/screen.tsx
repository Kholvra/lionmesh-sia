import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/ui-adopt/badge/badge";
import { buttonVariants } from "@/components/ui-adopt/button";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_PERMINTAAN_PO,
  STATUS_PO,
} from "./format";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { barisDariPermintaan, hitungTotalPo, totalQty } from "./baris";
import { DetailBarangPoTable } from "./components/detail-barang-table";
import { PermintaanSiapTable } from "./components/permintaan-siap-table";
import { PoActions } from "./components/po-actions";
import { PoForm } from "./components/po-form";
import { PoTable } from "./components/po-table";
import { PATH_PO } from "./constants";
import { getPoPageData, hariIniJakarta } from "./queries";

type Props = {
  profile: Profile;
  poId?: string;
  permintaanId?: string;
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

export async function PoScreen({ permintaanId, poId, profile }: Props) {
  const canKelola = cekIzin(profile.peran, "pilih_pemasok_po");
  const data = await getPoPageData(profile.peran, { poId, permintaanId });
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const satuanById = new Map(data.satuan.map((item) => [item.id, item]));

  const namaProduk = (produkId: string): string =>
    produkById.get(produkId)?.nama ?? produkId;
  const namaSatuan = (satuanId: string): string =>
    satuanById.get(satuanId)?.kode ?? "";

  const permintaan = data.permintaan;
  const barisForm =
    permintaan && permintaan.pemasokTerpilihId
      ? barisDariPermintaan(
          permintaan.items,
          permintaan.penawaran,
          permintaan.pemasokTerpilihId,
        ).map((row) => {
          const item = permintaan.items.find((entry) => entry.id === row.itemId);
          return {
            itemId: row.itemId,
            label: namaProduk(row.produkId),
            satuan: item ? namaSatuan(item.satuan_id) : "",
            qty: row.qty,
            harga: row.harga,
          };
        })
      : [];

  const bisaBatalkan =
    canKelola && terpilih?.header.status === "DITERBITKAN";

  return (
    <section aria-label="Purchase order" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <header className={common.header}>
        <div>
          <p className={common.breadcrumb}>Siklus Pengeluaran / Purchase Order</p>
          <h1 className={common.title}>Purchase order</h1>
          <p className={common.description}>
            Terbitkan PO dari permintaan yang pemasoknya sudah ditetapkan, catat
            konfirmasi pemasok, dan batalkan sebelum ada penerimaan.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div>
          <section className="min-w-0 col-span-6" aria-labelledby="daftar-po">
            <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <div className={common.panelHeader}>
                <div>
                  <h2 className={common.panelTitle} id="daftar-po">
                    Daftar purchase order
                  </h2>
                  <p className={common.panelMeta}>
                    {data.daftar.length} PO · Aktor: {labelAktor(profile.peran)}
                  </p>
                </div>
              </div>
              <PoTable
                errorMessage={data.error ?? undefined}
                rows={data.daftar}
                selectedId={poId}
              />
            </div>
          </section>

          <section aria-labelledby="siap-po" style={{ marginTop: "var(--space-6)" }}>
            <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <div className={common.panelHeader}>
                <div>
                  <h2 className={common.panelTitle} id="siap-po">
                    Permintaan siap diterbitkan
                  </h2>
                  <p className={common.panelMeta}>
                    {data.siapDiterbitkan.length} permintaan · status pemasok
                    ditetapkan
                  </p>
                </div>
              </div>
              <PermintaanSiapTable rows={data.siapDiterbitkan} />
            </div>
          </section>
        </div>

        <section className="min-w-0 col-span-6" aria-label="Detail purchase order">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            {permintaan ? (
              <>
                <header className={common.detailHeader}>
                  <div>
                    <h2 className={common.detailNumber}>
                      {permintaan.header.nomor}
                    </h2>
                    <p className={common.detailSubtitle}>
                      Terbitkan PO untuk {permintaan.pemasokTerpilihNama ?? "—"} ·
                      butuh {formatQty(totalQty(permintaan.items))} barang ·
                      tanggal butuh{" "}
                      {formatTanggalSingkat(permintaan.header.tanggalButuh)}
                    </p>
                  </div>
                  <StatusLabel
                    status={permintaan.header.status}
                    statuses={STATUS_PERMINTAAN_PO}
                  />
                </header>

                {canKelola ? (
                  <PoForm
                    baris={barisForm}
                    nomorPermintaan={permintaan.header.nomor}
                    pemasokNama={permintaan.pemasokTerpilihNama ?? "—"}
                    permintaanId={permintaan.header.dokumenId}
                    ppnPersen={data.tarifPpn}
                    tanggal={hariIniJakarta()}
                    versi={permintaan.header.versi}
                  />
                ) : (
                  <p className={common.emptyState}>
                    Hanya Purchasing yang dapat menerbitkan PO.
                  </p>
                )}
              </>
            ) : terpilih ? (
              <>
                <header className={common.detailHeader}>
                  <div>
                    <h2 className={common.detailNumber}>{terpilih.header.nomor}</h2>
                    <p className={common.detailSubtitle}>
                      {terpilih.header.pemasokNama} ·{" "}
                      {formatTanggalSingkat(terpilih.header.tanggal)}
                      {terpilih.header.permintaanNomor
                        ? ` · dari ${terpilih.header.permintaanNomor}`
                        : ""}
                    </p>
                  </div>
                  <StatusLabel
                    status={terpilih.header.status}
                    statuses={STATUS_PO}
                  />
                </header>

                <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Total dokumen</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.nominal === null
                        ? "—"
                        : formatRupiah(rupiahKeCents(terpilih.header.nominal))}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Konfirmasi pemasok</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.catatanKonfirmasi ?? "Belum dicatat"}
                    </dd>
                  </div>
                </dl>

                <DetailBarangPoTable
                  rows={terpilih.items.map((item) => {
                    const total = hitungTotalPo(
                      [{ qty: item.qty, harga: item.harga_satuan }],
                      item.ppn_persen,
                    );
                    return {
                      id: item.id,
                      barang: namaProduk(item.produk_id),
                      qty: formatQty(item.qty),
                      hargaNet: formatRupiah(rupiahKeCents(item.harga_satuan)),
                      ppn: `${item.ppn_persen}%`,
                      jumlah: formatRupiah(rupiahKeCents(total.total)),
                    };
                  })}
                />

                {canKelola ? (
                  <PoActions
                    bisaBatalkan={bisaBatalkan}
                    catatanKonfirmasi={terpilih.header.catatanKonfirmasi}
                    dokumenId={terpilih.header.dokumenId}
                    versi={terpilih.header.versi}
                  />
                ) : null}

                <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section aria-labelledby="riwayat-po">
                  <h3 className={common.panelTitle} id="riwayat-po">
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
            ) : poId ? (
              <div>
                <h2 className={common.panelTitle}>PO tidak ditemukan</h2>
                <p className={common.emptyState}>
                  Purchase order tidak tersedia.
                </p>
                <Link className={buttonVariants({ variant: "outline" })} href={PATH_PO}>
                  Kembali ke daftar
                </Link>
              </div>
            ) : (
              <p className={common.emptyState}>
                Pilih PO untuk melihat detail, atau pilih permintaan siap
                diterbitkan untuk membuat PO baru.
              </p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
