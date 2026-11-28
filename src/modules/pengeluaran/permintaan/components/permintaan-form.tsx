"use client";

import { useActionState, useRef, useState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice, Notice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { DatePickerField } from "@/components/ui-adopt/datepicker";
import { Input, TextArea } from "@/components/ui-adopt/input";
import { Select } from "@/components/ui-adopt/select/select";
import { FormFooter } from "@/components/ui/form-footer";
import { PanelHeader } from "@/components/ui/panel-header";
import type { Gudang, Produk, Satuan } from "@/core/master";
import type { Peran } from "@/lib/auth/types";
import { ajukanPermintaanAction } from "../actions";
import { PATH_PERMINTAAN } from "../constants";
import { INITIAL_PERMINTAAN_ACTION_STATE } from "../form-state";

type Row = {
  key: number;
  produkId: string;
  satuanId: string;
  qty: string;
};

type Props = {
  produk: readonly Produk[];
  satuan: readonly Satuan[];
  gudang: readonly Gudang[];
  peran: Peran | null;
};

export function PermintaanForm({ gudang, peran, produk, satuan }: Props) {
  const [state, formAction, pending] = useActionState(
    ajukanPermintaanAction,
    INITIAL_PERMINTAAN_ACTION_STATE,
  );
  const [rows, setRows] = useState<Row[]>([
    { key: 1, produkId: "", satuanId: "", qty: "" },
  ]);
  const nextKey = useRef(2);
  const [gudangId, setGudangId] = useState(() => (gudang.length === 1 ? gudang[0]?.id ?? "" : ""));

  const fieldErrors = state.fieldErrors ?? {};
  const isProduksi = peran === "Produksi";

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function pilihProduk(key: number, produkId: string) {
    const selected = produk.find((item) => item.id === produkId);
    updateRow(key, {
      produkId,
      satuanId: selected?.satuan_dasar_id ?? "",
    });
  }

  return (
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField
          error={fieldErrors.gudang_id}
          label="Gudang tujuan"
          name="gudang_id"
          required
        >
          <Select
            items={[
              { id: "", label: "Pilih gudang" },
              ...gudang.map((item, index) => ({
                divider: index === 0,
                id: item.id,
                label: item.nama,
                supportingText: item.kode,
              })),
            ]}
            name="gudang_id"
            onValueChange={setGudangId}
            placeholder="Pilih gudang"
            value={gudangId}
          />
        </FormField>

        <FormField
          error={fieldErrors.tanggal_butuh}
          label="Tanggal butuh"
          name="tanggal_butuh"
          required
        >
          <DatePickerField id="tanggal_butuh" name="tanggal_butuh" required />
        </FormField>

        {isProduksi ? (
          <div className="col-span-full">
            <FormField
              error={fieldErrors.wo_id}
              helpText="Referensi perintah produksi; wajib untuk pemohon Produksi."
              label="Referensi perintah produksi"
              name="wo_id"
              required
            >
              <Input id="wo_id" name="wo_id" placeholder="UUID perintah produksi" />
            </FormField>
          </div>
        ) : null}

        <div className="col-span-full">
          <FormField
            error={fieldErrors.keterangan}
            helpText="Opsional; ditampilkan pada detail permintaan."
            label="Keterangan"
            name="keterangan"
          >
            <TextArea
              className="min-h-[calc(var(--control-height)*2)]"
              id="keterangan"
              name="keterangan"
              placeholder="Keterangan kebutuhan (opsional)"
            />
          </FormField>
        </div>
      </div>

      <section aria-labelledby="baris-permintaan">
        <PanelHeader
          action={
            <Button
              onClick={() =>
                setRows((current) => [
                  ...current,
                  {
                    key: nextKey.current++,
                    produkId: "",
                    satuanId: "",
                    qty: "",
                  },
                ])
              }
              size="lg"
              type="button"
              variant="outline"
            >
              Tambah baris
            </Button>
          }
          id="baris-permintaan"
          meta="Minimal satu baris. Qty memakai maksimal 4 angka desimal."
          title="Barang yang diminta"
        />

        {fieldErrors.baris ? (
          <Notice tone="danger">{fieldErrors.baris}</Notice>
        ) : null}

        {rows.map((row, index) => (
          <div key={row.key}>
            <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] items-end gap-[var(--space-3)] mb-[var(--space-3)]">
              <div>
                <FormField
                  helpText="Pilih barang yang dibutuhkan."
                  id={`produk-${row.key}`}
                  label="Produk"
                  name="produk_id"
                >
                  <Select
                    items={[
                      { id: "", label: "Pilih produk" },
                      ...produk.map((item, itemIndex) => ({
                        divider: itemIndex === 0,
                        id: item.id,
                        label: item.nama,
                        supportingText: item.kode,
                      })),
                    ]}
                    name="produk_id"
                    onValueChange={(value) => pilihProduk(row.key, value)}
                    placeholder="Pilih produk"
                    value={row.produkId}
                  />
                </FormField>
              </div>

              <div>
                <FormField
                  helpText="Satuan dasar mengikuti produk yang dipilih."
                  id={`satuan-${row.key}`}
                  label="Satuan"
                  name="satuan_id"
                >
                  <Select
                    items={[
                      { id: "", label: "Pilih satuan" },
                      ...satuan.map((item, itemIndex) => ({
                        divider: itemIndex === 0,
                        id: item.id,
                        label: item.nama,
                        supportingText: item.kode,
                      })),
                    ]}
                    name="satuan_id"
                    onValueChange={(value) => updateRow(row.key, { satuanId: value })}
                    placeholder="Pilih satuan"
                    value={row.satuanId}
                  />
                </FormField>
              </div>

              <div>
                <FormField
                  helpText="Maksimal 4 angka desimal."
                  id={`qty-${row.key}`}
                  label="Qty"
                  name="qty"
                >
                  <Input
                    inputMode="decimal"
                    onChange={(event) => updateRow(row.key, { qty: event.target.value })}
                    placeholder="0"
                    value={row.qty}
                  />
                </FormField>
              </div>

              <Button
                aria-label={`Hapus baris ${index + 1}`}
                disabled={rows.length === 1}
                onClick={() =>
                  setRows((current) => current.filter((item) => item.key !== row.key))
                }
                size="lg"
                type="button"
                variant="outline"
              >
                Hapus
              </Button>
            </div>
            {fieldErrors[`baris_${index}`] ? (
              <Notice tone="danger">
                Baris {index + 1}: {fieldErrors[`baris_${index}`]}
              </Notice>
            ) : null}
          </div>
        ))}
      </section>

      <FormFooter
        busy={pending}
        busyLabel="Mengajukan..."
        cancelHref={PATH_PERMINTAAN}
        size="lg"
        submitLabel="Ajukan permintaan"
      />
    </form>
  );
}
