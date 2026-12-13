"use client";

import { useActionState, useState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input, TextArea } from "@/components/ui/input";
import {
  batalkanPembayaranAction,
  catatHasilTransferAction,
  verifikasiPembayaranAction,
} from "../actions";
import { INITIAL_BAYAR_ACTION_STATE } from "../form-state";
import { validasiBerkasBukti } from "../limits";

type Props = {
  dokumenId: string;
  versi: number;
  status: string;
  terverifikasi: boolean;
  bisaVerifikasi: boolean;
  bisaHasil: boolean;
  bisaBatal: boolean;
};

const FILE_INPUT_CLASS =
  "block w-full text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)] file:mr-[var(--space-3)] file:cursor-pointer file:rounded-[var(--radius-md)] file:border-0 file:bg-[var(--ink-50)] file:px-[var(--space-3)] file:py-[var(--space-2)] file:text-[color:var(--text-primary)]";

export function PembayaranActions({
  bisaBatal,
  bisaHasil,
  bisaVerifikasi,
  dokumenId,
  status,
  terverifikasi,
  versi,
}: Props) {
  return (
    <div className="grid gap-[var(--space-4)] mt-[var(--space-4)]">
      {bisaVerifikasi && status === "DIAJUKAN" && !terverifikasi ? (
        <VerifikasiForm dokumenId={dokumenId} />
      ) : null}

      {bisaHasil && status === "DIAJUKAN" && terverifikasi ? (
        <div className="flex flex-wrap items-stretch gap-[var(--space-3)]">
          <HasilForm berhasil dokumenId={dokumenId} versi={versi} />
          <HasilForm berhasil={false} dokumenId={dokumenId} versi={versi} />
        </div>
      ) : null}

      {bisaBatal && status === "DIPOSTING" ? (
        <BatalForm dokumenId={dokumenId} versi={versi} />
      ) : null}
    </div>
  );
}

function VerifikasiForm({ dokumenId }: { dokumenId: string }) {
  const [state, action, pending] = useActionState(
    verifikasiPembayaranAction,
    INITIAL_BAYAR_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-2)]">
      <input name="id" type="hidden" value={dokumenId} />
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
      <Button busy={pending} size="lg" type="submit" variant="default">
        {pending ? "Memverifikasi..." : "Verifikasi pembayaran"}
      </Button>
    </Form>
  );
}

function HasilForm({
  berhasil,
  dokumenId,
  versi,
}: {
  berhasil: boolean;
  dokumenId: string;
  versi: number;
}) {
  const [state, action, pending] = useActionState(
    catatHasilTransferAction,
    INITIAL_BAYAR_ACTION_STATE,
  );
  const [fileError, setFileError] = useState<string | null>(null);

  return (
    <Form
      action={action}
      className="flex flex-col gap-[var(--space-2)]"
      encType="multipart/form-data"
    >
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <input name="berhasil" type="hidden" value={berhasil ? "true" : "false"} />

      {berhasil ? (
        <FormField
          error={fileError ?? undefined}
          helpText="PDF, JPG, atau PNG. Maksimal 5 MB."
          id="bukti-transfer"
          label="Bukti transfer"
          name="bukti"
          required
        >
          <input
            accept="application/pdf,image/jpeg,image/png"
            aria-invalid={Boolean(fileError)}
            className={FILE_INPUT_CLASS}
            id="bukti-transfer"
            name="bukti"
            onChange={(event) => {
              const file = event.target.files?.[0];
              setFileError(file ? validasiBerkasBukti(file) : null);
            }}
            type="file"
          />
        </FormField>
      ) : (
        <FormField id="alasan-gagal" label="Alasan kegagalan" name="alasan">
          <Input
            id="alasan-gagal"
            name="alasan"
            placeholder="Contoh: rekening tujuan ditolak bank"
          />
        </FormField>
      )}

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
      <Button
        busy={pending}
        className="mt-auto"
        disabled={Boolean(fileError)}
        size="lg"
        type="submit"
        variant={berhasil ? "default" : "destructive"}
      >
        {pending
          ? "Menyimpan..."
          : berhasil
            ? "Catat transfer berhasil"
            : "Catat transfer gagal"}
      </Button>
    </Form>
  );
}

function BatalForm({ dokumenId, versi }: { dokumenId: string; versi: number }) {
  const [state, action, pending] = useActionState(
    batalkanPembayaranAction,
    INITIAL_BAYAR_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-2)]">
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <FormField
        helpText="Jurnal pembalik dibuat dan sisa utang kembali."
        id="batal-bayar-alasan"
        label="Alasan pembatalan"
        name="alasan"
      >
        <TextArea
          className="min-h-[calc(var(--control-height)*2)]"
          id="batal-bayar-alasan"
          name="alasan"
          placeholder="Contoh: transfer salah rekening"
        />
      </FormField>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
      <Button busy={pending} size="lg" type="submit" variant="destructive">
        {pending ? "Membatalkan..." : "Batalkan pembayaran"}
      </Button>
    </Form>
  );
}
