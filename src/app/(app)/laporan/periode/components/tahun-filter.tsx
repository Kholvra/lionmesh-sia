"use client";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select/select";

const FILTER_CLASS = "mb-[var(--space-5)] flex flex-wrap items-end gap-[var(--space-3)] rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-4)] shadow-[var(--shadow-sm)]";
const FIELD_CLASS = "grid min-w-[var(--filter-field-min-width)] gap-[var(--space-1)]";
const LABEL_CLASS = "text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)] text-[color:var(--text-secondary)]";

type TahunFilterProps = {
  action: string;
  opsi: readonly number[];
  tahun: number;
};

/** Plain GET form so the chosen accounting year lives in the URL and survives reloads. */
export function TahunFilter({ action, opsi, tahun }: TahunFilterProps) {
  return (
    <form action={action} className={FILTER_CLASS} method="get">
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS} htmlFor="tahun">
          Tahun buku
        </label>
        <Select
          defaultSelectedKey={String(tahun)}
          id="tahun"
          items={opsi.map((item) => ({ id: String(item), label: String(item) }))}
          name="tahun"
          placeholder="Pilih tahun"
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </div>
      <Button type="submit">Tampilkan</Button>
    </form>
  );
}
