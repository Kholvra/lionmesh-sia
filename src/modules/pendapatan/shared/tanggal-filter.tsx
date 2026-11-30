"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { DatePickerField } from "@/components/ui/datepicker";

type TanggalFilterProps = {
  defaultValue: string;
  id: string;
  label: string;
  max?: string;
  name: string;
};

/** Controlled ISO date; every pick applies the report filter immediately. */
export function TanggalFilter({
  defaultValue,
  id,
  label,
  max,
  name,
}: TanggalFilterProps) {
  const [nilai, setNilai] = useState<string | null>(defaultValue || null);
  const pathname = usePathname();
  const router = useRouter();

  return (
    <DatePickerField
      aria-label={label}
      id={id}
      maxValue={max || undefined}
      name={name}
      onChange={(next) => {
        setNilai(next);
        const params = new URLSearchParams(window.location.search);
        if (next) params.set(name, next);
        else params.delete(name);
        const query = params.toString();
        router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }}
      size="sm"
      value={nilai}
    />
  );
}
