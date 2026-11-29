"use client";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select/select";
import type { PeriodeLaporan } from "@/core/ledger";

const FILTER_CLASS = "mb-[var(--space-5)] flex flex-wrap items-end gap-[var(--space-3)] rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-4)] shadow-[var(--shadow-sm)]";
const FIELD_CLASS = "grid min-w-[var(--filter-field-min-width)] gap-[var(--space-1)]";
const LABEL_CLASS = "text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)] text-[color:var(--text-secondary)]";

export interface OpsiFilter {
  value: string;
  label: string;
}

export interface SelectFilter {
  name: string;
  label: string;
  value?: string;
  options: readonly OpsiFilter[];
}

interface LaporanFilterProps {
  action: string;
  periodeOptions: readonly PeriodeLaporan[];
  periodeValue?: string;
  selects?: readonly SelectFilter[];
}

export function LaporanFilter({
  action,
  periodeOptions,
  periodeValue,
  selects = [],
}: LaporanFilterProps) {
  const nilaiPeriode = periodeValue ?? periodeOptions[0]?.kunci ?? "";

  return (
    <form action={action} className={FILTER_CLASS} method="get">
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS} htmlFor="periode">
          Periode
        </label>
        <Select
          defaultSelectedKey={nilaiPeriode || null}
          id="periode"
          items={periodeOptions.map((periode) => ({
            id: periode.kunci,
            label: periode.label,
          }))}
          name="periode"
          placeholder={periodeOptions.length === 0 ? "Belum ada periode" : "Pilih periode"}
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </div>

      {selects.map((select) => (
        <div className={FIELD_CLASS} key={select.name}>
          <label className={LABEL_CLASS} htmlFor={select.name}>
            {select.label}
          </label>
          <Select
            defaultSelectedKey={select.value ?? select.options[0]?.value ?? null}
            id={select.name}
            items={[...select.options].map((opsi) => ({
              id: opsi.value,
              label: opsi.label,
            }))}
            name={select.name}
            placeholder={select.options.length === 0 ? "Tidak ada pilihan" : `Pilih ${select.label.toLowerCase()}`}
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </div>
      ))}

      <Button type="submit">
        Tampilkan
      </Button>
    </form>
  );
}
