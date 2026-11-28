"use client";

import { useActionState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { TextArea } from "@/components/ui-adopt/input";
import { NativeSelect } from "@/components/ui-adopt/select/select-native";
import { common as styles } from "@/modules/pengeluaran/ui/kelas";
import { tetapkanPemasokAction } from "../actions";
import { INITIAL_PEMILIHAN_ACTION_STATE } from "../form-state";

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
                <NativeSelect
                  id="penetapan-pemasok"
                  name="pemasok_id"
                  options={[
                    { value: "", label: "Pilih pemasok" },
                    ...lengkap.map((item) => ({
                      value: item.id,
                      label: `${item.nama}${item.termurah ? " — total terendah" : ""}`,
                    })),
                  ]}
                  required
                />
              </FormField>
            </div>

            <div className="col-span-full">
              <FormField
                helpText="Wajib bila pemasok bukan total harga terendah."
                id="penetapan-alasan"
                label="Alasan pemilihan"
                name="alasan"
              >
                <TextArea
                  className="min-h-[calc(var(--control-height)*2)]"
                  id="penetapan-alasan"
                  name="alasan"
                  placeholder="Contoh: waktu kirim lebih cepat"
                />
              </FormField>
            </div>
          </div>

          <div className={styles.formActions}>
            <Button busy={pending} size="lg" type="submit" variant="default">
              Tetapkan pemasok
            </Button>
          </div>
        </>
      )}
    </Form>
  );
}
