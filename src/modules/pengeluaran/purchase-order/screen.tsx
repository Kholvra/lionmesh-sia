import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  labelStatusDokumen,
  STATUS_PERMINTAAN_PO,
  STATUS_PO,
} from "./format";
import { barisDariPermintaan, hitungTotalPo, totalQty } from "./baris";
import { DetailBarangPoTable } from "./components/detail-barang-table";
import { PermintaanSiapTable } from "./components/permintaan-siap-table";
import { PoActions } from "./components/po-actions";
import { PoForm } from "./components/po-form";
import { PoTable } from "./components/po-table";
import { PATH_PO } from "./constants";
import { PATH_PEMILIHAN } from "../pemilihan/constants";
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

  const statusPo = terpilih?.header.status ?? null;
  const bisaKonfirmasi = canKelola && statusPo === "DITERBITKAN";
  const bisaBatalkan = canKelola && statusPo === "DITERBITKAN";

  // A stale request row can still be open after its PO was issued; show the
  // existing PO instead of a form that can only fail with "sudah punya PO".
  const poTerkait = permintaanId
    ? data.daftar.find((po) => po.permintaanId === permintaanId)
    : undefined;

  return (
    <section aria-label="Purchase order" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Terbitkan PO dari permintaan yang pemasoknya sudah ditetapkan, catat konfirmasi pemasok, dan batalkan sebelum ada penerimaan."
        title="Purchase order"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="min-w-0 col-span-6 grid gap-[var(--space-6)]">
          <section className="min-w-0" aria-labelledby="daftar-po">
            <PoTable
              errorMessage={data.error ?? undefined}
              headerBadge={`${data.daftar.length} PO`}
              headerDescription="Klik baris untuk melihat detail"
              headerTitle="Daftar purchase order"
              rows={data.daftar}
              selectedId={poId}
            />
          </section>

          <section className="min-w-0" aria-labelledby="siap-po">
            <PermintaanSiapTable
              headerBadge={`${data.siapDiterbitkan.length} permintaan`}
              headerDescription="Status pemasok ditetapkan · Klik baris untuk menerbitkan PO"
              headerTitle="Permintaan siap diterbitkan"
              rows={data.siapDiterbitkan}
              selectedId={permintaanId}
            />
          </section>
        </div>

        <section className="min-w-0 col-span-6" aria-label="Detail purchase order">
          {permintaan ? (
            <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <PanelHeader
                action={
                  <StatusLabel
                    status={permintaan.header.status}
                    statuses={STATUS_PERMINTAAN_PO}
                  />
                }
                id="detail-permintaan-po"
                meta={`Terbitkan PO untuk ${permintaan.pemasokTerpilihNama ?? "—"} · butuh ${formatQty(totalQty(permintaan.items))} barang · tanggal butuh ${formatTanggalSingkat(permintaan.header.tanggalButuh)}`}
                title={permintaan.header.nomor}
              />

              {poTerkait ? (
                <EmptyState
                  actionHref={`${PATH_PO}?po=${poTerkait.dokumenId}`}
                  actionLabel="Buka PO"
                  message={`PO ${poTerkait.nomor} sudah terbit untuk permintaan ini. Buka PO untuk melihat detail atau lanjut ke Penerimaan barang.`}
                  title="Permintaan ini sudah punya PO"
                  variant="compact"
                />
              ) : barisForm.length === 0 ? (
                <EmptyState
                  actionHref={
                    canKelola
                      ? `${PATH_PEMILIHAN}?permintaan=${permintaan.header.dokumenId}`
                      : undefined
                  }
                  actionLabel={canKelola ? "Buka Pemilihan pemasok" : undefined}
                  message={
                    canKelola
                      ? "Pemasok ini belum punya harga untuk semua barang. Lengkapi harga pembanding di Pemilihan pemasok, lalu kembali ke halaman ini."
                      : "Harga pembanding pemasok ini belum lengkap. Hubungi Purchasing."
                  }
                  title="Harga pembanding belum lengkap"
                  variant="compact"
                />
              ) : canKelola ? (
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
                <EmptyState
                  message="Hanya Purchasing yang dapat menerbitkan PO."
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
                    statuses={STATUS_PO}
                  />
                }
                id="detail-po"
                meta={`${terpilih.header.pemasokNama} · ${formatTanggalSingkat(terpilih.header.tanggal)}${terpilih.header.permintaanNomor ? ` · dari ${terpilih.header.permintaanNomor}` : ""}`}
                title={terpilih.header.nomor}
              />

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

                {canKelola ? (
                  <PoActions
                    bisaBatalkan={bisaBatalkan}
                    bisaKonfirmasi={bisaKonfirmasi}
                    catatanKonfirmasi={terpilih.header.catatanKonfirmasi}
                    dokumenId={terpilih.header.dokumenId}
                    versi={terpilih.header.versi}
                  />
                ) : null}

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

                <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section className="min-w-0" aria-labelledby="riwayat-po">
                  <PanelHeader
                    id="riwayat-po"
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
                            {labelAksi(item.aksi)} · {labelStatusDokumen(item.status_asal)} →{" "}
                            {labelStatusDokumen(item.status_tujuan)}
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
          ) : poId ? (
            <EmptyState
              actionHref={PATH_PO}
              actionLabel="Kembali ke daftar"
              message="Purchase order tidak tersedia."
              title="PO tidak ditemukan"
              variant="compact"
            />
          ) : (
            <EmptyState
              message="Pilih PO untuk melihat detail, atau pilih permintaan siap diterbitkan untuk membuat PO baru."
              title="Belum ada PO dipilih"
              variant="compact"
            />
          )}
        </section>
      </div>
    </section>
  );
}
