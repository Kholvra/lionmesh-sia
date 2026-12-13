import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Notice, PanelHeader } from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Pelanggan } from "@/core/pelanggan";
import { PATH_PELANGGAN } from "../constants";
import {
  formatRupiah,
  formatTanggal,
  formatTermin,
  STATUS_PELANGGAN_OPTIONS,
} from "../format";
import { BatasKreditForm } from "./batas-kredit-form";
import { PelangganStatusButton } from "./pelanggan-status-button";

type PelangganDetailProps = {
  pelanggan: Pelanggan;
  canManage: boolean;
  canManageCredit: boolean;
  canReadKontak: boolean;
};

function StatusLabel({ status }: { status: string }) {
  const option = STATUS_PELANGGAN_OPTIONS.find((candidate) => candidate.value === status);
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
  className,
}: {
  label: string;
  numeric?: boolean;
  value: string;
  className?: string;
}) {
  return (
    <div className={`min-w-0${className ? ` ${className}` : ""}`}>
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

const subheading =
  "m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export function PelangganDetail({
  pelanggan,
  canManage,
  canManageCredit,
  canReadKontak,
}: PelangganDetailProps) {
  return (
    <div className="grid gap-[var(--space-4)]">
      <PanelHeader
        action={<StatusLabel status={pelanggan.status} />}
        meta={`Kode: ${pelanggan.kodePelanggan}`}
        title={pelanggan.nama}
      />

      {canManage ? (
        <div className="flex flex-wrap items-center gap-[var(--space-3)]">
          <Button
            render={
              <Link
                href={`${PATH_PELANGGAN}?pelanggan=${pelanggan.id}&mode=edit`}
              />
            }
            size="sm"
            variant="outline"
          >
            Ubah data
            <ArrowRight aria-hidden="true" />
          </Button>
          <PelangganStatusButton
            id={pelanggan.id}
            nama={pelanggan.nama}
            status={pelanggan.status}
          />
        </div>
      ) : null}

      <section aria-labelledby="ketentuan-penjualan" className="grid gap-[var(--space-4)]">
        <h3 className={subheading} id="ketentuan-penjualan">
          Ketentuan penjualan
        </h3>
        <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
          <DetailItem
            label="Termin pembayaran"
            value={formatTermin(pelanggan.terminHari)}
          />
          <DetailItem
            label="Batas kredit"
            numeric
            value={formatRupiah(pelanggan.batasKredit)}
          />
          <DetailItem
            label="Terdaftar sejak"
            value={formatTanggal(pelanggan.createdAt)}
          />
          <DetailItem
            label="Terakhir diperbarui"
            value={formatTanggal(pelanggan.updatedAt)}
          />
        </dl>

        {canManageCredit ? (
          <BatasKreditForm
            batasKreditSaatIni={pelanggan.batasKredit}
            id={pelanggan.id}
            nama={pelanggan.nama}
          />
        ) : null}
      </section>

      <hr className="mt-[var(--space-2)] mr-0 mb-[var(--space-1)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

      <section aria-labelledby="kontak-pelanggan" className="grid gap-[var(--space-4)]">
        <h3 className={subheading} id="kontak-pelanggan">
          Informasi kontak dan pajak
        </h3>

        {canReadKontak ? (
          <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
            <DetailItem label="NPWP" value={pelanggan.npwp || "-"} />
            <DetailItem label="Telepon" value={pelanggan.telepon || "-"} />
            <DetailItem label="Email" value={pelanggan.email || "-"} />
            <DetailItem
              className="col-span-2"
              label="Alamat"
              value={pelanggan.alamat || "-"}
            />
          </dl>
        ) : (
          <Notice tone="info">
            Data kontak dan alamat tidak tersedia untuk peran Anda.
          </Notice>
        )}
      </section>
    </div>
  );
}
