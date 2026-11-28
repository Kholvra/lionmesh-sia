"use client";

import { useActionState } from "react";

import { ActionStateNotice, Form, FormField, Input, Select, SubmitButton } from "@/components/ui";
import { simpanHargaAction } from "../actions";
import { INITIAL_PEMILIHAN_ACTION_STATE } from "../form-state";
import { common as styles } from "@/modules/pengeluaran/ui/kelas";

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
            <Select
              defaultValue={items.length === 1 ? items[0]?.id : ""}
              id="penawaran-item"
              name="item_id"
              required
            >
              <option value="">Pilih barang</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField id="penawaran-pemasok" label="Pemasok" name="pemasok_id" required>
          <Select
            id="penawaran-pemasok"
            name="pemasok_id"
            required
          >
            <option value="">Pilih pemasok</option>
            {pemasok.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nama}
              </option>
            ))}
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
          <Input
            defaultValue={hariIni}
            id="penawaran-tanggal"
            name="tanggal"
            type="date"
          />
        </FormField>
      </div>

      <div className={styles.formActions}>
        <SubmitButton busy={pending} size="lg" variant="primary">
          Simpan harga
        </SubmitButton>
      </div>
    </Form>
  );
}
