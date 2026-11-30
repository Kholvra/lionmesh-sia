"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  ActionStateNotice,
  FormField,
  FormFooter,
  PanelHeader,
} from "@/components/ui";
import { Input, TextArea } from "@/components/ui/input";
import type { Pelanggan } from "@/core/pelanggan";
import { createPelangganAction, updatePelangganAction } from "../actions";
import { PATH_PELANGGAN } from "../constants";
import { INITIAL_FORM_STATE } from "../form-state";

type PelangganFormProps = {
  mode: "new" | "edit";
  pelanggan?: Pelanggan | null;
  canManageCredit?: boolean;
};

export function PelangganForm({
  mode,
  pelanggan,
  canManageCredit = false,
}: PelangganFormProps) {
  const router = useRouter();
  const isEdit = mode === "edit" && Boolean(pelanggan);

  const boundAction =
    isEdit && pelanggan
      ? updatePelangganAction.bind(null, pelanggan.id)
      : createPelangganAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    INITIAL_FORM_STATE
  );

  useEffect(() => {
    if (state.ok && state.pelangganId) {
      router.push(`${PATH_PELANGGAN}?pelanggan=${state.pelangganId}`);
      router.refresh();
    }
  }, [state, router]);

  const fieldErrors = state.fieldErrors ?? {};
  const judulForm = isEdit
    ? `Ubah data pelanggan — ${pelanggan?.nama}`
    : "Tambah pelanggan baru";
  const batasKreditTerkunci = isEdit && !canManageCredit;

  return (
    <>
      <PanelHeader
        meta={
          isEdit
            ? "Perubahan data master berlaku untuk dokumen transaksi berikutnya."
            : "Lengkapi data pelanggan baru, termin pembayaran, dan informasi kontak."
        }
        title={judulForm}
      />

      <ActionStateNotice state={state.message ? state : null} />

      <form action={formAction} className="grid gap-[var(--space-4)]">
        <div className="grid grid-cols-2 gap-[var(--space-4)]">
          <div className="col-span-full">
            <FormField
              error={fieldErrors.nama?.[0]}
              label="Nama pelanggan"
              name="nama"
              required
            >
              <Input
                defaultValue={pelanggan?.nama ?? ""}
                name="nama"
                placeholder="PT Contoh Sejahtera"
              />
            </FormField>
          </div>

          <FormField
            error={fieldErrors.terminHari?.[0]}
            helpText="Bawaan: 30 hari. Isi 0 untuk tunai."
            label="Termin pembayaran (hari)"
            name="terminHari"
          >
            <Input
              defaultValue={pelanggan?.terminHari ?? 30}
              inputMode="numeric"
              name="terminHari"
              placeholder="30"
              type="number"
            />
          </FormField>

          <FormField
            error={fieldErrors.batasKredit?.[0]}
            helpText={
              batasKreditTerkunci
                ? "Batas kredit hanya dapat diubah oleh pengguna yang memiliki wewenang terkait."
                : "Batas kredit awal pelanggan (0 = tunai)."
            }
            label="Batas kredit awal (Rp)"
            name="batasKredit"
          >
            <Input
              defaultValue={pelanggan?.batasKredit ?? "0"}
              disabled={batasKreditTerkunci}
              inputMode="decimal"
              name="batasKredit"
              placeholder="0"
            />
          </FormField>
        </div>

        <section aria-labelledby="form-kontak-pelanggan" className="grid gap-[var(--space-4)]">
          <h3
            className="m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]"
            id="form-kontak-pelanggan"
          >
            Informasi kontak dan perpajakan
          </h3>

          <FormField error={fieldErrors.npwp?.[0]} label="NPWP" name="npwp">
            <Input
              defaultValue={pelanggan?.npwp ?? ""}
              name="npwp"
              placeholder="01.234.567.8-901.000"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-[var(--space-4)]">
            <FormField
              error={fieldErrors.telepon?.[0]}
              label="Nomor telepon"
              name="telepon"
            >
              <Input
                defaultValue={pelanggan?.telepon ?? ""}
                name="telepon"
                placeholder="021-12345678"
              />
            </FormField>

            <FormField error={fieldErrors.email?.[0]} label="Email" name="email">
              <Input
                defaultValue={pelanggan?.email ?? ""}
                name="email"
                placeholder="kontak@pelanggan.test"
                type="email"
              />
            </FormField>
          </div>

          <FormField
            error={fieldErrors.alamat?.[0]}
            label="Alamat lengkap"
            name="alamat"
          >
            <TextArea
              defaultValue={pelanggan?.alamat ?? ""}
              name="alamat"
              placeholder="Jl. Raya Industri No. 12, Bekasi"
              rows={3}
            />
          </FormField>
        </section>

        <FormFooter
          busy={isPending}
          busyLabel="Menyimpan..."
          cancelHref={
            pelanggan
              ? `${PATH_PELANGGAN}?pelanggan=${pelanggan.id}`
              : PATH_PELANGGAN
          }
          submitLabel={isPending ? "Menyimpan..." : "Simpan pelanggan"}
        />
      </form>
    </>
  );
}
