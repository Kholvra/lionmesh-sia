"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Notice } from "@/components/ui/alert/notice";
import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
} from "@/components/ui/table";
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
const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

type StatusOption = {
  value: string;
  label: string;
  tone: BadgeTone;
};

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

function badgeStatus(status: string, statuses: readonly StatusOption[]) {
  const option = statuses.find((item) => item.value === status);
  return option ? (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  ) : null;
}

type DaftarNotifikasiProps = {
  rows: readonly Notifikasi[];
  errorMessage?: string;
};

export function DaftarNotifikasi({ errorMessage, rows }: DaftarNotifikasiProps) {
  const router = useRouter();
  const [pesan, setPesan] = useState<string | null>(null);
  const [prosesId, setProsesId] = useState<string | null>(null);

  const {
    onPageChange,
    page,
    pageSize,
    totalItems,
    totalPages,
    visibleRows,
  } = useTableState(rows);

  const adaKesalahan = errorMessage !== undefined;

  return (
    <div className={LIST_CLASS}>
      {pesan ? (
        <Notice tone="danger">
          {pesan}
        </Notice>
      ) : null}

      <TableCard.Root>
        <Table aria-label="Daftar notifikasi">
          <caption className="sr-only">Daftar notifikasi</caption>
          <Table.Header>
            <Table.Head id="judul" label="Notifikasi" />
            <Table.Head id="baca" label="Baca" />
            <Table.Head id="email" label="Email" />
          </Table.Header>
          <Table.Body>
            {adaKesalahan ? (
              <TableErrorState
                colSpan={3}
                message={errorMessage ?? ""}
                onRetry={() => router.refresh()}
                retryLabel="Coba lagi"
              />
            ) : visibleRows.length === 0 ? (
              <TableEmptyState
                colSpan={3}
                message="Belum ada notifikasi. Kejadian yang menunggu tindakan Anda akan muncul di sini."
              />
            ) : (
              visibleRows.map((row) => {
                const kirim = row.pengiriman_email;
                const tautan =
                  row.tautan?.startsWith("/") && !row.tautan.startsWith("//")
                    ? row.tautan
                    : null;

                return (
                  <Table.Row id={row.id} key={row.id}>
                    <Table.Cell>
                      <span className={STACK_CLASS}>
                        {tautan ? (
                          <Link className={TITLE_CLASS} href={tautan}>
                            {row.judul}
                          </Link>
                        ) : (
                          <span className={TITLE_CLASS}>{row.judul}</span>
                        )}
                        <span className={`text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] ${META_CLASS}`}>
                          {formatTanggalWaktu(row.created_at)}
                        </span>
                      </span>
                    </Table.Cell>
                    <Table.Cell>
                      <span className={STACK_CLASS}>
                        {badgeStatus(row.dibaca_at ? "sudah" : "belum", STATUS_BACA)}
                        {row.dibaca_at ? null : (
                          <Button
                            className={styles.secondaryButton}
                            onClick={async () => {
                              setProsesId(row.id);
                              try {
                                const hasil = await tandaiDibacaAction(row.id);
                                if (!hasil.ok) {
                                  setPesan(hasil.message);
                                  return;
                                }
                                setPesan(null);
                                router.refresh();
                              } catch {
                                setPesan("Notifikasi tidak dapat diperbarui. Coba lagi.");
                              } finally {
                                setProsesId(null);
                              }
                            }}
                            pending={prosesId === row.id}
                            size="sm"
                            type="button"
                            variant="outline"
                          >
                            Tandai dibaca
                          </Button>
                        )}
                      </span>
                    </Table.Cell>
                    <Table.Cell>
                      {!row.kanal_email || !kirim ? (
                        <span className={`text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] ${META_CLASS}`}>
                          Tanpa email
                        </span>
                      ) : (
                        <span className={`${STACK_CLASS} ${EMAIL_CLASS}`}>
                          {badgeStatus(kirim.status, STATUS_EMAIL)}
                          <span className={`text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] ${META_CLASS}`}>
                            {kirim.status === "gagal" ||
                            kirim.status === "perlu_pemeriksaan"
                              ? (kirim.alasan ?? "Alasan tidak tersedia.")
                              : `${kirim.alamat} · ${kirim.percobaan} percobaan`}
                          </span>
                        </span>
                      )}
                    </Table.Cell>
                  </Table.Row>
                );
              })
            )}
          </Table.Body>
        </Table>
        {!adaKesalahan && visibleRows.length > 0 && totalItems > 0 ? (
          <TablePagination
            labels={PAGINATION_LABELS}
            onPageChange={onPageChange}
            page={page}
            pageSize={pageSize}
            totalItems={totalItems}
            totalPages={totalPages}
          />
        ) : null}
      </TableCard.Root>
    </div>
  );
}
