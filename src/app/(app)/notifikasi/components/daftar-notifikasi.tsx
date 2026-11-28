"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import {
  DataTable,
  StatusBadge,
  type DataTableColumn,
  type StatusOption,
} from "@/components/ui";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import { useTableState } from "@/components/ui/use-table-state";
import type { Notifikasi } from "@/core/notifikasi";
import { formatTanggalWaktu } from "@/lib/format/date";

import { tandaiDibacaAction } from "../actions";
import styles from "../notifikasi.module.css";

const STACK_CLASS = "flex max-w-[24rem] flex-col items-start gap-[var(--space-1)]";
const EMAIL_CLASS = "max-w-[18rem]";
const TITLE_CLASS = "whitespace-normal font-semibold text-[color:var(--text-primary)]";
const META_CLASS = "whitespace-normal";
const LIST_CLASS = "flex flex-col gap-[var(--space-3)]";

const STATUS_EMAIL: readonly StatusOption[] = [
  { label: "Menunggu", tone: "warning", value: "menunggu" },
  { label: "Terkirim", tone: "success", value: "terkirim" },
  { label: "Gagal", tone: "danger", value: "gagal" },
  { label: "Perlu pemeriksaan", tone: "warning", value: "perlu_pemeriksaan" },
];

const STATUS_BACA: readonly StatusOption[] = [
  { label: "Belum dibaca", tone: "info", value: "belum" },
  { label: "Sudah dibaca", tone: "neutral", value: "sudah" },
];

type DaftarNotifikasiProps = {
  rows: readonly Notifikasi[];
  errorMessage?: string;
};

export function DaftarNotifikasi({ errorMessage, rows }: DaftarNotifikasiProps) {
  const router = useRouter();
  const [pesan, setPesan] = useState<string | null>(null);
  const [sedangProses, mulaiProses] = useTransition();

  const columns = useMemo<DataTableColumn<Notifikasi>[]>(
    () => [
      {
        header: "Notifikasi",
        id: "judul",
        render: (row) => (
          <span className={STACK_CLASS}>
            <span className={TITLE_CLASS}>{row.judul}</span>
            <span className={`text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] ${META_CLASS}`}>{formatTanggalWaktu(row.created_at)}</span>
          </span>
        ),
      },
      {
        header: "Baca",
        id: "baca",
        render: (row) => (
          <span className={STACK_CLASS}>
            <StatusBadge
              status={row.dibaca_at ? "sudah" : "belum"}
              statuses={STATUS_BACA}
            />
            {row.dibaca_at ? null : (
              <SubmitButton
                className={`${styles.secondaryButton} inline-flex min-h-[var(--button-sm-height)] items-center justify-center gap-[var(--space-2)] px-[var(--space-3)] rounded-[var(--radius-md)] cursor-pointer text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)] no-underline transition-[background-color,border-color] duration-[var(--motion-fast)] ease-out disabled:opacity-70 aria-busy:cursor-wait focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--bg-subtle)]`}
                disabled={sedangProses}
                onClick={() => {
                  mulaiProses(async () => {
                    const hasil = await tandaiDibacaAction(row.id);
                    if (!hasil.ok) {
                      setPesan(hasil.message);
                      return;
                    }
                    setPesan(null);
                    router.refresh();
                  });
                }}
                type="button"
                variant="secondary"
              >
                Tandai dibaca
              </SubmitButton>
            )}
          </span>
        ),
      },
      {
        header: "Email",
        id: "email",
        render: (row) => {
          const kirim = row.pengiriman_email;
          if (!row.kanal_email || !kirim) {
            return <span className={`text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] ${META_CLASS}`}>Tanpa email</span>;
          }
          return (
            <span className={`${STACK_CLASS} ${EMAIL_CLASS}`}>
              <StatusBadge status={kirim.status} statuses={STATUS_EMAIL} />
              <span className={`text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] ${META_CLASS}`}>
                {kirim.status === "gagal" || kirim.status === "perlu_pemeriksaan"
                  ? (kirim.alasan ?? "Alasan tidak tersedia.")
                  : `${kirim.alamat} · ${kirim.percobaan} percobaan`}
              </span>
            </span>
          );
        },
      },
    ],
    [router, sedangProses],
  );

  const { onPageChange, page, totalItems, visibleRows } = useTableState(rows);


  return (
    <div className={LIST_CLASS}>
      {pesan ? (
        <Notice tone="danger">
          {pesan}
        </Notice>
      ) : null}

      <DataTable
        caption="Daftar notifikasi"
        columns={columns}
        emptyMessage="Belum ada notifikasi. Kejadian yang menunggu tindakan Anda akan muncul di sini."
        errorMessage={errorMessage}
        onPageChange={onPageChange}
        onRetry={() => router.refresh()}
        onSortChange={() => undefined}
        page={page}
        rowKey={(row) => row.id}
        rows={visibleRows}
        sort={null}
        totalItems={totalItems}
      />
    </div>
  );
}
