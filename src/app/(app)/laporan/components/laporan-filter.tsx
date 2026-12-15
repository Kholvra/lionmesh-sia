"use client";

import { useRouter } from "next/navigation";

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
  /** Long option lists (COA, products) get a searchable combobox instead of a plain list. */
  searchable?: boolean;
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
  const router = useRouter();
  const nilaiPeriode = periodeValue ?? periodeOptions[0]?.kunci ?? "";

  function navigateWith(overrides: Record<string, string>) {
    const params = new URLSearchParams();
    const nextPeriode = overrides.periode ?? nilaiPeriode;
    if (nextPeriode) {
      params.set("periode", nextPeriode);
    }
    for (const select of selects) {
      const currentValue = select.value ?? select.options[0]?.value ?? "";
      const nextValue = overrides[select.name] ?? currentValue;
      if (nextValue) {
        params.set(select.name, nextValue);
      }
    }
    const query = params.toString();
    router.push(query ? `${action}?${query}` : action);
  }

  return (
    <div className={FILTER_CLASS} role="search">
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS} htmlFor="periode">
          Periode
        </label>
        <Select
          aria-label="Periode"
          id="periode"
          items={periodeOptions.map((periode) => ({
            id: periode.kunci,
            label: periode.label,
          }))}
          name="periode"
          onSelectionChange={(key) => {
            if (key == null) return;
            navigateWith({ periode: String(key) });
          }}
          placeholder={periodeOptions.length === 0 ? "Belum ada periode" : undefined}
          selectedKey={nilaiPeriode || null}
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </div>

      {selects.map((select) => {
        const currentValue = select.value ?? select.options[0]?.value ?? "";
        const selectedKey = select.options.some(
          (opsi) => opsi.value === currentValue,
        )
          ? currentValue
          : null;
        return (
          <div className={FIELD_CLASS} key={select.name}>
            <label className={LABEL_CLASS} htmlFor={select.name}>
              {select.label}
            </label>
            {(() => {
              const items = [...select.options].map((opsi) => ({
                id: opsi.value,
                label: opsi.label,
              }));
              const placeholder =
                select.options.length === 0 ? "Tidak ada pilihan" : undefined;
              const onSelectionChange = (key: string | number | null) => {
                if (key == null) return;
                navigateWith({ [select.name]: String(key) });
              };

              return select.searchable ? (
                <Select.ComboBox
                  aria-label={select.label}
                  id={select.name}
                  items={items}
                  name={select.name}
                  onSelectionChange={onSelectionChange}
                  placeholder={placeholder}
                  selectedKey={selectedKey}
                >
                  {(item) => <Select.Item {...item} />}
                </Select.ComboBox>
              ) : (
                <Select
                  aria-label={select.label}
                  id={select.name}
                  items={items}
                  name={select.name}
                  onSelectionChange={onSelectionChange}
                  placeholder={placeholder}
                  selectedKey={selectedKey}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              );
            })()}
          </div>
        );
      })}
    </div>
  );
}
