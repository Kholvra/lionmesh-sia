import Link from "next/link";

import { Notice } from "@/components/ui/alert/notice";
import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { buttonVariants } from "@/components/ui/button";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_RETUR,
} from "./format";
import { common } from "@/modules/pengeluaran/ui/kelas";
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
  const terpilih = data.terpilih;
  const dipilih = data.penerimaan;

  const isi = (
    <>
      <div className="min-w-0 col-span-6">
        <section aria-labelledby="daftar-retur">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <div className={common.panelHeader}>
              <div>
                <h2 className={common.panelTitle} id="daftar-retur">
                  Daftar retur
                </h2>
                <p className={common.panelMeta}>
                  {data.daftar.length} dokumen · Aktor: {labelAktor(profile.peran)}
                </p>
              </div>
            </div>

            {data.error ? <Notice tone="error">{data.error}</Notice> : null}

            <ReturDaftarTable rows={data.daftar} />
          </div>
        </section>

        <section
          aria-labelledby="penerimaan-gagal"
          style={{ marginTop: "var(--space-6)" }}
        >
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <div className={common.panelHeader}>
              <div>
                <h2 className={common.panelTitle} id="penerimaan-gagal">
                  Penerimaan dengan hasil QC
                </h2>
                <p className={common.panelMeta}>
                  Pilih penerimaan untuk mengajukan retur atas qty gagal.
                </p>
              </div>
            </div>

            <ReturKandidatTable rows={data.kandidat} />
          </div>
        </section>
      </div>

      <section className="min-w-0 col-span-6" aria-label="Detail retur">
        <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
          {dipilih ? (
            <>
              <header className={common.detailHeader}>
                <div>
                  <h2 className={common.detailNumber}>{dipilih.header.nomor}</h2>
                  <p className={common.detailSubtitle}>
                    Ajukan retur untuk {dipilih.header.poNomor ?? "penerimaan"} ·{" "}
                    {formatTanggalSingkat(dipilih.header.tanggal)}
                  </p>
                </div>
              </header>

              {canAjukan ? (
                <ReturForm
                  baris={dipilih.items.map((item) => ({
                    penerimaanItemId: item.id,
                    label: namaProduk(item.produkId),
                    qtyGagalTersedia: item.qtyGagalTersedia,
                  }))}
                  penerimaanId={dipilih.header.dokumenId}
                />
              ) : (
                <p className={common.emptyState}>
                  Hanya Purchasing yang dapat mengajukan retur.
                </p>
              )}
            </>
          ) : terpilih ? (
            <>
              <header className={common.detailHeader}>
                <div>
                  <h2 className={common.detailNumber}>{terpilih.header.nomor}</h2>
                  <p className={common.detailSubtitle}>
                    {terpilih.header.penerimaanNomor ?? "Penerimaan"} ·{" "}
                    {terpilih.header.pemasokNama}
                  </p>
                </div>
                <StatusLabel
                  status={terpilih.header.status}
                  statuses={STATUS_RETUR}
                />
              </header>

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
                }))}
              />

              <ReturActions
                bisaBatal={canAjukan}
                bisaPutuskan={canPutuskan}
                dokumenId={terpilih.header.dokumenId}
                status={terpilih.header.status}
                versi={terpilih.header.versi}
              />

              <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

              <section aria-labelledby="riwayat-retur">
                <h3 className={common.panelTitle} id="riwayat-retur">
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
          ) : returId || penerimaanId ? (
            <div>
              <h2 className={common.panelTitle}>Dokumen tidak ditemukan</h2>
              <Link className={buttonVariants({ variant: "outline" })} href={PATH_RETUR}>
                Kembali ke daftar
              </Link>
            </div>
          ) : (
            <p className={common.emptyState}>
              Pilih retur untuk melihat detail, atau pilih penerimaan untuk
              mengajukan retur baru.
            </p>
          )}
        </div>
      </section>
    </>
  );

  return (
    <section aria-label="Retur pemasok" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <header className={common.header}>
        <div>
          <p className={common.breadcrumb}>Siklus Pengeluaran / Retur Pemasok</p>
          <h1 className={common.title}>Retur pemasok</h1>
          <p className={common.description}>
            Ajukan pengembalian bahan yang gagal QC. Retur tidak mengubah stok,
            jurnal, atau utang; hanya jejak keputusan pengembalian.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">{isi}</div>
    </section>
  );
}
