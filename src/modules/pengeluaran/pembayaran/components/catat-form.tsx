"use client";

import { useActionState, useMemo, useState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { formatRupiah } from "@/lib/format/money";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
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

  return (
    <Form action={action}>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField id="bayar-pemasok" label="Pemasok" name="pemasok_id" required>
          <Select
            id="bayar-pemasok"
            items={[
              { id: "", label: "Pilih pemasok" },
              ...pemasok.map((item) => ({
                id: item.id,
                label: `${item.nama} · sisa ${formatRupiah(rupiahKeCents(item.sisa))}`,
              })),
            ]}
            name="pemasok_id"
            onSelectionChange={(key) => setPemasokId(key === null ? "" : String(key))}
            placeholder="Pilih pemasok"
            selectedKey={pemasokId}
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </FormField>

        <FormField
          id="bayar-rekening"
          label="Rekening bank"
          name="rekening_bank_id"
          required
        >
          <Select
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

        <FormField
          helpText="Bilangan bulat rupiah; alokasi otomatis ke invoice tertua."
          id="bayar-nominal"
          label="Nominal"
          name="nominal"
          required
        >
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

      <p className={common.panelMeta}>
        {terpilih
          ? `Sisa utang ${terpilih.nama}: ${formatRupiah(rupiahKeCents(terpilih.sisa))} dari ${terpilih.jumlahInvoice} invoice.`
          : "Pilih pemasok untuk melihat sisa utang."}
      </p>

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
