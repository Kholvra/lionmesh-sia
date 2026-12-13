import { notFound } from "next/navigation";

import { Notice } from "@/components/ui/alert/notice";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState, ErrorState } from "@/components/ui/states";
import {
  TableBody,
  TableCardRoot,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PesananBaruScreen } from "./baru-screen";
import { AlokasiStokPanel } from "./components/alokasi-stok-panel";
import { PesananActions } from "./components/pesanan-actions";
import { formatAngka, formatRupiah, formatTanggal, formatWaktu } from "./format";
import { getKetersediaanPesananData, getPesananDetail } from "./queries";
import { STATUS_PESANAN_OPTIONS } from "./types";

type PesananDetailScreenProps = {
  profile: Profile;
  pesananId: string;
  mode?: string;
};

const PANEL =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

function BarisTotal({
  label,
  nilai,
  kuat = false,
}: {
  label: string;
  nilai: string;
  kuat?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-[var(--space-4)] py-[var(--space-1)]">
      <dt
        className={
          kuat
            ? "font-semibold text-[color:var(--text-primary)]"
            : "text-[color:var(--text-secondary)]"
        }
      >
        {label}
      </dt>
      <dd className="m-0 tabular-nums">{nilai}</dd>
    </div>
  );
}

export async function PesananDetailScreen({
  profile,
  pesananId,
  mode,
}: PesananDetailScreenProps) {
  if (!profile.peran) {
    return (
      <NoPermissionState
        judul="Akses ditolak"
        requiredRole="pengguna dengan peran aktif"
        teks="Peran Anda tidak memiliki akses ke dokumen pesanan penjualan. Hubungi administrator bila akses ini dibutuhkan."
      />
    );
  }

  const hasil = await getPesananDetail(pesananId);
  if (hasil.error) {
    return (
      <ErrorState
        judul="Detail pesanan gagal dimuat"
        teks={hasil.error}
        variant="compact"
      />
    );
  }
  if (!hasil.detail) {
    notFound();
  }
  const detail = hasil.detail;

  const isCreator = detail.createdBy === profile.id;
  const canEdit = cekIzin(profile.peran, "buat_pesanan");
  const canVerify = cekIzin(profile.peran, "verifikasi_pesanan");
  const canOverride = cekIzin(profile.peran, "override_batas_kredit");
  const canCancel = cekIzin(profile.peran, "batalkan_pesanan");
  const canAllocate = cekIzin(profile.peran, "cek_alokasi_stok");

  const showStokPanel = [
    "VERIFIED",
    "MENUNGGU_STOK",
    "SIAP_KIRIM",
    "TERKIRIM_SEBAGIAN",
    "TERKIRIM",
  ].includes(detail.status);

  const ketersediaanData = showStokPanel
    ? await getKetersediaanPesananData(detail.id, detail.items)
    : null;

  if (
    mode === "edit" &&
    canEdit &&
    isCreator &&
    (detail.status === "DRAFT" || detail.status === "REVISI")
  ) {
    return <PesananBaruScreen initialPesanan={detail} profile={profile} />;
  }

  const totalExposureSetelahPesanan = detail.exposureSaatIni + detail.total;

  return (
    <section
      aria-label={`Detail Pesanan ${detail.nomor}`}
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        actions={
          <StatusBadge status={detail.status} statuses={STATUS_PESANAN_OPTIONS} />
        }
        breadcrumb={["Siklus Pendapatan", "Pesanan Penjualan", detail.nomor]}
        description={`Dibuat pada ${formatWaktu(detail.createdAt)} · Tarif PPN berlaku ${(detail.tarifPpn * 100).toFixed(0)}%`}
        title={detail.nomor}
      />

      <div className={`${PANEL} mb-[var(--space-6)]`}>
        <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0 md:grid-cols-4">
          <div className="grid gap-[var(--space-1)]">
            <dt className="text-[length:var(--font-size-label)] text-[color:var(--text-muted)]">Pelanggan</dt>
            <dd className="m-0 text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--text-primary)]">
              {detail.pelangganNama}
            </dd>
            <dd className="m-0 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              {detail.pelangganKode}
            </dd>
          </div>
          <div className="grid gap-[var(--space-1)]">
            <dt className="text-[length:var(--font-size-label)] text-[color:var(--text-muted)]">Tanggal pesanan</dt>
            <dd className="m-0 text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--text-primary)]">
              {formatTanggal(detail.tanggal)}
            </dd>
          </div>
          <div className="grid gap-[var(--space-1)]">
            <dt className="text-[length:var(--font-size-label)] text-[color:var(--text-muted)]">Total pesanan</dt>
            <dd className="m-0 text-[length:var(--font-size-body-sm)] font-semibold tabular-nums text-[color:var(--text-primary)]">
              {formatRupiah(detail.total)}
            </dd>
          </div>
          <div className="grid gap-[var(--space-1)]">
            <dt className="text-[length:var(--font-size-label)] text-[color:var(--text-muted)]">Termin pembayaran</dt>
            <dd className="m-0 text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--text-primary)]">
              {detail.terminHari} hari
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="col-span-8 min-w-0 grid gap-[var(--space-5)]">
          {detail.status === "MENUNGGU_PERSETUJUAN_KREDIT" ? (
            <Notice title="Menunggu persetujuan kredit (Manajemen)" tone="warning">
              Total exposure pelanggan ({formatRupiah(totalExposureSetelahPesanan)})
              melewati batas kredit ({formatRupiah(detail.batasKreditPelanggan)}).
            </Notice>
          ) : null}

          {detail.status === "REVISI" && detail.alasanRevisi ? (
            <Notice title="Perlu revisi" tone="warning">
              {detail.alasanRevisi}
            </Notice>
          ) : null}

          {detail.status === "DIBATALKAN" && detail.alasanBatal ? (
            <Notice title="Dibatalkan" tone="danger">
              {detail.alasanBatal}
            </Notice>
          ) : null}

          {detail.alasanOverride ? (
            <Notice title="Catatan override kredit" tone="success">
              {detail.alasanOverride}
            </Notice>
          ) : null}

          <div className={`${PANEL} min-w-0`}>
            <PanelHeader
              meta={`${detail.items.length} baris barang`}
              title="Rincian barang & nilai"
            />

            <TableCardRoot size="sm">
              <TableRoot aria-label="Rincian barang pesanan">
                <caption className="sr-only">Rincian barang pesanan</caption>
                <TableHeader>
                  <TableHead id="produk" label="Produk" />
                  <TableHead id="qty" label="Qty" />
                  <TableHead id="harga" label="Harga" />
                  <TableHead id="diskon" label="Diskon" />
                  <TableHead id="dpp" label="DPP" />
                  <TableHead id="ppn" label="PPN" />
                  <TableHead id="total" label="Total" />
                </TableHeader>
                <TableBody>
                  {detail.items.length === 0 ? (
                    <TableEmptyState
                      colSpan={7}
                      message="Pesanan ini belum memiliki baris barang."
                    />
                  ) : (
                    detail.items.map((item) => (
                      <TableRow id={item.id} key={item.id}>
                        <TableCell className="min-w-56">
                          <span className="grid gap-[var(--space-1)]">
                            <span className="font-medium">{item.produkNama}</span>
                            <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]">
                              {item.produkKode} · {item.satuanKode}
                            </span>
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatAngka(item.qty)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatRupiah(item.hargaSatuan)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatAngka(item.diskonPersen)}%
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatRupiah(item.dpp)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatRupiah(item.ppn)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatRupiah(item.total)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>

            <dl className="mt-[var(--space-5)] w-full pt-[var(--space-4)] border-t-[length:var(--border-width-default)] border-solid border-t-[color:var(--border-subtle)]">
              <BarisTotal
                label="Subtotal (nilai kotor)"
                nilai={formatRupiah(detail.nilaiKotor)}
              />
              <BarisTotal
                label="Total diskon"
                nilai={`- ${formatRupiah(detail.diskonTotal)}`}
              />
              <BarisTotal label="DPP" nilai={formatRupiah(detail.dpp)} />
              <BarisTotal
                label={`PPN (${(detail.tarifPpn * 100).toFixed(0)}%)`}
                nilai={formatRupiah(detail.ppn)}
              />
              <BarisTotal
                kuat
                label="Total pesanan"
                nilai={formatRupiah(detail.total)}
              />
            </dl>

            <div className="mt-[var(--space-5)] border-t-[length:var(--border-width-default)] border-solid border-t-[color:var(--border-subtle)] pt-[var(--space-4)]">
              <PesananActions
                canCancel={canCancel}
                canEdit={canEdit}
                canOverride={canOverride}
                canVerify={canVerify}
                isCreator={isCreator}
                nomor={detail.nomor}
                pesananId={detail.id}
                status={detail.status}
              />
            </div>
          </div>

          {ketersediaanData ? (
            <AlokasiStokPanel
              canAllocate={canAllocate}
              data={ketersediaanData}
              pesananId={detail.id}
              status={detail.status}
            />
          ) : null}
        </div>

        <div className="col-span-4 min-w-0">
          <div className={PANEL}>
            <PanelHeader
              meta="Jejak audit dokumen (terbaru dulu)"
              title="Riwayat status"
            />

            {detail.riwayat.length === 0 ? (
              <EmptyState
                judul="Belum ada catatan riwayat"
                teks="Perubahan status pesanan akan tercatat di sini."
                variant="inline"
              />
            ) : (
              <ol className="grid gap-[var(--space-3)] m-0 p-0 list-none">
                {detail.riwayat.map((item) => (
                  <li
                    className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]"
                    key={item.id}
                  >
                    <span className="text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] font-semibold text-[color:var(--text-primary)]">
                      {item.status_asal ? `${item.status_asal} → ` : ""}
                      {item.status_tujuan}
                    </span>
                    <span className="text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-secondary)]">
                      Aksi: {item.aksi} · {formatWaktu(item.created_at)}
                    </span>
                    {item.alasan ? (
                      <span className="text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]">
                        {item.alasan}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

    </section>
  );
}
