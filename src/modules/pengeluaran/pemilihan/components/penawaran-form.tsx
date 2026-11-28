"use client";

import { useActionState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { DatePickerField } from "@/components/ui-adopt/datepicker";
import { Input } from "@/components/ui-adopt/input";
import { NativeSelect } from "@/components/ui-adopt/select/select-native";
import { common as styles } from "@/modules/pengeluaran/ui/kelas";
import { simpanHargaAction } from "../actions";
import { INITIAL_PEMILIHAN_ACTION_STATE } from "../form-state";

type ItemOption = { id: string; label: string };
type PemasokOption = { id: string; nama: string };

type Props = {
  permintaanId: string;
  items: readonly ItemOption[];
  pemasok: readonly PemasokOption[];
  hariIni: string;
};

export function PenawaranForm({ items, pemasok, permintaanId, hariIni }: Props) {
  const [state, action, pending] = useActionState(
    simpanHargaAction,
    INITIAL_PEMILIHAN_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="permintaan_id" type="hidden" value={permintaanId} />

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <div className="col-span-full">
          <FormField id="penawaran-item" label="Barang" name="item_id" required>
            <NativeSelect
              defaultValue={items.length === 1 ? items[0]?.id : ""}
              id="penawaran-item"
              name="item_id"
              options={[
                { value: "", label: "Pilih barang" },
                ...items.map((item) => ({ value: item.id, label: item.label })),
              ]}
              required
            />
          </FormField>
        </div>

        <FormField id="penawaran-pemasok" label="Pemasok" name="pemasok_id" required>
          <NativeSelect
            id="penawaran-pemasok"
            name="pemasok_id"
            options={[
              { value: "", label: "Pilih pemasok" },
              ...pemasok.map((item) => ({ value: item.id, label: item.nama })),
            ]}
            required
          />
        </FormField>

        <FormField
          helpText="Harga net sebelum PPN, dalam IDR."
          id="penawaran-harga"
          label="Harga pembanding"
          name="harga"
          required
        >
          <Input
            id="penawaran-harga"
            inputMode="decimal"
            name="harga"
            placeholder="0"
          />
        </FormField>

        <FormField id="penawaran-tanggal" label="Tanggal harga" name="tanggal" required>
          <DatePickerField
            defaultValue={hariIni}
            id="penawaran-tanggal"
            name="tanggal"
          />
        </FormField>
      </div>

      <div className={styles.formActions}>
        <Button busy={pending} size="lg" type="submit" variant="default">
          Simpan harga
        </Button>
      </div>
    </Form>
  );
}
