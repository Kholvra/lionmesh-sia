"use client";

import { useActionState, useState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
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
  // The picker keeps its own draft and only reports on "Terapkan"; mirror the
  // ISO value here so the hidden input submits the date the user actually chose.
  const [tanggal, setTanggal] = useState(hariIni);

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
            <Select
              defaultSelectedKey={items.length === 1 ? (items[0]?.id ?? null) : null}
              id="penawaran-item"
              items={items.map((item) => ({ id: item.id, label: item.label }))}
              name="item_id"
              placeholder="Pilih barang"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
        </div>

        <FormField id="penawaran-pemasok" label="Pemasok" name="pemasok_id" required>
          <Select
            id="penawaran-pemasok"
            items={pemasok.map((item) => ({ id: item.id, label: item.nama }))}
            name="pemasok_id"
            placeholder="Pilih pemasok"
          >
            {(item) => <Select.Item {...item} />}
          </Select>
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
            id="penawaran-tanggal"
            name="tanggal"
            onChange={(value) => setTanggal(value ?? "")}
            required
            value={tanggal || null}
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
