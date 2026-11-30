"use client";

import { useState } from "react";

import { DatePickerField } from "@/components/ui/datepicker";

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
