"use client";
import { useState } from "react";

import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { FormFooter } from "@/components/ui/form-footer";
import { Notice } from "@/components/ui/alert/notice";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import type { AksiState } from "@/modules/penggajian/karyawan/actions";
import { useAksiForm } from "@/modules/penggajian/karyawan/components/use-aksi-form";
import { TIPE_KARYAWAN } from "@/modules/penggajian/karyawan/rules";
import type { DaftarAktif, Karyawan } from "@/modules/penggajian/karyawan/types";
import { ui } from "@/modules/penggajian/ui/kelas";

type KaryawanFormProps = {
  aksi: (state: AksiState, formData: FormData) => Promise<AksiState>;
  daftar: DaftarAktif;
  batalHref: string;
  /** Present when editing; NIK is then fixed. */
  karyawan?: Karyawan;
};

export function KaryawanForm({ aksi, batalHref, daftar, karyawan }: KaryawanFormProps) {
  const { fieldErrors: e, message, onSubmit, pending } = useAksiForm(aksi);
  const [tanggalMasuk, setTanggalMasuk] = useState(karyawan?.tanggalMasuk ?? null);
  const [tanggalBerlaku, setTanggalBerlaku] = useState<string | null>(null);
  const ubah = Boolean(karyawan);
  const opsi = (list: readonly { id: string; nama: string }[]) =>
    list.map((item) => ({ id: item.id, label: item.nama }));

  return (
    <Form className={ui.card} onSubmit={onSubmit}>
      {message ? <Notice title={message} tone="danger" /> : null}
      <p className={ui.cardHint}>
        Tanda * wajib diisi. NIK 16 digit angka dan tidak boleh sama dengan karyawan lain.
      </p>

      <fieldset className={ui.formSection}>
        <legend className={ui.legend}>Identitas</legend>
        <div className={ui.formGrid}>
          {ubah ? (
            <FormField helpText="NIK tidak bisa diubah." label="NIK" name="nikTetap">
              <Input className={ui.numeric} readOnly value={karyawan?.nik} />
            </FormField>
          ) : (
            <FormField error={e.nik} label="NIK" name="nik" required>
              <Input autoComplete="off" className={ui.numeric} inputMode="numeric" maxLength={16} placeholder="3216051290010005" />
            </FormField>
          )}
          <FormField error={e.nama} label="Nama lengkap" name="nama" required>
            <Input defaultValue={karyawan?.nama} />
          </FormField>
          <FormField error={e.departemenId} label="Departemen" name="departemenId" required>
            <Select defaultSelectedKey={karyawan?.departemenId ?? null} items={opsi(daftar.departemen)} placeholder="Pilih departemen">
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
          <FormField error={e.jabatanId} label="Jabatan" name="jabatanId" required>
            <Select defaultSelectedKey={karyawan?.jabatanId ?? null} items={opsi(daftar.jabatan)} placeholder="Pilih jabatan">
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
          <FormField error={e.tipe} label="Tipe" name="tipe" required>
            <Select
              defaultSelectedKey={karyawan?.tipe ?? null}
              items={TIPE_KARYAWAN.map((item) => ({ id: item.value, label: item.label }))}
              placeholder="Pilih tipe"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
          <FormField error={e.tanggalMasuk} label="Tanggal masuk" name="tanggalMasuk" required>
            <DatePickerField name="tanggalMasuk" onChange={setTanggalMasuk} value={tanggalMasuk} />
          </FormField>
        </div>
      </fieldset>

      <fieldset className={ui.formSection}>
        <legend className={ui.legend}>Pajak dan rekening</legend>
        <div className={ui.formGrid}>
          <FormField error={e.ptkpKode} helpText="Hanya kategori dari daftar PTKP yang berlaku." label="Status PTKP" name="ptkpKode" required>
            <Select
              defaultSelectedKey={karyawan?.ptkpKode ?? null}
              items={daftar.ptkp.map((item) => ({ id: item.kode, label: `${item.kode} · ${item.keterangan}` }))}
              placeholder="Pilih status PTKP"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
          <FormField error={e.rekeningNamaBank} label="Nama bank" name="rekeningNamaBank" required>
            <Input defaultValue={karyawan?.rekening.namaBank} placeholder="BCA" />
          </FormField>
          <FormField error={e.rekeningNomor} helpText="Angka saja." label="Nomor rekening" name="rekeningNomor" required>
            <Input className={ui.numeric} defaultValue={karyawan?.rekening.nomor} inputMode="numeric" />
          </FormField>
          <FormField error={e.rekeningNamaPemilik} label="Nama pemilik rekening" name="rekeningNamaPemilik" required>
            <Input defaultValue={karyawan?.rekening.namaPemilik} />
          </FormField>
        </div>
      </fieldset>

      {ubah ? null : (
        <fieldset className={ui.formSection}>
          <legend className={ui.legend}>Gaji pokok awal</legend>
          <div className={ui.formGrid}>
            <FormField error={e.gajiPokok} helpText="Rupiah, tanpa desimal. Contoh: 2.500.000" label="Gaji pokok" name="gajiPokok" required>
              <Input className={ui.numeric} inputMode="numeric" />
            </FormField>
            <FormField error={e.tanggalBerlaku} label="Tanggal berlaku" name="tanggalBerlaku" required>
              <DatePickerField name="tanggalBerlaku" onChange={setTanggalBerlaku} value={tanggalBerlaku} />
            </FormField>
          </div>
        </fieldset>
      )}

      <FormFooter
        busy={pending}
        busyLabel="Menyimpan…"
        cancelHref={batalHref}
        submitLabel={ubah ? "Simpan perubahan" : "Simpan karyawan"}
      />
    </Form>
  );
}
