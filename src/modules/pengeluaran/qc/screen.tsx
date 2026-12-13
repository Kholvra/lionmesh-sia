import { Notice } from "@/components/ui/alert/notice";
import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_QC,
} from "./format";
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
    return <NoPermissionState requiredRole="peran yang berwenang" teks="Peran Anda tidak memiliki akses ke QC bahan." />;
  }
  const data = await getQcPageData(profile.peran, penerimaanId);
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const namaProduk = (id: string): string => produkById.get(id)?.nama ?? id;

  const isi = (
    <>
      <section className="min-w-0 col-span-6 grid gap-[var(--space-4)]" aria-labelledby="daftar-qc">
        {data.error ? <Notice tone="error">{data.error}</Notice> : null}

        <QcDaftarTable
          headerBadge={`${data.daftar.length} dokumen`}
          headerDescription="Klik baris untuk mencatat atau melihat hasil QC"
          headerTitle="Penerimaan"
          rows={data.daftar}
          selectedId={penerimaanId}
        />
      </section>

      <section className="min-w-0 col-span-6" aria-label="Detail QC">
        {terpilih ? (
          <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <PanelHeader
              action={<StatusLabel status={terpilih.header.status} statuses={STATUS_QC} />}
              id="detail-qc"
              meta={`${terpilih.header.poNomor ?? "PO"} · ${formatTanggalSingkat(terpilih.header.tanggal)} · ${terpilih.header.gudangNama}`}
              title={terpilih.header.nomor}
            />

              {terpilih.header.status === "DITERIMA" && canQc ? (
                <QcForm
                  baris={terpilih.items.map((item) => ({
                    id: item.id,
                    label: namaProduk(item.produkId),
                    qtyDiterima: item.qtyDiterima,
                  }))}
                  // A new receipt needs a fresh form; qty state must not leak
                  // from the previously selected receipt.
                  key={terpilih.header.dokumenId}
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
                    <Notice title="Belum bisa mencatat QC" tone="info">
                      Hanya peran QC yang dapat mencatat hasil pemeriksaan. Anda
                      masuk sebagai {profile.peran ?? "tanpa peran"}; minta tech
                      lead memeriksa peran akun ini bila seharusnya QC.
                    </Notice>
                  ) : null}
                </>
              )}

              {terpilih.items.some(
                (item) =>
                  item.qtyLulus !== null &&
                  Number(item.qtyDiterima) - Number(item.qtyLulus) > 0,
              ) && canGudang ? (
                <section aria-labelledby="lokasi-pemisahan" className="min-w-0 grid gap-[var(--space-4)] pt-[var(--space-4)] border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]">
                  <PanelHeader
                    id="lokasi-pemisahan"
                    meta="Dicatat Gudang sebagai teks; tidak membuat mutasi stok."
                    title="Pemisahan barang gagal"
                  />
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

              <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

              <section className="min-w-0" aria-labelledby="riwayat-qc">
                <PanelHeader
                  id="riwayat-qc"
                  meta={`${terpilih.riwayat.length} catatan`}
                  title="Riwayat status"
                />
                {terpilih.riwayat.length === 0 ? (
                  <EmptyState
                    title="Belum ada riwayat status."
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
        ) : penerimaanId ? (
          <EmptyState
            actionHref={PATH_QC}
            actionLabel="Kembali ke daftar"
            message="Dokumen penerimaan tidak tersedia."
            title="Penerimaan tidak ditemukan"
            variant="compact"
          />
        ) : (
          <EmptyState
            message="Pilih penerimaan untuk mencatat atau melihat hasil QC."
            title="Belum ada penerimaan dipilih"
            variant="compact"
          />
        )}
      </section>
    </>
  );

  return (
    <section aria-label="QC bahan" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Catat qty lulus dan gagal per baris penerimaan. Qty lulus masuk stok dan jurnal dalam satu transaksi; qty gagal dipisahkan dan bisa diretur."
        title="QC bahan"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">{isi}</div>
    </section>
  );
}
