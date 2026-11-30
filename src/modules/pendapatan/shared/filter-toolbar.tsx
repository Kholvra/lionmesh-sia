"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export type FilterToolbarOption = {
  id: string;
  label: string;
};

type FilterToolbarProps = {
  actionPath: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchValue: string;
  selectLabel: string;
  selectParamName: string;
  selectValue: string;
  selectOptions: readonly FilterToolbarOption[];
  actions?: ReactNode;
};

/** Shared search + Select filter toolbar matching Penggajian and Pendapatan list screens. */
export function FilterToolbar({
  actionPath,
  searchLabel,
  searchPlaceholder,
  searchValue,
  selectLabel,
  selectParamName,
  selectValue,
  selectOptions,
  actions,
}: FilterToolbarProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function updateFilter(nextCari: string, nextSelect: string) {
    const params = new URLSearchParams();
    if (nextCari.trim()) params.set("q", nextCari.trim());
    if (nextSelect && nextSelect !== "SEMUA") {
      params.set(selectParamName, nextSelect);
    }

    startTransition(() => {
      const qs = params.toString();
      router.push(qs ? `${actionPath}?${qs}` : actionPath);
    });
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
      <div className="flex flex-wrap items-end gap-[var(--space-4)]">
        <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
          {searchLabel}
          <Input
            aria-label={searchLabel}
            defaultValue={searchValue}
            onChange={(e) => updateFilter(e.target.value, selectValue)}
            placeholder={searchPlaceholder}
            size="sm"
            type="search"
          />
        </label>

        <label className="grid min-w-56 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
          {selectLabel}
          <Select
            aria-label={selectLabel}
            items={[...selectOptions]}
            onSelectionChange={(key) =>
              updateFilter(searchValue, key === null ? "SEMUA" : String(key))
            }
            placeholder={selectOptions[0]?.label ?? "Semua"}
            selectedKey={selectValue}
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </label>
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-[var(--space-3)]">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
