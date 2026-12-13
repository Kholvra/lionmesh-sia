"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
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
  satuanTerkunci?: boolean;
};

export function ProdukForm({ kategori, produk, satuanAktif, satuanTerkunci = false }: ProdukFormProps) {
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
          <Select
            defaultSelectedKey={produk?.tipe ?? null}
            items={PILIHAN_TIPE_PRODUK.map((item) => ({
              id: item.value,
              label: item.label,
            }))}
            placeholder="Pilih tipe"
          >
            {(item) => <Select.Item {...item} />}
          </Select>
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
            satuanTerkunci
              ? "Satuan dasar tidak dapat diubah karena produk sudah dipakai stok atau dokumen."
              : satuanPilihan.length > satuanAktif.length
                ? "Satuan aktif tersedia; satuan yang sudah dipakai produk ini tetap bisa dipilih walau nonaktif."
                : "Hanya satuan aktif yang bisa dipilih."
          }
          label="Satuan dasar"
          name="satuan_dasar"
          required
        >
          {satuanTerkunci && produk ? (
            <>
              <Input readOnly value={`${produk.satuan_dasar_kode} — ${produk.satuan_dasar_nama}`} />
              <input name="satuan_dasar" type="hidden" value={produk.satuan_dasar_id} />
            </>
          ) : (
            <Select
              defaultSelectedKey={produk?.satuan_dasar_id ?? null}
              items={satuanPilihan.map((item) => ({
                id: item.id,
                label: `${item.kode} — ${item.nama}`,
              }))}
              placeholder="Pilih satuan"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          )}
        </FormField>

        <FormField
          error={fieldErrors.kategori}
          helpText="Opsional; hanya kategori aktif yang bisa dipilih."
          label="Kategori produk"
          name="kategori"
        >
          <Select
            defaultSelectedKey={produk?.kategori_id ?? ""}
            items={[
              { id: "", label: "Tanpa kategori" },
              ...kategoriPilihan.map((item) => ({
                id: item.id,
                label: `${item.kode} — ${item.nama}`,
              })),
            ]}
            placeholder="Tanpa kategori"
          >
            {(item) => <Select.Item {...item} />}
          </Select>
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
