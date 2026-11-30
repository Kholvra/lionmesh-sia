"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { FormFooter } from "@/components/ui/form-footer";
import { TextArea } from "@/components/ui/input";
import { batalkanPembayaranAction, verifikasiPembayaranAction } from "../actions";
import { PATH_PEMBAYARAN } from "../constants";
import { ACTION_BAR_CLASS, ACTION_GROUP_CLASS } from "../ui";

type PembayaranActionsProps = {
  pembayaranId: string;
  nomor: string;
  status: string;
  canRecord: boolean;
  canVerify: boolean;
  isCreator: boolean;
};

export function PembayaranActions({
  pembayaranId,
  nomor,
  status,
  canRecord,
  canVerify,
  isCreator,
}: PembayaranActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [confirmVerifyOpen, setConfirmVerifyOpen] = useState(false);
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [alasanBatal, setAlasanBatal] = useState("");

  function handleVerifikasi() {
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await verifikasiPembayaranAction(pembayaranId);
      setConfirmVerifyOpen(false);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  function handleBatal(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await batalkanPembayaranAction(pembayaranId, alasanBatal);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setShowCancelForm(false);
        setAlasanBatal("");
        router.refresh();
      }
    });
  }

  const showVerify = canVerify && status === "DICATAT" && !isCreator;
  const showSegregationNote = canVerify && status === "DICATAT" && isCreator;
  const showBatal =
    (status === "DICATAT" && (canRecord || canVerify)) ||
    (status === "TERVERIFIKASI" && canVerify);

  return (
    <div>
      {errorMsg ? (
        <Notice className="mt-[var(--space-4)]" tone="error">
          {errorMsg}
        </Notice>
      ) : null}

      {successMsg ? (
        <Notice className="mt-[var(--space-4)]" tone="success">
          {successMsg}
        </Notice>
      ) : null}

      {showSegregationNote ? (
        <Notice className="mt-[var(--space-4)]" tone="info">
          Anda tercatat sebagai pembuat pembayaran ini. Sesuai pemisahan tugas,
          verifikasi harus dilakukan oleh user Accounting lain.
        </Notice>
      ) : null}

      {showCancelForm ? (
        <div className="mt-[var(--space-4)] pt-[var(--space-4)] border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]">
          <form onSubmit={handleBatal}>
            <FormField
              helpText={
                status === "TERVERIFIKASI"
                  ? "Membatalkan pembayaran terverifikasi akan membuat jurnal pembalik dan mengembalikan saldo piutang faktur terkait."
                  : undefined
              }
              id="alasan-batal"
              label="Alasan Pembatalan"
              name="alasanBatal"
              required
            >
              <TextArea
                id="alasan-batal"
                name="alasanBatal"
                onChange={(e) => setAlasanBatal(e.target.value)}
                placeholder="Contoh: Kesalahan nominal transfer atau giro ditolak bank"
                required
                value={alasanBatal}
              />
            </FormField>
            <FormFooter
              busy={isPending}
              cancelDisabled={isPending}
              className="mt-[var(--space-3)]"
              onCancel={() => {
                setShowCancelForm(false);
                setErrorMsg(null);
              }}
              submitLabel={isPending ? "Memproses..." : "Konfirmasi Pembatalan"}
              variant="danger"
            />
          </form>
        </div>
      ) : null}

      <div className={ACTION_BAR_CLASS}>
        {showVerify || (showBatal && !showCancelForm) ? (
          <div className={ACTION_GROUP_CLASS}>
            {showVerify ? (
              <Button
                busy={isPending}
                onClick={() => {
                  setErrorMsg(null);
                  setShowCancelForm(false);
                  setConfirmVerifyOpen(true);
                }}
                variant="default"
              >
                Verifikasi Pembayaran
              </Button>
            ) : null}

            {showBatal && !showCancelForm ? (
              <Button
                busy={isPending}
                onClick={() => {
                  setErrorMsg(null);
                  setShowCancelForm(true);
                }}
                variant="destructive"
              >
                Batalkan Pembayaran
              </Button>
            ) : null}
          </div>
        ) : null}

        <Link
          className={buttonVariants({ variant: "outline" })}
          href={PATH_PEMBAYARAN}
        >
          Kembali ke Daftar
        </Link>
      </div>

      <ConfirmDialog
        confirmLabel="Ya, Verifikasi"
        description={`Verifikasi pembayaran ${nomor} akan mengalokasikan nominal secara FIFO ke faktur terlama, memposting jurnal penerimaan kas/bank, dan memperbarui status piutang. Lanjutkan?`}
        onConfirm={handleVerifikasi}
        onOpenChange={setConfirmVerifyOpen}
        open={confirmVerifyOpen}
        pending={isPending}
        title="Konfirmasi Verifikasi Pembayaran"
      />
    </div>
  );
}
