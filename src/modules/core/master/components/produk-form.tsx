"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Input } from "@/components/ui-adopt/input";
import { NativeSelect } from "@/components/ui-adopt/select/select-native";
import { FormFooter } from "@/components/ui/form-footer";
import type { KategoriProduk, Produk, Satuan } from "@/core/master/types";

import { simpanProdukAction } from "../actions";
import { PATH_MASTER_PRODUK } from "../constants";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";
import { PILIHAN_TIPE_PRODUK } from "../format";

type ProdukFormProps = {
  produk?: Produk;
  satuanAktif: readonly Satuan[];
  kategori: readonly KategoriProduk[];
};

export function ProdukForm({ kategori, produk, satuanAktif }: ProdukFormProps) {
  const [state, formAction, pending] = useActionState(
    simpanProdukAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};
  const cancelHref = produk
    ? `${PATH_MASTER_PRODUK}?id=${produk.id}`
    : PATH_MASTER_PRODUK;

  // Entri lama yang satuannya dinonaktifkan tetap tampil apa adanya, supaya
  // produk lama masih bisa disunting tanpa mengganti satuan dasarnya.
  const satuanPilihan = [...satuanAktif];
  if (produk && !satuanPilihan.some((item) => item.id === produk.satuan_dasar_id)) {
    satuanPilihan.push({
      id: produk.satuan_dasar_id,
      kode: `${produk.satuan_dasar_kode} (nonaktif)`,
      nama: produk.satuan_dasar_nama,
      aktif: false,
      created_at: "",
      updated_at: "",
    });
  }

  const kategoriPilihan = kategori.filter((item) => item.aktif);

  return (
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      {produk ? <input name="id" type="hidden" value={produk.id} /> : null}

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField error={fieldErrors.kode} label="Kode produk" name="kode" required>
          <Input
            autoComplete="off"
            defaultValue={produk?.kode ?? ""}
            name="kode"
            placeholder="Contoh: PRD-001"
          />
        </FormField>

        <FormField
          error={fieldErrors.tipe}
          helpText="Tipe menentukan akun persediaan (120, 121, 122)."
          label="Tipe produk"
          name="tipe"
          required
        >
          <NativeSelect defaultValue={produk?.tipe ?? ""} name="tipe">
            <option value="">Pilih tipe</option>
            {PILIHAN_TIPE_PRODUK.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <div className="col-span-full">
          <FormField error={fieldErrors.nama} label="Nama produk" name="nama" required>
            <Input
              autoComplete="off"
              defaultValue={produk?.nama ?? ""}
              name="nama"
              placeholder="Contoh: Besi Beton Ulir 10 mm"
            />
          </FormField>
        </div>

        <FormField
          error={fieldErrors.satuan_dasar}
          helpText={
            satuanPilihan.length > satuanAktif.length
              ? "Satuan aktif tersedia; satuan yang sudah dipakai produk ini tetap bisa dipilih walau nonaktif."
              : "Hanya satuan aktif yang bisa dipilih."
          }
          label="Satuan dasar"
          name="satuan_dasar"
          required
        >
          <NativeSelect
            defaultValue={produk?.satuan_dasar_id ?? ""}
            name="satuan_dasar"
          >
            <option value="">Pilih satuan</option>
            {satuanPilihan.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          error={fieldErrors.kategori}
          helpText="Opsional; hanya kategori aktif yang bisa dipilih."
          label="Kategori produk"
          name="kategori"
        >
          <NativeSelect defaultValue={produk?.kategori_id ?? ""} name="kategori">
            <option value="">Tanpa kategori</option>
            {kategoriPilihan.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      <FormFooter
        busy={pending}
        busyLabel="Menyimpan..."
        cancelHref={cancelHref}
        submitLabel={produk ? "Simpan perubahan" : "Simpan produk"}
      />
    </form>
  );
}
