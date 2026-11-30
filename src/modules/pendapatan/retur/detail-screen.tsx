import Link from "next/link";
import { notFound } from "next/navigation";

import {
  EmptyState,
  ErrorState,
  MetricCardGrid,
  NoPermissionState,
  Notice,
  PageHeader,
  PanelHeader,
} from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import {
  TableBody,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { ReturActions } from "./components/retur-actions";
import { formatAngka, formatRupiah, formatTanggal, formatWaktu } from "./format";
import { getReturDetail } from "./queries";
import { STATUS_RETUR_OPTIONS } from "./types";

type ReturDetailScreenProps = {
  profile: Profile;
  idOrNomor: string;
};

const PANEL_CLASS =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";
const LINK_CLASS = "font-semibold text-[color:var(--text-link)] no-underline hover:underline";

function StatusLabel({ status }: { status: string }) {
  const option = STATUS_RETUR_OPTIONS.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

function DetailItem({
  label,
  numeric = false,
  value,
}: {
  label: string;
  numeric?: boolean;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">
        {label}
      </dt>
      <dd
        className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${
          numeric ? "tabular-nums" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export async function ReturDetailScreen({
  profile,
  idOrNomor,
}: ReturDetailScreenProps) {
  const canCreate =
    cekIzin(profile.peran, "buat_pesanan") ||
    cekIzin(profile.peran, "buat_pengiriman");
  const canApprove = cekIzin(profile.peran, "setujui_retur_penjualan");
  const canQc = cekIzin(profile.peran, "periksa_qc_barang_retur");
  const canView = cekIzin(profile.peran, "lihat_piutang");

  if (!canCreate && !canApprove && !canQc && !canView) {
    return (
      <section
        aria-label="Detail retur"
        className="w-full max-w-[var(--layout-content-max)] mx-auto"
      >
        <div className={PANEL_CLASS}>
          <NoPermissionState
            judul="Akses ditolak"
            requiredRole="Penjualan, Gudang, Accounting, QC, atau Manajemen"
            teks="Anda tidak memiliki izin untuk melihat rincian retur penjualan."
            variant="compact"
          />
        </div>
      </section>
    );
  }

  const { detail, error, barangError, riwayatError } =
    await getReturDetail(idOrNomor);
  if (error) {
    return (
      <section
        aria-label="Detail retur"
        className="w-full max-w-[var(--layout-content-max)] mx-auto"
      >
        <PageHeader
          breadcrumb={[{ label: "Siklus Pendapatan" }, { label: "Retur Penjualan" }]}
          title="Detail retur"
        />
        <div className={PANEL_CLASS}>
          <ErrorState
            judul="Detail retur gagal dimuat"
            teks={error}
            variant="compact"
          />
        </div>
      </section>
    );
  }
  if (!detail) {
    notFound();
  }

  const isCreator = detail.createdBy === profile.id;

  return (
    <section
      aria-label={`Detail Retur ${detail.nomor}`}
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        actions={<StatusLabel status={detail.status} />}
        breadcrumb={[
          { label: "Siklus Pendapatan" },
          { label: "Retur Penjualan" },
          { label: detail.nomor },
        ]}
        description={
          <>
            Faktur Asal:{" "}
            <Link
              className={LINK_CLASS}
              href={`/pendapatan/faktur/${encodeURIComponent(detail.fakturNomor)}`}
            >
              {detail.fakturNomor}
            </Link>{" "}
            · Tanggal Retur: {formatTanggal(detail.tanggal)} · Alasan:{" "}
            {detail.alasan}
          </>
        }
        title={detail.nomor}
      />

      <MetricCardGrid
        columns={4}
        items={[
          {
            label: "Pelanggan",
            value: detail.pelangganNama,
            hint: detail.pelangganKode,
          },
          {
            label: "Sisa Piutang Faktur",
            value: formatRupiah(detail.sisaPiutangFaktur),
          },
          {
            label: "Total Kredit Memo",
            value:
              detail.status === "SELESAI"
                ? formatRupiah(detail.totalKreditMemo)
                : "-",
          },
          {
            label: "Jumlah Baris Barang",
            value: `${detail.items.length} item`,
          },
        ]}
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="min-w-0 col-span-8">
          {(detail.status === "DITOLAK" || detail.status === "DIBATALKAN") &&
          detail.alasanTolak ? (
            <Notice tone="danger" variant="bordered">
              <strong>
                {detail.status === "DITOLAK" ? "Ditolak:" : "Dibatalkan:"}
              </strong>{" "}
              {detail.alasanTolak}
            </Notice>
          ) : null}

          {detail.qcCatatan ? (
            <Notice tone="info" variant="bordered">
              <strong>Catatan QC:</strong> {detail.qcCatatan}
            </Notice>
          ) : null}

          <div className={PANEL_CLASS}>
            <PanelHeader
              meta="Stok masuk dan kredit memo hanya dihitung untuk qty lulus QC."
              title="Rincian Barang Retur"
            />

            {barangError ? (
              <Notice tone="danger">{barangError}</Notice>
            ) : null}

            <TableRoot aria-label="Rincian Barang Retur" size="sm">
              <TableHeader>
                <TableHead isRowHeader label="Produk & Gudang" />
                <TableHead label="Qty Diajukan" />
                <TableHead label="Qty Lulus QC" />
                <TableHead label="Harga" />
                <TableHead label="Kredit Memo" />
              </TableHeader>
              <TableBody>
                {detail.items.length === 0 ? (
                  <TableEmptyState
                    colSpan={5}
                    description="Barang retur belum tersedia untuk dokumen ini."
                    message="Belum ada barang retur."
                  />
                ) : (
                  detail.items.map((it) => (
                    <TableRow id={it.id} key={it.id}>
                      <TableCell>
                        <div className="font-medium">{it.produkNama}</div>
                        <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)]">
                          {it.produkKode} · {it.gudangNama} ({it.satuanKode})
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {formatAngka(it.qtyRetur)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {detail.status === "SELESAI" ||
                        detail.status === "DITOLAK"
                          ? formatAngka(it.qtyLulus)
                          : "-"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {formatRupiah(it.hargaSatuan)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {detail.status === "SELESAI"
                          ? formatRupiah(it.total)
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </TableRoot>

            {detail.status === "SELESAI" ? (
              <dl className="grid gap-[var(--space-2)] m-0 mt-[var(--space-5)] pt-[var(--space-4)] ml-auto max-w-[var(--dialog-confirm-width)] border-t border-[length:var(--border-width-default)] border-[color:var(--border-subtle)]">
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt>DPP Retur</dt>
                  <dd className="m-0 tabular-nums">
                    {formatRupiah(detail.totalDpp)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt>PPN Retur ({(detail.tarifPpnFaktur * 100).toFixed(0)}%)</dt>
                  <dd className="m-0 tabular-nums">
                    {formatRupiah(detail.totalPpn)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-3)] pt-[var(--space-3)] mt-[var(--space-2)] border-t border-[length:var(--border-width-default)] border-[var(--border-input)] font-semibold text-[length:var(--font-size-section)]">
                  <dt>Total Kredit Memo</dt>
                  <dd className="m-0 tabular-nums">
                    {formatRupiah(detail.totalKreditMemo)}
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>
        </div>

        <div className="min-w-0 col-span-4">
          <div className={PANEL_CLASS}>
            <PanelHeader
              meta="Persetujuan Accounting, QC, dan referensi jurnal"
              title="Informasi & Aksi"
            />

            <dl className="grid gap-[var(--space-3)] m-0">
              <DetailItem label="Nomor Retur" value={detail.nomor} />
              <DetailItem
                label="Jurnal Kredit Memo"
                numeric
                value={
                  detail.jurnalKreditMemoId
                    ? detail.jurnalKreditMemoId.slice(0, 8)
                    : "-"
                }
              />
              <DetailItem
                label="Jurnal Pembalik HPP"
                numeric
                value={
                  detail.jurnalHppId ? detail.jurnalHppId.slice(0, 8) : "-"
                }
              />
            </dl>

            <ReturActions
              canApprove={canApprove}
              canQc={canQc}
              isCreator={isCreator}
              items={detail.items}
              nomor={detail.nomor}
              returId={detail.id}
              status={detail.status}
            />
          </div>

          <div className={`${PANEL_CLASS} mt-[var(--space-6)]`}>
            <PanelHeader title="Riwayat Status" />

            {riwayatError ? <Notice tone="danger">{riwayatError}</Notice> : null}

            {detail.riwayat.length === 0 ? (
              <EmptyState judul="Belum ada riwayat status." variant="inline" />
            ) : (
              <ul className="grid gap-[var(--space-4)] list-none m-0 p-0">
                {detail.riwayat.map((item) => (
                  <li
                    className="pl-[var(--space-4)] border-l border-[length:var(--border-width-default)] border-[var(--border-input)]"
                    key={item.id}
                  >
                    <p className="m-0 font-semibold text-[color:var(--text-primary)]">
                      {item.status_asal ? `${item.status_asal} → ` : ""}
                      {item.status_tujuan}
                    </p>
                    <p className="m-0 mt-[var(--space-1)] text-[color:var(--text-muted)] text-[length:var(--font-size-caption)]">
                      Aksi: {item.aksi} · {formatWaktu(item.created_at)}
                    </p>
                    {item.alasan ? (
                      <p className="m-0 mt-[var(--space-1)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body)]">
                        {item.alasan}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
