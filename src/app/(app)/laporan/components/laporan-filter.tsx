import { Button } from "@/components/ui-adopt/button";
import { NativeSelect } from "@/components/ui-adopt/select/select-native";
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
        <NativeSelect
          defaultValue={nilaiPeriode}
          id="periode"
          name="periode"
        >
          {periodeOptions.length === 0 ? (
            <option value="">Belum ada periode</option>
          ) : (
            periodeOptions.map((periode) => (
              <option key={periode.kunci} value={periode.kunci}>
                {periode.label}
              </option>
            ))
          )}
        </NativeSelect>
      </div>

      {selects.map((select) => (
        <div className={FIELD_CLASS} key={select.name}>
          <label className={LABEL_CLASS} htmlFor={select.name}>
            {select.label}
          </label>
          <NativeSelect
            defaultValue={select.value ?? select.options[0]?.value ?? ""}
            id={select.name}
            name={select.name}
          >
            {select.options.length === 0 ? (
              <option value="">Tidak ada pilihan</option>
            ) : (
              select.options.map((opsi) => (
                <option key={opsi.value} value={opsi.value}>
                  {opsi.label}
                </option>
              ))
            )}
          </NativeSelect>
        </div>
      ))}

      <Button type="submit">
        Tampilkan
      </Button>
    </form>
  );
}
