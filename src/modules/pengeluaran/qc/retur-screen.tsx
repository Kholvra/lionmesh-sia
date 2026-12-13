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
  STATUS_RETUR,
} from "./format";
import { ReturActions } from "./components/retur-actions";
import { ReturDaftarTable } from "./components/retur-daftar-table";
import { ReturDetailBarangTable } from "./components/retur-detail-barang-table";
import { ReturForm } from "./components/retur-form";
import { ReturKandidatTable } from "./components/retur-kandidat-table";
import { PATH_RETUR } from "./constants";
import { getReturPageData } from "./queries";

type Props = {
  profile: Profile;
  returId?: string;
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

export async function ReturScreen({ penerimaanId, profile, returId }: Props) {
  const canAjukan = cekIzin(profile.peran, "ajukan_retur_pemasok");
  const canPutuskan = cekIzin(profile.peran, "setujui_retur_pemasok");
  if (!cekIzin(profile.peran, "lihat_hasil_qc")) {
    return <NoPermissionState requiredRole="peran yang berwenang" teks="Peran Anda tidak memiliki akses ke retur pemasok." />;
  }
  const data = await getReturPageData(profile.peran, { returId, penerimaanId });

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const namaProduk = (id: string): string => produkById.get(id)?.nama ?? id;
  const satuanProduk = (id: string): string =>
    produkById.get(id)?.satuan_dasar_kode ?? "";
  const terpilih = data.terpilih;
  const dipilih = data.penerimaan;

  const isi = (
    <>
      <div className="min-w-0 col-span-6 grid gap-[var(--space-6)]">
        <section className="min-w-0 grid gap-[var(--space-4)]" aria-labelledby="daftar-retur">
          {data.error ? <Notice tone="error">{data.error}</Notice> : null}

          <ReturDaftarTable
            headerBadge={`${data.daftar.length} dokumen`}
            headerDescription="Klik baris untuk melihat detail"
            headerTitle="Daftar retur"
            rows={data.daftar}
            selectedId={returId}
          />
        </section>

        <section className="min-w-0" aria-labelledby="penerimaan-gagal">
          <ReturKandidatTable
            headerBadge={`${data.kandidat.length} penerimaan`}
            headerDescription="Klik penerimaan untuk mengajukan retur atas qty gagal"
            headerTitle="Penerimaan dengan hasil QC"
            rows={data.kandidat}
            selectedId={penerimaanId}
          />
        </section>
      </div>

      <section className="min-w-0 col-span-6" aria-label="Detail retur">
        {dipilih ? (
          <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <PanelHeader
              id="detail-kandidat-retur"
              meta={`Ajukan retur untuk ${dipilih.header.poNomor ?? "penerimaan"} · ${formatTanggalSingkat(dipilih.header.tanggal)}`}
              title={dipilih.header.nomor}
            />

            {canAjukan ? (
              <ReturForm
                baris={dipilih.items.map((item) => ({
                  penerimaanItemId: item.id,
                  label: namaProduk(item.produkId),
                  qtyGagalTersedia: item.qtyGagalTersedia,
                  satuan: satuanProduk(item.produkId),
                }))}
                penerimaanId={dipilih.header.dokumenId}
              />
            ) : (
              <EmptyState
                message="Hanya Purchasing yang dapat mengajukan retur."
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
                  statuses={STATUS_RETUR}
                />
              }
              id="detail-retur"
              meta={`${terpilih.header.penerimaanNomor ?? "Penerimaan"} · ${terpilih.header.pemasokNama}`}
              title={terpilih.header.nomor}
            />

              <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                <div className="min-w-0">
                  <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Alasan retur</dt>
                  <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                    {terpilih.header.alasan ?? "—"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Diajukan</dt>
                  <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                    {formatTanggal(terpilih.header.createdAt)}
                  </dd>
                </div>
              </dl>

              <ReturDetailBarangTable
                rows={terpilih.items.map((item) => ({
                  id: item.id,
                  barang: namaProduk(item.produkId),
                  qty: formatQty(item.qty),
                  satuan: satuanProduk(item.produkId),
                }))}
              />

              <ReturActions
                bisaBatal={canAjukan}
                bisaPutuskan={canPutuskan}
                dokumenId={terpilih.header.dokumenId}
                status={terpilih.header.status}
                versi={terpilih.header.versi}
              />

              <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

              <section className="min-w-0" aria-labelledby="riwayat-retur">
                <PanelHeader
                  id="riwayat-retur"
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
        ) : returId || penerimaanId ? (
          <EmptyState
            actionHref={PATH_RETUR}
            actionLabel="Kembali ke daftar"
            message="Dokumen retur atau penerimaan tidak tersedia."
            title="Dokumen tidak ditemukan"
            variant="compact"
          />
        ) : (
          <EmptyState
            message="Pilih retur untuk melihat detail, atau pilih penerimaan untuk mengajukan retur baru."
            title="Belum ada retur dipilih"
            variant="compact"
          />
        )}
      </section>
    </>
  );

  return (
    <section aria-label="Retur pemasok" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Ajukan pengembalian bahan yang gagal QC. Retur tidak mengubah stok, jurnal, atau utang; hanya jejak keputusan pengembalian."
        title="Retur pemasok"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">{isi}</div>
    </section>
  );
}
