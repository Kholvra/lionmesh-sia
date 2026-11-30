"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { DatePickerField } from "@/components/ui/datepicker";
import { FormField, Select } from "@/components/ui";

type TanggalFilterProps = {
  defaultValue: string;
  id: string;
  label: string;
  max?: string;
  name: string;
};

function useFilterNavigation() {
  const pathname = usePathname();
  const router = useRouter();

  return (name: string, value: string) => {
    const params = new URLSearchParams(window.location.search);
    if (value) params.set(name, value);
    else params.delete(name);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
}

/** Controlled ISO date; every pick applies the report filter immediately. */
export function TanggalFilter({
  defaultValue,
  id,
  label,
  max,
  name,
}: TanggalFilterProps) {
  const [nilai, setNilai] = useState<string | null>(defaultValue || null);
  const apply = useFilterNavigation();

  return (
    <DatePickerField
      aria-label={label}
      id={id}
      maxValue={max || undefined}
      name={name}
      onChange={(next) => {
        setNilai(next);
        apply(name, next ?? "");
      }}
      size="sm"
      value={nilai}
    />
  );
}

type SelectFilterProps = {
  id: string;
  label: string;
  name: string;
  options: readonly { id: string; label: string }[];
  placeholder: string;
  selectedKey: string;
};

/** Select with an explicit blank option, so an empty query param means "all". */
export function SelectFilter({
  id,
  label,
  name,
  options,
  placeholder,
  selectedKey,
}: SelectFilterProps) {
  const apply = useFilterNavigation();

  return (
    <FormField id={id} label={label} name={name}>
      <Select
        defaultSelectedKey={selectedKey || ""}
        items={[{ id: "", label: placeholder }, ...options]}
        onSelectionChange={(key) => apply(name, key == null ? "" : String(key))}
        placeholder={placeholder}
      >
        {(item) => <Select.Item {...item} />}
      </Select>
    </FormField>
  );
}
