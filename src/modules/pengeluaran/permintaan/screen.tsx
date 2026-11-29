import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import type { StatusOption } from "@/components/ui";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/auth/types";
import { cekIzin } from "@/lib/auth/permissions";
import { formatRupiah } from "@/lib/format/money";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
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
import { getPermintaanPageData } from "./queries";

type Props = {
  profile: Profile;
  permintaanId?: string;
  mode?: string;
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

  return (
    <section aria-label="Permintaan pembelian" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        description="Ajukan kebutuhan barang dari Gudang atau Produksi. Purchasing memeriksa antrean, lalu meneruskan permintaan untuk persetujuan."
        title="Permintaan pembelian"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <section className="min-w-0 col-span-6" aria-labelledby="daftar-permintaan">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <PanelHeader
              action={
                canAjukan ? (
                  <Button
                    render={<Link href={`${PATH_PERMINTAAN}?mode=baru`} />}
                    size="sm"
                    variant="link"
                  >
                    <span>Tambah permintaan</span>
                    <ArrowRight aria-hidden="true" />
                  </Button>
                ) : null
              }
              id="daftar-permintaan"
              meta={`${data.daftar.length} permintaan · Aktor: ${labelAktor(profile.peran)}`}
              title="Antrean permintaan"
            />

            <PermintaanTable
              errorMessage={data.error ?? undefined}
              rows={data.daftar}
              selectedId={permintaanId}
            />
          </div>
        </section>

        <section className="min-w-0 col-span-6" aria-label="Detail permintaan">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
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
                    <StatusLabel
                      status={terpilih.header.status}
                      statuses={STATUS_PERMINTAAN}
                    />
                  }
                  meta={`Diajukan oleh ${terpilih.header.pemohonNama} · ${formatTanggal(terpilih.header.createdAt)}`}
                  title={terpilih.header.nomor}
                />

                <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Gudang tujuan</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {gudangById.get(terpilih.header.gudangId)?.nama ?? "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Tanggal butuh</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {formatTanggalSingkat(terpilih.header.tanggalButuh)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Referensi produksi</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.woId ?? "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Estimasi nilai</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.nominal === null
                        ? "Belum diisi"
                        : formatRupiah(rupiahKeCents(terpilih.header.nominal))}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Keterangan</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.keterangan ?? "—"}
                    </dd>
                  </div>
                </dl>

                <ul className="grid gap-[var(--space-2)] mt-[var(--space-4)] mr-0 mb-0 ml-0 p-0 list-none" aria-label="Barang yang diminta">
                  {terpilih.detail.map((item) => (
                    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-[var(--space-3)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]" key={item.id}>
                      <span className="wrap-anywhere font-semibold">
                        {produkById.get(item.produk_id)?.nama ?? item.produk_id}
                      </span>
                      <span className="tabular-nums text-[color:var(--text-secondary)]">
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

                <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section aria-labelledby="riwayat-permintaan">
                  <PanelHeader id="riwayat-permintaan" title="Riwayat status" />
                  {terpilih.riwayat.length === 0 ? (
                    <EmptyState judul="Belum ada riwayat." teks="" variant="inline" />
                  ) : (
                    <ol className="grid gap-[var(--space-2)] mt-[var(--space-3)] mr-0 mb-0 ml-0 p-0 list-none">
                      {terpilih.riwayat.map((item) => (
                        <li className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]" key={item.id}>
                          <span className="text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)]">
                            {labelAksi(item.aksi)} · {item.status_asal ?? "—"} →{" "}
                            {item.status_tujuan}
                            {item.level !== null ? ` · jenjang ${item.level}` : ""}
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
