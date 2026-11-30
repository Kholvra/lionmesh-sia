"use client";

import { useState } from "react";

import { Select } from "@/components/ui/select/select";

const BULAN_OPTIONS = [
  { id: "01", label: "Januari" },
  { id: "02", label: "Februari" },
  { id: "03", label: "Maret" },
  { id: "04", label: "April" },
  { id: "05", label: "Mei" },
  { id: "06", label: "Juni" },
  { id: "07", label: "Juli" },
  { id: "08", label: "Agustus" },
  { id: "09", label: "September" },
  { id: "10", label: "Oktober" },
  { id: "11", label: "November" },
  { id: "12", label: "Desember" },
];

type PeriodeBulanSelectProps = {
  id: string;
  name: string;
  defaultValue: string;
};

/** Month+year selector backed by UI kit Select, submitting YYYY-MM via hidden input. */
export function PeriodeBulanSelect({
  id,
  name,
  defaultValue,
}: PeriodeBulanSelectProps) {
  const currentYear = new Date().getFullYear();
  const [initTahun, initBulan] = /^\d{4}-\d{2}$/.test(defaultValue)
    ? defaultValue.split("-")
    : [String(currentYear), "01"];

  const [bulan, setBulan] = useState(initBulan);
  const [tahun, setTahun] = useState(initTahun);

  const minYear = Math.min(2024, Number(initTahun) || currentYear);
  const topYear = Math.max(currentYear, Number(initTahun) || currentYear);
  const tahunOptions = Array.from(
    { length: topYear - minYear + 1 },
    (_, i) => {
      const y = String(topYear - i);
      return { id: y, label: y };
    },
  );

  return (
    <div className="flex items-center gap-[var(--space-2)]">
      <input name={name} type="hidden" value={`${tahun}-${bulan}`} />
      <div className="w-36">
        <Select
          aria-label="Bulan periode"
          id={id}
          items={BULAN_OPTIONS}
          onSelectionChange={(key) => {
            if (key != null) setBulan(String(key));
          }}
          selectedKey={bulan}
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </div>
      <div className="w-24">
        <Select
          aria-label="Tahun periode"
          items={tahunOptions}
          onSelectionChange={(key) => {
            if (key != null) setTahun(String(key));
          }}
          selectedKey={tahun}
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </div>
    </div>
  );
}
