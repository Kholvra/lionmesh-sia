"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog/confirm-dialog";
import { FormField } from "@/components/ui";
import { TextArea } from "@/components/ui/input";
import { PanelHeader } from "@/components/ui/panel-header";
import {
  batalkanPesananAction,
  overrideKreditAction,
  revisiPesananAction,
  verifikasiPesananAction,
} from "../actions";
import { PATH_PESANAN } from "../constants";

type PesananActionsProps = {
  pesananId: string;
  nomor: string;
  status: string;
  isCreator: boolean;
  canEdit: boolean;
  canVerify: boolean;
  canOverride: boolean;
  canCancel: boolean;
};

type ReasonMode = "revisi" | "override" | "batal" | null;

const PANEL =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] shadow-[var(--shadow-sm)]";

export function PesananActions({
  pesananId,
  nomor,
  status,
  isCreator,
  canEdit,
  canVerify,
  canOverride,
  canCancel,
}: PesananActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [reasonMode, setReasonMode] = useState<ReasonMode>(null);
  const [alasan, setAlasan] = useState("");

  function handleVerifikasi() {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await verifikasiPesananAction(pesananId);
      setVerifyDialogOpen(false);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  function handleReasonSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      let res;
      if (reasonMode === "revisi") {
        res = await revisiPesananAction(pesananId, alasan);
      } else if (reasonMode === "override") {
        res = await overrideKreditAction(pesananId, alasan);
      } else if (reasonMode === "batal") {
        res = await batalkanPesananAction(pesananId, alasan);
      }

      if (res && !res.ok) {
        setErrorMsg(res.message);
      } else {
        setReasonMode(null);
        setAlasan("");
        router.refresh();
      }
    });
  }

  const showEdit = canEdit && isCreator && (status === "DRAFT" || status === "REVISI");
  const showVerify = canVerify && (status === "DRAFT" || status === "REVISI");
  const showRevisi = canVerify && !isCreator && status === "DRAFT";
  const showOverride = canOverride && status === "MENUNGGU_PERSETUJUAN_KREDIT";
  const showCancel =
    canCancel &&
    (status === "DRAFT" ||
      status === "REVISI" ||
      status === "MENUNGGU_PERSETUJUAN_KREDIT" ||
      status === "VERIFIED");

  const judulAlasan =
    reasonMode === "revisi"
      ? `Kembalikan pesanan ${nomor} untuk revisi`
      : reasonMode === "override"
        ? `Override batas kredit — ${nomor}`
        : `Batalkan pesanan ${nomor}`;
  const deskripsiAlasan =
    reasonMode === "revisi"
      ? "Tuliskan alasan pengembalian agar pembuat dapat memperbaiki draf."
      : reasonMode === "override"
        ? "Wewenang Manajemen: alasan tertulis wajib dicatat pada riwayat audit."
        : "Pesanan yang dibatalkan tidak dapat dibuka kembali. Tuliskan alasan pembatalan.";
  const labelKirim =
    reasonMode === "revisi"
      ? "Kirim revisi"
      : reasonMode === "override"
        ? "Setujui override"
        : "Konfirmasi pembatalan";

  return (
    <div className="grid gap-[var(--space-4)]">
      {errorMsg ? <Notice tone="danger">{errorMsg}</Notice> : null}
      {successMsg ? <Notice tone="success">{successMsg}</Notice> : null}

      {reasonMode ? (
        <div className={PANEL}>
          <form className="grid gap-[var(--space-3)]" onSubmit={handleReasonSubmit}>
            <PanelHeader meta={deskripsiAlasan} title={judulAlasan} />
            <FormField label="Alasan" name="alasan" required>
              <TextArea
                name="alasan"
                onChange={(event) => setAlasan(event.target.value)}
                placeholder="Tuliskan alasan secara jelas"
                required
                rows={3}
                value={alasan}
              />
            </FormField>
            <div className="flex flex-wrap gap-[var(--space-3)]">
              <Button
                loading={isPending}
                type="submit"
                variant={reasonMode === "batal" ? "destructive" : "default"}
              >
                {isPending ? "Memproses..." : labelKirim}
              </Button>
              <Button
                disabled={isPending}
                onClick={() => {
                  setReasonMode(null);
                  setAlasan("");
                  setErrorMsg(null);
                }}
                type="button"
                variant="outline"
              >
                Batal
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <Button render={<Link href={PATH_PESANAN} />} size="sm" variant="link">
          Daftar pesanan
        </Button>

        <div className="flex flex-wrap gap-[var(--space-3)]">
          {showCancel ? (
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setReasonMode("batal");
              }}
              type="button"
              variant="destructive-outline"
            >
              Batalkan pesanan
            </Button>
          ) : null}

          {showRevisi ? (
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setReasonMode("revisi");
              }}
              type="button"
              variant="outline"
            >
              Kembalikan (revisi)
            </Button>
          ) : null}

          {showEdit ? (
            <Button
              render={<Link href={`${PATH_PESANAN}/${pesananId}?mode=edit`} />}
              size="sm"
              variant="outline"
            >
              Ubah pesanan
            </Button>
          ) : null}

          {showVerify ? (
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setVerifyDialogOpen(true);
              }}
              type="button"
            >
              Verifikasi pesanan
            </Button>
          ) : null}

          {showOverride ? (
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setReasonMode("override");
              }}
              type="button"
            >
              Override batas kredit
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        confirmLabel="Ya, verifikasi"
        description={`Verifikasi pesanan ${nomor}? Sistem akan mengunci rincian pesanan dan menjalankan pemeriksaan exposure terhadap batas kredit pelanggan.`}
        onConfirm={handleVerifikasi}
        onOpenChange={setVerifyDialogOpen}
        open={verifyDialogOpen}
        pending={isPending}
        title="Verifikasi pesanan penjualan?"
      />
    </div>
  );
}
