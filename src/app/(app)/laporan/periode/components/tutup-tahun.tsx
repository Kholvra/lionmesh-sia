"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ActionStateNotice,
  type ActionStateNoticeState,
} from "@/components/ui-adopt/alert/notice";

import { Badge } from "@/components/ui-adopt/badge/badge";
import { Button } from "@/components/ui-adopt/button";
import { ConfirmDialog } from "@/components/ui-adopt/dialog/confirm-dialog";
import { PanelHeader } from "@/components/ui/panel-header";
import type { PemeriksaanTutupTahun } from "@/core/ledger";
import { formatRupiah } from "@/lib/format/money";

import { tutupTahunAction } from "../actions";
import { STATUS_TAHUN_BUKU } from "../constants";
import styles from "../periode.module.css";
import {
  HasilPemeriksaan,
  teksHasilJumlah,
  teksHasilNeraca,
} from "./kartu-pemeriksaan-periode";

const PANEL_CLASS = "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-5)] shadow-[var(--shadow-sm)]";
const VALUE_CLASS = "flex flex-wrap items-center gap-[var(--space-2)]";
const ACTIONS_CLASS = "mt-[var(--space-5)] flex flex-wrap items-center gap-[var(--space-3)]";
const REASON_INTRO_CLASS = "mt-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-secondary)]";
const REASON_LIST_CLASS = "mt-[var(--space-3)] pl-[var(--space-5)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--status-danger-text)]";
const DIALOG_STACK_CLASS = "grid gap-[var(--space-3)]";
const DIALOG_LIST_CLASS = "m-0 pl-[var(--space-5)]";

interface TutupTahunProps {
  pemeriksaan: PemeriksaanTutupTahun;
}

export function TutupTahun({ pemeriksaan }: TutupTahunProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pesan, setPesan] = useState<ActionStateNoticeState | null>(null);
  const [pending, startTransition] = useTransition();

  const terbuka = pemeriksaan.periodeTerbuka;
  const desember = pemeriksaan.desember.status;
  const bisa = pemeriksaan.bisaDitutup;
  const statusTahun = STATUS_TAHUN_BUKU.find(
    (item) => item.value === pemeriksaan.status,
  );

  function konfirmasi() {
    startTransition(async () => {
      const hasil = await tutupTahunAction(pemeriksaan.tahun);
      if (!hasil.ok) {
        setPesan({ status: "error", message: hasil.message });
        return;
      }
      setPesan({
        status: "success",
        message: `Tahun buku ${pemeriksaan.tahun} berhasil ditutup.`,
      });
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="tutup-tahun-title"
      className={`${PANEL_CLASS} scroll-mt-[var(--space-8)]`}
      id="tutup-tahun"
    >
      <PanelHeader
        action={
          statusTahun ? (
            <Badge color={statusTahun.tone} size="sm" type="color">
              {statusTahun.label}
            </Badge>
          ) : null
        }
        id="tutup-tahun-title"
        meta="Jan–Nov harus terkunci; Desember dikunci oleh prosedur ini setelah jurnal penutup."
        title={`Tutup buku tahunan ${pemeriksaan.tahun}`}
      />

      <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0 mt-[var(--space-4)]!">
        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Januari–November</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            <HasilPemeriksaan
              tone={terbuka.length === 0 ? "baik" : "buruk"}
            >
              {teksHasilJumlah(
                terbuka.length,
                "Tidak ada yang terbuka",
                (jumlah) => `${jumlah} periode terbuka`,
              )}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Desember</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            <HasilPemeriksaan
              tone={
                desember === "buka"
                  ? "baik"
                  : desember === "kunci"
                    ? "buruk"
                    : "netral"
              }
            >
              {desember === "kunci"
                ? "Sudah terkunci"
                : desember === "buka"
                  ? "Terbuka"
                  : "Belum ada"}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Dokumen setengah posting</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            <HasilPemeriksaan
              tone={pemeriksaan.setengahPosting === 0 ? "baik" : "buruk"}
            >
              {teksHasilJumlah(
                pemeriksaan.setengahPosting,
                "Tidak ada",
                (jumlah) => `${jumlah} dokumen`,
              )}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Neraca saldo</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            <HasilPemeriksaan
              tone={pemeriksaan.neraca.seimbang ? "baik" : "buruk"}
            >
              {teksHasilNeraca(pemeriksaan.neraca)}
            </HasilPemeriksaan>
          </dd>
        </div>
      </dl>

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={pesan}
        variant="banner"
      />

      {!bisa ? (
        <>
          <p className={REASON_INTRO_CLASS}>
            Tutup buku tahunan {pemeriksaan.tahun} diblokir. Selesaikan
            prasyarat berikut, lalu muat ulang halaman sebelum mencoba lagi.
          </p>
          <ul className={REASON_LIST_CLASS}>
            {pemeriksaan.alasan.map((alasan) => (
              <li key={alasan}>{alasan}</li>
            ))}
          </ul>
        </>
      ) : null}

      <div className={ACTIONS_CLASS}>
        <Button
          disabled={!bisa}
          onClick={() => setOpen(true)}
          pending={pending}
          type="button"
          variant="destructive-outline"
        >
          Tutup buku tahunan
        </Button>
      </div>

      <ConfirmDialog
        confirmLabel={`Tutup buku ${pemeriksaan.tahun}`}
        description={
          <div className={`${styles.dialogStack} ${DIALOG_STACK_CLASS}`}>
            <p>
              Jurnal penutup ke 302 Laba ditahan akan dibuat di Desember{" "}
              {pemeriksaan.tahun} bila ada saldo nominal. Desember lalu dikunci
              dan tahun buku ditandai ditutup.
            </p>
            <ul className={DIALOG_LIST_CLASS}>
              <li>
                Jan–Nov:{" "}
                {terbuka.length === 0
                  ? "tidak ada yang terbuka"
                  : `${terbuka.length} periode terbuka`}
              </li>
              <li>
                Desember:{" "}
                {desember === "kunci"
                  ? "sudah terkunci"
                  : desember === "buka"
                    ? "terbuka"
                    : "belum ada"}
              </li>
              <li>Dokumen setengah posting: {pemeriksaan.setengahPosting}</li>
              <li>
                Neraca saldo:{" "}
                {pemeriksaan.neraca.seimbang
                  ? `seimbang · ${formatRupiah(pemeriksaan.neraca.totalDebitCents)}`
                  : `tidak seimbang · selisih ${formatRupiah(pemeriksaan.neraca.selisihCents)}`}
              </li>
            </ul>
            <p>
              Tindakan ini tidak bisa dibatalkan. Koreksi setelah tutup buku
              dibuat sebagai jurnal pembalik di periode berjalan.
            </p>
          </div>
        }
        destructive
        onCancel={() => setOpen(false)}
        onConfirm={konfirmasi}
        onOpenChange={setOpen}
        open={open}
        pending={pending}
        title={`Tutup buku tahunan ${pemeriksaan.tahun}?`}
      />
    </section>
  );
}
