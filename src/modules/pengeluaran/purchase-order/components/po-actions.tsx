"use client";

import { useActionState } from "react";

import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormField } from "@/components/ui";
import { batalkanPoAction, catatKonfirmasiAction } from "../actions";
import { INITIAL_PO_ACTION_STATE } from "../form-state";

type Props = {
  dokumenId: string;
  versi: number;
  catatanKonfirmasi: string | null;
  bisaKonfirmasi: boolean;
  bisaBatalkan: boolean;
};

const RINGKASAN = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

export function PoActions({
  bisaBatalkan,
  bisaKonfirmasi,
  catatanKonfirmasi,
  dokumenId,
  versi,
}: Props) {
  if (!bisaKonfirmasi && !bisaBatalkan) return null;

  return (
    <section
      aria-labelledby="aksi-po"
      className="min-w-0 grid gap-[var(--space-3)] p-[var(--space-4)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)]"
    >
      <h3
        className="m-0 text-[color:var(--text-primary)] text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)]"
        id="aksi-po"
      >
        Aksi PO
      </h3>
      <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
        Konfirmasi pemasok hanya catatan. Pembatalan menghentikan PO dan
        permintaannya; keduanya tidak bisa dilakukan setelah ada penerimaan.
      </p>

      <div className="flex flex-wrap items-start gap-[var(--space-3)]">
        {bisaKonfirmasi ? (
          <KonfirmasiForm
            catatanKonfirmasi={catatanKonfirmasi}
            dokumenId={dokumenId}
          />
        ) : null}
        {bisaBatalkan ? <BatalkanForm dokumenId={dokumenId} versi={versi} /> : null}
      </div>
    </section>
  );
}

function KonfirmasiForm({
  catatanKonfirmasi,
  dokumenId,
}: {
  catatanKonfirmasi: string | null;
  dokumenId: string;
}) {
  const [state, action, pending] = useActionState(
    catatKonfirmasiAction,
    INITIAL_PO_ACTION_STATE,
  );

  return (
    <details className="min-w-0">
      <summary className={`${buttonVariants({ variant: "outline", size: "lg" })} ${RINGKASAN}`}>
        Catat konfirmasi pemasok
      </summary>
      <Form
        action={action}
        className="grid gap-[var(--space-2)] mt-[var(--space-3)] min-w-[18rem] p-[var(--space-4)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-surface)]"
      >
        <input name="id" type="hidden" value={dokumenId} />
        <FormField
          helpText="Contoh: dikonfirmasi via telepon atau email. Bukan status dokumen."
          id="po-konfirmasi"
          label="Catatan konfirmasi"
          name="catatan"
          required
        >
          <Input
            defaultValue={catatanKonfirmasi ?? ""}
            id="po-konfirmasi"
            name="catatan"
            placeholder="Dikonfirmasi pemasok 27/11 via telepon"
            required
          />
        </FormField>
        <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
        <Button busy={pending} size="lg" type="submit" variant="outline">
          Simpan konfirmasi
        </Button>
      </Form>
    </details>
  );
}

function BatalkanForm({ dokumenId, versi }: { dokumenId: string; versi: number }) {
  const [state, action, pending] = useActionState(
    batalkanPoAction,
    INITIAL_PO_ACTION_STATE,
  );

  return (
    <details className="min-w-0">
      <summary
        className={`${buttonVariants({ variant: "destructive-outline", size: "lg" })} ${RINGKASAN}`}
      >
        Batalkan PO
      </summary>
      <Form
        action={action}
        className="grid gap-[var(--space-2)] mt-[var(--space-3)] min-w-[18rem] p-[var(--space-4)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-surface)]"
      >
        <input name="id" type="hidden" value={dokumenId} />
        <input name="versi" type="hidden" value={versi} />
        <FormField
          helpText="PO dan permintaannya dibatalkan. Pemesanan ulang lewat permintaan baru."
          id="po-alasan-batal"
          label="Alasan pembatalan"
          name="alasan"
          required
        >
          <Input
            id="po-alasan-batal"
            name="alasan"
            placeholder="Contoh: pemasok membatalkan harga"
            required
          />
        </FormField>
        <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
        <Button busy={pending} size="lg" type="submit" variant="destructive-outline">
          Batalkan PO
        </Button>
      </Form>
    </details>
  );
}
