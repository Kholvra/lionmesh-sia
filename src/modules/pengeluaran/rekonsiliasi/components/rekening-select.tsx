"use client";

import { Select } from "@/components/ui/select/select";

export type RekeningOption = {
  id: string;
  label: string;
};

type RekeningSelectProps = {
  items: RekeningOption[];
  defaultSelectedKey: string;
};

/** Client wrapper for Select so Server Components never pass render-prop children. */
export function RekeningSelect({
  items,
  defaultSelectedKey,
}: RekeningSelectProps) {
  return (
    <Select
      defaultSelectedKey={defaultSelectedKey}
      items={items}
      name="rekening"
      placeholder="Semua rekening"
    >
      {(item) => <Select.Item {...item} />}
    </Select>
  );
}
