"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Form, FormField } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { catatPembayaranAction } from "../actions";
import { INITIAL_BAYAR_ACTION_STATE } from "../form-state";

type PemasokUtang = {
  id: string;
  nama: string;
  sisa: string;
  jumlahInvoice: number;
};

type Props = {
  pemasok: readonly PemasokUtang[];
  rekening: readonly { id: string; label: string }[];
  hariIni: string;
  pemasokTerpilih?: string;
};

const GRID_CLASS = "grid grid-cols-2 gap-[var(--space-4)]";
// Grid items default to `min-width: auto`, so one long select label is enough to
// widen the card. Every grid item opts out, and the select fills its track.
const FIELD_WRAPPER_CLASS = "min-w-0";
const SELECT_CLASS = "w-full min-w-0";
const UTANG_SUMMARY_CLASS =
  "grid min-w-0 gap-[var(--space-1)] rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-[var(--space-4)]";
const UTANG_LABEL_CLASS =
  "m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] font-semibold leading-[var(--line-height-caption)]";
const UTANG_VALUE_CLASS =
  "m-0 tabular-nums text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)] leading-[var(--line-height-section)]";
const UTANG_HINT_CLASS =
  "m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";

export function CatatPembayaranForm({
  hariIni,
  pemasok,
  pemasokTerpilih,
  rekening,
}: Props) {
  const [state, action, pending] = useActionState(
    catatPembayaranAction,
    INITIAL_BAYAR_ACTION_STATE,
  );
  const awal = pemasokTerpilih ?? (pemasok.length === 1 ? pemasok[0]?.id : "");
  const [pemasokId, setPemasokId] = useState<string>(awal);
  const [tanggal, setTanggal] = useState<string>(hariIni);

  const terpilih = useMemo(
    () => pemasok.find((item) => item.id === pemasokId),
    [pemasok, pemasokId],
  );

  const emittedState = useRef<typeof state | null>(null);

  useEffect(() => {
    if (state.status === "idle" || !state.message) return;
    // `useActionState` returns a fresh object per result; identity keeps the
    // toast to one per outcome instead of one per re-render.
    if (emittedState.current === state) return;
    emittedState.current = state;
    if (state.status === "success") toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <Form action={action}>
      <div className={GRID_CLASS}>
        <div className={FIELD_WRAPPER_CLASS}>
          <FormField id="bayar-pemasok" label="Pemasok" name="pemasok_id" required>
            <Select
              className={SELECT_CLASS}
              id="bayar-pemasok"
              items={[
                { id: "", label: "Pilih pemasok" },
                ...pemasok.map((item) => ({ id: item.id, label: item.nama })),
              ]}
              name="pemasok_id"
              onSelectionChange={(key) => setPemasokId(key === null ? "" : String(key))}
              placeholder="Pilih pemasok"
              selectedKey={pemasokId}
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
        </div>

        <div className={FIELD_WRAPPER_CLASS}>
          <FormField
            id="bayar-rekening"
            label="Rekening bank"
            name="rekening_bank_id"
            required
          >
            <Select
              className={SELECT_CLASS}
              id="bayar-rekening"
              items={rekening.map((item) => ({
                id: item.id,
                label: item.label,
              }))}
              name="rekening_bank_id"
              placeholder="Pilih rekening"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
        </div>

        <FormField id="bayar-nominal" label="Nominal" name="nominal" required>
          <Input id="bayar-nominal" inputMode="numeric" name="nominal" placeholder="0" />
        </FormField>

        <FormField id="bayar-tanggal" label="Tanggal pembayaran" name="tanggal" required>
          <DatePickerField
            id="bayar-tanggal"
            name="tanggal"
            onChange={(value) => setTanggal(value ?? "")}
            required
            value={tanggal || null}
          />
        </FormField>
      </div>

      {terpilih ? (
        <div className={UTANG_SUMMARY_CLASS}>
          <p className={UTANG_LABEL_CLASS}>
            Sisa utang ({terpilih.jumlahInvoice} invoice)
          </p>
          <p className={UTANG_VALUE_CLASS}>
            {formatRupiah(rupiahKeCents(terpilih.sisa))}
          </p>
        </div>
      ) : (
        <p className={UTANG_HINT_CLASS}>Pilih pemasok untuk melihat sisa utang.</p>
      )}

      <div className={common.formActions}>
        <Button
          busy={pending}
          disabled={pemasok.length === 0 || rekening.length === 0}
          size="lg"
          type="submit"
        >
          {pending ? "Menyimpan..." : "Catat pembayaran"}
        </Button>
      </div>
    </Form>
  );
}
