"use client";

import { useActionState, useState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { imporMutasiAction, simpanProfilAction } from "../actions";
import { headerCsv } from "../csv";
import { INITIAL_REKON_ACTION_STATE } from "../form-state";
import { PeriodeBulanSelect } from "./periode-bulan-select";

type Profil = {
  id: string;
  nama: string;
  pemetaan: {
    tanggal: number;
    nominal: number;
    referensi: number | null;
    arah: number | null;
  };
};

type Props = {
  rekening: readonly { id: string; label: string }[];
  profil: readonly Profil[];
  periode: string;
};

const FILE_INPUT_CLASS =
  "block w-full text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)] file:mr-[var(--space-3)] file:cursor-pointer file:rounded-[var(--radius-md)] file:border-0 file:bg-[var(--ink-50)] file:px-[var(--space-3)] file:py-[var(--space-2)] file:text-[color:var(--text-primary)]";

function opsiKolom(header: readonly string[], kosong: string) {
  return [
    { id: "", label: kosong },
    ...header.map((nama, index) => ({
      id: String(index),
      label: nama || `Kolom ${index + 1}`,
    })),
  ];
}

export function ImporForm({ periode, profil, rekening }: Props) {
  const [state, action, pending] = useActionState(
    imporMutasiAction,
    INITIAL_REKON_ACTION_STATE,
  );
  const [header, setHeader] = useState<string[]>([]);
  const [pilihan, setPilihan] = useState<{ tanggal: string; nominal: string; referensi: string; arah: string }>({
    tanggal: "",
    nominal: "",
    referensi: "",
    arah: "",
  });

  function terapkanProfil(id: string) {
    const found = profil.find((item) => item.id === id);
    if (!found) return;
    setPilihan({
      tanggal: String(found.pemetaan.tanggal ?? ""),
      nominal: String(found.pemetaan.nominal ?? ""),
      referensi: found.pemetaan.referensi === null ? "" : String(found.pemetaan.referensi),
      arah: found.pemetaan.arah === null ? "" : String(found.pemetaan.arah),
    });
  }

  async function bacaHeader(berkas: File | null) {
    if (!berkas) {
      setHeader([]);
      return;
    }
    const teks = await berkas.text();
    setHeader(headerCsv(teks));
  }

  return (
    <div>
      <Form action={action}>
        <ActionStateNotice
          judulGagal=""
          judulSukses=""
          state={state}
          variant="inline"
        />

        <div className="grid grid-cols-2 gap-[var(--space-4)]">
          <FormField id="impor-rekening" label="Rekening bank" name="rekening_bank_id" required>
            <Select
              id="impor-rekening"
              items={rekening.map((item) => ({ id: item.id, label: item.label }))}
              name="rekening_bank_id"
              placeholder="Pilih rekening"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>

          <FormField id="impor-periode" label="Periode (bulan)" name="periode" required>
            <PeriodeBulanSelect defaultValue={periode} id="impor-periode" name="periode" />
          </FormField>

          <div className="col-span-2">
            <FormField
              helpText="CSV dengan header. Pemisah koma atau titik koma."
              id="impor-berkas"
              label="Berkas mutasi"
              name="berkas"
              required
            >
              <input
                accept=".csv,text/csv"
                className={FILE_INPUT_CLASS}
                id="impor-berkas"
                name="berkas"
                onChange={(event) => void bacaHeader(event.target.files?.[0] ?? null)}
                type="file"
              />
            </FormField>
          </div>

          {profil.length > 0 ? (
            <div className="col-span-2">
              <FormField id="impor-profil" label="Pakai profil pemetaan" name="profil_id">
                <Select
                  defaultSelectedKey=""
                  id="impor-profil"
                  items={profil.map((item) => ({ id: item.id, label: item.nama }))}
                  onSelectionChange={(key) => terapkanProfil(key === null ? "" : String(key))}
                  placeholder="Tanpa profil"
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>
            </div>
          ) : null}
        </div>

        {header.length === 0 ? (
          <p className="m-0 mt-[var(--space-1)] text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Pilih berkas untuk membaca header kolom.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-[var(--space-4)]">
            <FormField id="kolom-tanggal" label="Kolom tanggal" name="kolom_tanggal" required>
              <Select
                id="kolom-tanggal"
                items={opsiKolom(header, "Pilih kolom")}
                name="kolom_tanggal"
                onSelectionChange={(key) => setPilihan({ ...pilihan, tanggal: key === null ? "" : String(key) })}
                placeholder="Pilih kolom"
                selectedKey={pilihan.tanggal}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>

            <FormField id="kolom-nominal" label="Kolom nominal" name="kolom_nominal" required>
              <Select
                id="kolom-nominal"
                items={opsiKolom(header, "Pilih kolom")}
                name="kolom_nominal"
                onSelectionChange={(key) => setPilihan({ ...pilihan, nominal: key === null ? "" : String(key) })}
                placeholder="Pilih kolom"
                selectedKey={pilihan.nominal}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>

            <FormField id="kolom-referensi" label="Kolom referensi (opsional)" name="kolom_referensi">
              <Select
                id="kolom-referensi"
                items={opsiKolom(header, "Tidak ada")}
                name="kolom_referensi"
                onSelectionChange={(key) => setPilihan({ ...pilihan, referensi: key === null ? "" : String(key) })}
                placeholder="Tidak ada"
                selectedKey={pilihan.referensi}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>

            <FormField id="kolom-arah" label="Kolom arah (opsional)" name="kolom_arah">
              <Select
                id="kolom-arah"
                items={opsiKolom(header, "Tanpa kolom arah")}
                name="kolom_arah"
                onSelectionChange={(key) => setPilihan({ ...pilihan, arah: key === null ? "" : String(key) })}
                placeholder="Tanpa kolom arah"
                selectedKey={pilihan.arah}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>
          </div>
        )}

        <div className={common.formActions}>
          <Button busy={pending} size="lg" type="submit">
            {pending ? "Mengimpor..." : "Impor mutasi"}
          </Button>
        </div>
      </Form>

      <hr className="mt-[var(--space-6)] mb-[var(--space-4)] border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

      <ProfilForm rekening={rekening} />
    </div>
  );
}

function ProfilForm({ rekening }: { rekening: readonly { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(
    simpanProfilAction,
    INITIAL_REKON_ACTION_STATE,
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
        <FormField id="profil-nama" label="Nama profil pemetaan" name="nama" required>
          <Input id="profil-nama" name="nama" placeholder="Contoh: BCA koran" />
        </FormField>
        <FormField id="profil-rekening" label="Rekening" name="rekening_bank_id">
          <Select
            items={rekening.map((item) => ({ id: item.id, label: item.label }))}
            name="rekening_bank_id"
            placeholder="Semua rekening"
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </FormField>
        <FormField id="profil-tanggal" label="Indeks kolom tanggal" name="kolom_tanggal" required>
          <Input id="profil-tanggal" inputMode="numeric" name="kolom_tanggal" placeholder="0" />
        </FormField>
        <FormField id="profil-nominal" label="Indeks kolom nominal" name="kolom_nominal" required>
          <Input id="profil-nominal" inputMode="numeric" name="kolom_nominal" placeholder="1" />
        </FormField>
        <FormField id="profil-referensi" label="Indeks kolom referensi" name="kolom_referensi">
          <Input id="profil-referensi" inputMode="numeric" name="kolom_referensi" placeholder="2" />
        </FormField>
        <FormField id="profil-arah" label="Indeks kolom arah" name="kolom_arah">
          <Input id="profil-arah" inputMode="numeric" name="kolom_arah" placeholder="3" />
        </FormField>
      </div>

      <div className={common.formActions}>
        <Button busy={pending} size="lg" type="submit" variant="outline">
          {pending ? "Menyimpan..." : "Simpan profil"}
        </Button>
      </div>
    </Form>
  );
}
