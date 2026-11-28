"use client";

import { useActionState, useRef, useState } from "react";

import { FormField, Input } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { FormFooter } from "@/components/ui/form-footer";
import { Notice } from "@/components/ui/notice";
import { PanelHeader } from "@/components/ui/panel-header";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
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
            name="gudang_id"
            onValueChange={setGudangId}
            options={[
              { label: "Pilih gudang", value: "" },
              ...gudang.map((item, index) => ({
                divider: index === 0,
                hint: item.kode,
                label: item.nama,
                value: item.id,
              })),
            ]}
            placeholder="Pilih gudang"
            value={gudangId}
            variant="custom"
          />
        </FormField>

        <FormField
          error={fieldErrors.tanggal_butuh}
          label="Tanggal butuh"
          name="tanggal_butuh"
          required
        >
          <Input id="tanggal_butuh" name="tanggal_butuh" type="date" />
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
            <textarea
              aria-describedby={
                fieldErrors.keterangan ? "keterangan-error" : "keterangan-help"
              }
              aria-invalid={fieldErrors.keterangan ? true : undefined}
              className="w-full min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] resize-y focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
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
            <SubmitButton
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
              variant="secondary"
            >
              Tambah baris
            </SubmitButton>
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
                    name="produk_id"
                    onValueChange={(value) => pilihProduk(row.key, value)}
                    options={[
                      { label: "Pilih produk", value: "" },
                      ...produk.map((item, index) => ({
                        divider: index === 0,
                        hint: item.kode,
                        label: item.nama,
                        value: item.id,
                      })),
                    ]}
                    placeholder="Pilih produk"
                    value={row.produkId}
                    variant="custom"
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
                    name="satuan_id"
                    onValueChange={(value) => updateRow(row.key, { satuanId: value })}
                    options={[
                      { label: "Pilih satuan", value: "" },
                      ...satuan.map((item, index) => ({
                        divider: index === 0,
                        hint: item.kode,
                        label: item.nama,
                        value: item.id,
                      })),
                    ]}
                    placeholder="Pilih satuan"
                    value={row.satuanId}
                    variant="custom"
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

              <SubmitButton
                aria-label={`Hapus baris ${index + 1}`}
                disabled={rows.length === 1}
                onClick={() =>
                  setRows((current) => current.filter((item) => item.key !== row.key))
                }
                size="lg"
                type="button"
                variant="secondary"
              >
                Hapus
              </SubmitButton>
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
