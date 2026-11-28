"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ActionStateNotice,
  type ActionStateNoticeState,
} from "@/components/ui/action-state-notice";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PanelHeader } from "@/components/ui/panel-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { SubmitButton } from "@/components/ui/submit-button";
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
      className={`${styles.panel} ${styles.yearSection}`}
      id="tutup-tahun"
    >
      <PanelHeader
        action={
          <StatusBadge status={pemeriksaan.status} statuses={STATUS_TAHUN_BUKU} />
        }
        id="tutup-tahun-title"
        meta="Jan–Nov harus terkunci; Desember dikunci oleh prosedur ini setelah jurnal penutup."
        title={`Tutup buku tahunan ${pemeriksaan.tahun}`}
      />

      <dl className={styles.pemeriksaanGrid}>
        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Januari–November</dt>
          <dd className={styles.pemeriksaanValue}>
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

        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Desember</dt>
          <dd className={styles.pemeriksaanValue}>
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

        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Dokumen setengah posting</dt>
          <dd className={styles.pemeriksaanValue}>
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

        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Neraca saldo</dt>
          <dd className={styles.pemeriksaanValue}>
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
          <p className={styles.reasonIntro}>
            Tutup buku tahunan {pemeriksaan.tahun} diblokir. Selesaikan
            prasyarat berikut, lalu muat ulang halaman sebelum mencoba lagi.
          </p>
          <ul className={styles.reasonList}>
            {pemeriksaan.alasan.map((alasan) => (
              <li key={alasan}>{alasan}</li>
            ))}
          </ul>
        </>
      ) : null}

      <div className={styles.actions}>
        <SubmitButton
          busyLabel="Menutup…"
          disabled={!bisa}
          onClick={() => setOpen(true)}
          pending={pending}
          type="button"
          variant="danger"
        >
          Tutup buku tahunan
        </SubmitButton>
      </div>

      <ConfirmDialog
        confirmLabel={`Tutup buku ${pemeriksaan.tahun}`}
        description={
          <div className={styles.dialogStack}>
            <p>
              Jurnal penutup ke 302 Laba ditahan akan dibuat di Desember{" "}
              {pemeriksaan.tahun} bila ada saldo nominal. Desember lalu dikunci
              dan tahun buku ditandai ditutup.
            </p>
            <ul className={styles.dialogList}>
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
