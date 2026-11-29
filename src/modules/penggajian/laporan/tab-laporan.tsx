"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import { SegmentedTabs } from "@/components/ui/segmented-tabs";

type TabLaporanProps = {
  tabs: readonly { key: string; label: string }[];
  /** Panels are rendered on the server and picked here, so no data crosses to the client. */
  panels: Record<string, ReactNode>;
};

/** Switches between the report views without leaving the page (Figma "Per departemen / Per karyawan / Tenaga kerja langsung"). */
export function TabLaporan({ panels, tabs }: TabLaporanProps) {
  const [aktif, setAktif] = useState(tabs[0]?.key ?? "");
  return (
    <div className="grid gap-[var(--space-4)]">
      <SegmentedTabs items={tabs} label="Tampilan laporan" onValueChange={setAktif} value={aktif} />
      <div role="tabpanel">{panels[aktif]}</div>
    </div>
  );
}
