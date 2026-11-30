"use client";

import { useActionState, useState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { common as styles } from "@/modules/pengeluaran/ui/kelas";
import { tetapkanPemasokAction } from "../actions";
import { perluAlasan, type Perbandingan } from "../perbandingan";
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
  perbandingan: Perbandingan | null;
};

export function PenetapanForm({ pemasok, permintaanId, perbandingan, versi }: Props) {
  const [state, action, pending] = useActionState(
    tetapkanPemasokAction,
    INITIAL_PEMILIHAN_ACTION_STATE,
  );
  const [pemasokId, setPemasokId] = useState("");
  const wajibAlasan = perbandingan ? perluAlasan(perbandingan, pemasokId) : false;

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
                  items={lengkap.map((item) => ({
                    id: item.id,
                    label: `${item.nama}${item.termurah ? " — total terendah" : ""}`,
                  }))}
                  name="pemasok_id"
                  onSelectionChange={(key) => setPemasokId(key === null ? "" : String(key))}
                  placeholder="Pilih pemasok"
                  selectedKey={pemasokId || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>
            </div>

            <div className="col-span-full">
              <FormField
                helpText="Wajib bila pemasok bukan total harga terendah."
                id="penetapan-alasan"
                label="Alasan pemilihan"
                name="alasan"
                required={wajibAlasan}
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
