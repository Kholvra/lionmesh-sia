"use client";

import { useState } from "react";

import { DatePickerField } from "@/components/ui/datepicker";
import { FormField, Select } from "@/components/ui";

type TanggalFilterProps = {
  defaultValue: string;
  id: string;
  label: string;
  max?: string;
  name: string;
};

/** Controlled ISO date so a pick updates the hidden input submitted by the GET form. */
export function TanggalFilter({
  defaultValue,
  id,
  label,
  max,
  name,
}: TanggalFilterProps) {
  const [nilai, setNilai] = useState<string | null>(defaultValue || null);

  return (
    <DatePickerField
      aria-label={label}
      id={id}
      maxValue={max || undefined}
      name={name}
      onChange={setNilai}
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
  return (
    <FormField id={id} label={label} name={name}>
      <Select
        defaultSelectedKey={selectedKey || ""}
        items={[{ id: "", label: placeholder }, ...options]}
        placeholder={placeholder}
      >
        {(item) => <Select.Item {...item} />}
      </Select>
    </FormField>
  );
}
