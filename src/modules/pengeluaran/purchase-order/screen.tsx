import Link from "next/link";

import { StatusBadge, submitButtonClassName } from "@/components/ui";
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
import common from "../permintaan/permintaan.module.css";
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
    <section aria-label="Purchase order" className={common.page}>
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

      <div className={common.layout}>
        <div>
          <section className={common.listPanel} aria-labelledby="daftar-po">
            <div className={common.panelCard}>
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
            <div className={common.panelCard}>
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

        <section className={common.panel} aria-label="Detail purchase order">
          <div className={common.panelCard}>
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
                  <StatusBadge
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
                  <StatusBadge
                    status={terpilih.header.status}
                    statuses={STATUS_PO}
                  />
                </header>

                <dl className={common.details}>
                  <div className={common.detailItem}>
                    <dt className={common.detailLabel}>Total dokumen</dt>
                    <dd className={common.detailValue}>
                      {terpilih.header.nominal === null
                        ? "—"
                        : formatRupiah(rupiahKeCents(terpilih.header.nominal))}
                    </dd>
                  </div>
                  <div className={common.detailItem}>
                    <dt className={common.detailLabel}>Konfirmasi pemasok</dt>
                    <dd className={common.detailValue}>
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

                <hr className={common.sectionDivider} />

                <section aria-labelledby="riwayat-po">
                  <h3 className={common.panelTitle} id="riwayat-po">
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
            ) : poId ? (
              <div>
                <h2 className={common.panelTitle}>PO tidak ditemukan</h2>
                <p className={common.emptyState}>
                  Purchase order tidak tersedia.
                </p>
                <Link className={submitButtonClassName({ variant: "secondary" })} href={PATH_PO}>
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
