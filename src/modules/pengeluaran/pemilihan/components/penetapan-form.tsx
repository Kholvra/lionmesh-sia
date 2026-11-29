"use client";

import { useActionState } from "react";

import { ActionStateNotice, Form, FormField, Select, SubmitButton } from "@/components/ui";
import { tetapkanPemasokAction } from "../actions";
import { INITIAL_PEMILIHAN_ACTION_STATE } from "../form-state";
import { common as styles } from "@/modules/pengeluaran/ui/kelas";

type PemasokOption = {
  id: string;
  nama: string;
  lengkap: boolean;
  total: string | null;
  termurah: boolean;
};

type Props = {
  permintaanId: string;
  versi: number;
  pemasok: readonly PemasokOption[];
};

export function PenetapanForm({ pemasok, permintaanId, versi }: Props) {
  const [state, action, pending] = useActionState(
    tetapkanPemasokAction,
    INITIAL_PEMILIHAN_ACTION_STATE,
  );

  const lengkap = pemasok.filter((item) => item.lengkap);

  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="permintaan_id" type="hidden" value={permintaanId} />
      <input name="versi" type="hidden" value={versi} />

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />

      {lengkap.length === 0 ? (
        <p className={styles.emptyState}>
          Belum ada pemasok yang punya harga untuk semua barang. Isi harga pembanding
          lebih dulu.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-[var(--space-4)]">
            <div className="col-span-full">
              <FormField
                helpText="Hanya pemasok dengan harga lengkap yang bisa ditetapkan."
                id="penetapan-pemasok"
                label="Pemasok terpilih"
                name="pemasok_id"
                required
              >
                <Select
                  id="penetapan-pemasok"
                  name="pemasok_id"
                  required
                >
                  <option value="">Pilih pemasok</option>
                  {lengkap.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nama}
                      {item.termurah ? " — total terendah" : ""}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <div className="col-span-full">
              <FormField
                helpText="Wajib bila pemasok bukan total harga terendah."
                id="penetapan-alasan"
                label="Alasan pemilihan"
                name="alasan"
              >
                <textarea
                  className="w-full min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] resize-y focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
                  id="penetapan-alasan"
                  name="alasan"
                  placeholder="Contoh: waktu kirim lebih cepat"
                />
              </FormField>
            </div>
          </div>

          <div className={styles.formActions}>
            <SubmitButton busy={pending} size="lg" variant="primary">
              Tetapkan pemasok
            </SubmitButton>
          </div>
        </>
      )}
    </Form>
  );
}
