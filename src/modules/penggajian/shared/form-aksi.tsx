"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { ReactNode } from "react";

import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button, buttonVariants, type ButtonVariant } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog/confirm-dialog";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { Form, FormField } from "@/components/ui";
import type { AksiState } from "@/modules/penggajian/karyawan/actions";
import { useAksiForm } from "@/modules/penggajian/karyawan/components/use-aksi-form";

import { ui } from "@/modules/penggajian/ui/kelas";
export type IsianForm = {
  name: string;
  label: string;
  jenis?: "text" | "date" | "time" | "pilihan" | "file";
  terima?: string;
  pilihan?: readonly { value: string; label: string }[];
  wajib?: boolean;
  bantuan?: string;
  awal?: string;
  contoh?: string;
  lebar?: boolean;
};

type FormAksiProps = {
  aksi: (state: AksiState, formData: FormData) => Promise<AksiState>;
  judul?: string;
  /** One-line hint under the card title, as in the Figma forms. */
  petunjuk?: string;
  /** Cards rendered above the form card inside the same form, e.g. read-only identity. */
  atas?: ReactNode;
  isian: readonly IsianForm[];
  kirimLabel: string;
  batalHref?: string;
  batalLabel?: string;
  /** Destructive submits ask for confirmation first (ConfirmDialog). */
  konfirmasi?: { judul: string; pesan: string; ya: string; destructive?: boolean };
  /** Secondary for forms sharing a view with another primary action. */
  variant?: ButtonVariant;
  tersembunyi?: Record<string, string>;
  /** One button that sets every choice field whose name starts with `awalan`; each stays editable. */
  isiSemua?: { label: string; awalan: string; nilai: string };
};

/** One form shell for the payroll screens: labels above fields, server-side validation. */
export function FormAksi({ aksi, atas, batalHref, batalLabel = "Batal", isian, isiSemua, judul, kirimLabel, konfirmasi, petunjuk, tersembunyi, variant = "default" }: FormAksiProps) {
  const { fieldErrors: e, kirim, message, onSubmit, pending } = useAksiForm(aksi);
  const [buka, setBuka] = useState(false);
  const [tanggal, setTanggal] = useState<Record<string, string | null>>({});
  const [pilihan, setPilihan] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement | null>(null);

  const aksiForm = (
        <div className={ui.formActions}>
          <Button busy={pending} type="submit" variant={konfirmasi && konfirmasi.destructive !== false ? "destructive" : variant}>
            {kirimLabel}
          </Button>
          {batalHref ? (
            <Link className={buttonVariants({ variant: "outline" })} href={batalHref}>
              {batalLabel}
            </Link>
          ) : null}
        </div>
  );

  return (
    <>
      <Form
        className={ui.stack}
        onSubmit={(event) => {
          if (!konfirmasi) return onSubmit(event);
          event.preventDefault();
          formRef.current = event.currentTarget;
          setBuka(true);
        }}
      >
        <ActionStateNotice judulGagal="" state={message ? { message, ok: false } : null} />
        {atas}
        {Object.entries(tersembunyi ?? {}).map(([name, value]) => (
          <input key={name} name={name} type="hidden" value={value} />
        ))}
        {judul || isian.length > 0 ? (
          <section className={ui.card}>
            {judul ? <h2 className={ui.cardTitle}>{judul}</h2> : null}
            {petunjuk ? <p className={ui.cardHint}>{petunjuk}</p> : null}
            {isiSemua ? (
              <div className={ui.actions}>
                <Button
                  onClick={() => {
                    const target = isian.filter((f) => f.jenis === "pilihan" && f.name.startsWith(isiSemua.awalan));
                    setPilihan((nilai) => ({ ...nilai, ...Object.fromEntries(target.map((f) => [f.name, isiSemua.nilai])) }));
                  }}
                  type="button"
                  variant="outline"
                >
                  {isiSemua.label}
                </Button>
              </div>
            ) : null}
            {isian.length > 0 ? (
              <div className={ui.formGrid}>
                {isian.map((f) => (
                  <div className={f.lebar ? ui.formWide : undefined} key={f.name}>
                    <FormField error={e[f.name]} helpText={f.bantuan} label={f.label} name={f.name} required={f.wajib}>
                      {f.jenis === "pilihan" ? (
                        <Select
                          items={[...(f.pilihan ?? [])].map((item) => ({ id: item.value, label: item.label }))}
                          onSelectionChange={(key) => {
                            if (key !== null) setPilihan((nilai) => ({ ...nilai, [f.name]: String(key) }));
                          }}
                          placeholder="Pilih…"
                          selectedKey={pilihan[f.name] ?? (f.awal || null)}
                        >
                          {(item) => <Select.Item {...item} />}
                        </Select>
                      ) : f.jenis === "date" ? (
                        <DatePickerField
                          name={f.name}
                          onChange={(next) => setTanggal((nilai) => ({ ...nilai, [f.name]: next ?? "" }))}
                          value={tanggal[f.name] ?? f.awal ?? null}
                        />
                      ) : (
                        <Input accept={f.terima} defaultValue={f.awal} placeholder={f.contoh} type={f.jenis ?? "text"} />
                      )}
                    </FormField>
                  </div>
                ))}
              </div>
            ) : null}
            {aksiForm}
          </section>
        ) : null}
        {!(judul || isian.length > 0) ? aksiForm : null}
      </Form>
      {konfirmasi ? (
        <ConfirmDialog
          cancelLabel="Kembali"
          confirmLabel={konfirmasi.ya}
          description={konfirmasi.pesan}
          destructive={konfirmasi.destructive !== false}
          onConfirm={() => {
            setBuka(false);
            if (formRef.current) kirim(formRef.current);
          }}
          onOpenChange={setBuka}
          open={buka}
          title={konfirmasi.judul}
        />
      ) : null}
    </>
  );
}
