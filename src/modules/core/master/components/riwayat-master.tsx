"use client";

import { useId } from "react";

import { Notice } from "@/components/ui/alert/notice";
import type { RiwayatStatusMaster } from "@/core/master/types";
import { formatTanggalWaktu } from "@/lib/format/date";

import { labelAksiMaster, labelStatus } from "../format";

type RiwayatMasterProps = {
  riwayat: readonly RiwayatStatusMaster[];
  errorMessage?: string;
};

export function RiwayatMaster({ errorMessage, riwayat }: RiwayatMasterProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-baseline justify-between gap-[var(--space-3)] mb-[var(--space-3)]">
        <h3 className="m-0 text-[color:var(--text-primary)] text-[length:var(--font-size-body)] font-semibold leading-[var(--line-height-body)]" id={headingId}>
          Riwayat status
        </h3>
        <span className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">{riwayat.length} catatan</span>
      </div>

      {errorMessage ? (
        <Notice className="m-0 px-[var(--space-4)] py-[var(--space-3)] border-[length:var(--border-width-default)] border-solid rounded-[var(--radius-md)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] border-[var(--status-danger-bg)] bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)]" tone="danger">
          Riwayat status gagal dimuat: {errorMessage}
        </Notice>
      ) : riwayat.length === 0 ? (
        <p className="m-0 px-[var(--space-4)] py-[var(--space-8)] border-[length:var(--border-width-default)] border-dashed border-[var(--border-strong)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-center">Belum ada riwayat status.</p>
      ) : (
        <ul className="grid gap-[var(--space-3)] m-0 p-0 list-none">
          {riwayat.map((item) => (
            <li className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]" key={item.id}>
              <span className="text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)]">
                {labelAksiMaster(item.aksi)}
              </span>
              <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
                {labelStatus(item.status_lama)} → {labelStatus(item.status_baru)} ·{" "}
                {item.actor_nama} · {formatTanggalWaktu(item.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
