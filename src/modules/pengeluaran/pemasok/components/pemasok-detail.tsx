import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Notice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import type { Pemasok, RiwayatStatusPemasok } from "@/core/pemasok";
import { formatRupiah } from "@/lib/format/money";
import { PATH_PEMASOK } from "../constants";
import {
  formatPersen,
  formatTanggal,
  labelAksi,
  rupiahKeCents,
  STATUS_PEMASOK,
  statusPemasok,
} from "../format";
import { PemasokStatusButton } from "./pemasok-status-button";

type PemasokDetailProps = {
  pemasok: Pemasok;
  riwayat: readonly RiwayatStatusPemasok[];
  riwayatError: string | null;
  canManage: boolean;
  canReadPic: boolean;
};

type StatusOption = { value: string; label: string; tone: BadgeTone };

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly StatusOption[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge className="font-semibold" color={option.tone} size="sm" type="color">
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
      <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">{label}</dt>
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

function RiwayatItem({ item }: { item: RiwayatStatusPemasok }) {
  const statusTransition =
    item.status_lama && item.status_baru
      ? `${item.status_lama} → ${item.status_baru}`
      : item.status_baru;

  return (
    <li className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]">
      <span className="text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)]">{labelAksi(item.aksi)}</span>
      {statusTransition ? (
        <span className="text-[color:var(--text-secondary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">{statusTransition}</span>
      ) : null}
      <span className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
        {item.actor_nama} · {formatTanggal(item.created_at)}
      </span>
    </li>
  );
}

export function PemasokDetail({
  canManage,
  canReadPic,
  pemasok,
  riwayat,
  riwayatError,
}: PemasokDetailProps) {
  return (
    <div>
      <PanelHeader
        action={
          <StatusLabel
            status={statusPemasok(pemasok.aktif)}
            statuses={STATUS_PEMASOK}
          />
        }
        meta={`Diperbarui ${formatTanggal(pemasok.updated_at)}`}
        title={pemasok.nama}
      />

      {canManage ? (
        <div className="flex flex-wrap items-center gap-[var(--space-3)]">
          <Button
            className="px-0"
            render={
              <Link
                href={`${PATH_PEMASOK}?pemasok=${pemasok.id}&mode=edit`}
              />
            }
            size="sm"
            variant="link"
          >
            Ubah data
            <ArrowRight aria-hidden="true" />
          </Button>
          <PemasokStatusButton
            aktif={pemasok.aktif}
            key={pemasok.id}
            nama={pemasok.nama}
            pemasokId={pemasok.id}
          />
        </div>
      ) : null}

      <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
        <DetailItem label="Termin pembayaran" value={`${pemasok.termin_hari} hari`} />
        <DetailItem
          label="Toleransi harga"
          numeric
          value={formatPersen(pemasok.toleransi_persen)}
        />
        <DetailItem
          label="Toleransi nominal"
          numeric
          value={formatRupiah(rupiahKeCents(pemasok.toleransi_nominal))}
        />
        <DetailItem label="NPWP" value={pemasok.npwp ?? "—"} />
        <DetailItem label="Alamat" value={pemasok.alamat ?? "—"} />
        <DetailItem
          label="Kontak perusahaan"
          value={pemasok.kontak_perusahaan ?? "—"}
        />
        {canReadPic ? (
          <>
            <DetailItem
              label="Nama PIC"
              value={pemasok.kontak_pic_nama ?? "—"}
            />
            <DetailItem
              label="Telepon PIC"
              value={pemasok.kontak_pic_telepon ?? "—"}
            />
          </>
        ) : null}
      </dl>

      <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

      <section aria-labelledby="riwayat-pemasok">
        <PanelHeader
          id="riwayat-pemasok"
          meta={`${riwayat.length} catatan`}
          title="Riwayat status"
        />

        {riwayatError ? (
          <Notice tone="danger">Riwayat status gagal dimuat: {riwayatError}</Notice>
        ) : riwayat.length === 0 ? (
          <EmptyState
            judul="Belum ada riwayat status"
            teks="Perubahan status pemasok akan tercatat di sini."
            variant="inline"
          />
        ) : (
          <ol className="grid gap-[var(--space-3)] m-0 p-0 list-none">
            {riwayat.map((item) => (
              <RiwayatItem item={item} key={item.id} />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
