import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui";
import { TableActionLink } from "@/components/ui/table-action-link";
import type { Profile } from "@/lib/auth/types";
import { cekIzin } from "@/lib/auth/permissions";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { PermintaanActions } from "./components/permintaan-actions";
import { PermintaanForm } from "./components/permintaan-form";
import { PermintaanTable } from "./components/permintaan-table";
import { PATH_PERMINTAAN } from "./constants";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_PERMINTAAN,
} from "./format";
import styles from "./permintaan.module.css";
import { getPermintaanPageData } from "./queries";

type Props = {
  profile: Profile;
  permintaanId?: string;
  mode?: string;
};

export async function PermintaanScreen({ mode, permintaanId, profile }: Props) {
  const canAjukan = cekIzin(profile.peran, "ajukan_pr");
  const canPeriksa = cekIzin(profile.peran, "periksa_pr");
  const canSetujui = cekIzin(profile.peran, "setujui_pr");
  const data = await getPermintaanPageData(profile.peran, permintaanId);
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const satuanById = new Map(data.satuan.map((item) => [item.id, item]));
  const gudangById = new Map(data.gudang.map((item) => [item.id, item]));

  // A selected-but-unavailable document must reach the not-found branch.
  const tampilkanForm = canAjukan && (mode === "baru" || !permintaanId);

  if (data.aksesDitolak) {
    return (
      <section aria-label="Permintaan pembelian" className={styles.page}>
        <PageHeader
          description="Ajukan kebutuhan barang dari Gudang atau Produksi. Purchasing memeriksa antrean, lalu meneruskan permintaan untuk persetujuan."
          title="Permintaan pembelian"
        />
        <NoPermissionState requiredRole="Gudang, Produksi, Purchasing, atau Manajemen" />
      </section>
    );
  }

  return (
    <section aria-label="Permintaan pembelian" className={styles.page}>
      <PageHeader
        description="Ajukan kebutuhan barang dari Gudang atau Produksi. Purchasing memeriksa antrean, lalu meneruskan permintaan untuk persetujuan."
        title="Permintaan pembelian"
      />

      <div className={styles.layout}>
        <section className={styles.listPanel} aria-labelledby="daftar-permintaan">
          <div className={styles.panelCard}>
            <PanelHeader
              action={
                canAjukan ? (
                  <TableActionLink href={`${PATH_PERMINTAAN}?mode=baru`}>
                    Tambah permintaan
                  </TableActionLink>
                ) : null
              }
              id="daftar-permintaan"
              meta={`${data.daftar.length} permintaan · Aktor: ${profile.peran ?? "—"}`}
              title="Antrean permintaan"
            />

            <PermintaanTable
              errorMessage={data.error ?? undefined}
              rows={data.daftar}
              selectedId={permintaanId}
            />
          </div>
        </section>

        <section className={styles.panel} aria-label="Detail permintaan">
          <div className={styles.panelCard}>
            {tampilkanForm ? (
              <>
                <PanelHeader
                  meta="Nomor dokumen dibuat otomatis oleh core."
                  title="Tambah permintaan"
                />
                <PermintaanForm
                  gudang={data.gudang}
                  peran={profile.peran}
                  produk={data.produk}
                  satuan={data.satuan}
                />
              </>
            ) : terpilih ? (
              <>
                <PanelHeader
                  action={
                    <StatusBadge
                      status={terpilih.header.status}
                      statuses={STATUS_PERMINTAAN}
                    />
                  }
                  meta={`Diajukan oleh ${terpilih.header.pemohonNama} · ${formatTanggal(terpilih.header.createdAt)}`}
                  title={terpilih.header.nomor}
                />

                <dl className={styles.details}>
                  <div className={styles.detailItem}>
                    <dt className={styles.detailLabel}>Gudang tujuan</dt>
                    <dd className={styles.detailValue}>
                      {gudangById.get(terpilih.header.gudangId)?.nama ?? "—"}
                    </dd>
                  </div>
                  <div className={styles.detailItem}>
                    <dt className={styles.detailLabel}>Tanggal butuh</dt>
                    <dd className={styles.detailValue}>
                      {formatTanggalSingkat(terpilih.header.tanggalButuh)}
                    </dd>
                  </div>
                  <div className={styles.detailItem}>
                    <dt className={styles.detailLabel}>Referensi produksi</dt>
                    <dd className={styles.detailValue}>
                      {terpilih.header.woId ?? "—"}
                    </dd>
                  </div>
                  <div className={styles.detailItem}>
                    <dt className={styles.detailLabel}>Estimasi nilai</dt>
                    <dd className={styles.detailValue}>
                      {terpilih.header.nominal === null
                        ? "Belum diisi"
                        : formatRupiah(rupiahKeCents(terpilih.header.nominal))}
                    </dd>
                  </div>
                  <div className={styles.detailItem}>
                    <dt className={styles.detailLabel}>Keterangan</dt>
                    <dd className={styles.detailValue}>
                      {terpilih.header.keterangan ?? "—"}
                    </dd>
                  </div>
                </dl>

                <ul className={styles.itemList} aria-label="Barang yang diminta">
                  {terpilih.detail.map((item) => (
                    <li className={styles.itemRow} key={item.id}>
                      <span className={styles.itemName}>
                        {produkById.get(item.produk_id)?.nama ?? item.produk_id}
                      </span>
                      <span className={styles.itemQty}>
                        {formatQty(item.qty)} {satuanById.get(item.satuan_id)?.kode ?? ""}
                      </span>
                    </li>
                  ))}
                </ul>

                <PermintaanActions
                  actorId={profile.id}
                  canAjukan={canAjukan}
                  canPeriksa={canPeriksa}
                  canSetujui={canSetujui}
                  permintaan={terpilih.header}
                  transisi={data.transisi}
                />

                <hr className={styles.sectionDivider} />

                <section aria-labelledby="riwayat-permintaan">
                  <PanelHeader id="riwayat-permintaan" title="Riwayat status" />
                  {terpilih.riwayat.length === 0 ? (
                    <EmptyState judul="Belum ada riwayat." teks="" variant="inline" />
                  ) : (
                    <ol className={styles.historyList}>
                      {terpilih.riwayat.map((item) => (
                        <li className={styles.historyItem} key={item.id}>
                          <span className={styles.historyAction}>
                            {labelAksi(item.aksi)} · {item.status_asal ?? "—"} →{" "}
                            {item.status_tujuan}
                            {item.level !== null ? ` · jenjang ${item.level}` : ""}
                          </span>
                          <span className={styles.historyMeta}>
                            {formatTanggal(item.created_at)}
                            {item.alasan ? ` · ${item.alasan}` : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </>
            ) : permintaanId ? (
              <EmptyState
                judul="Permintaan tidak ditemukan"
                teks="Permintaan tidak tersedia atau bukan milik Anda."
                variant="compact"
              />
            ) : (
              <EmptyState
                judul="Belum ada permintaan dipilih"
                teks="Pilih permintaan dari antrean untuk melihat detail. Peran Anda tidak dapat mengajukan permintaan baru."
                variant="compact"
              />
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
