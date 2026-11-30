"use client";

import { useState, type ReactNode } from "react";

import { Select } from "@/components/ui/select/select";
import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { TabelData, type BarisTabel } from "@/modules/penggajian/shared/tabel-data";
import { ui } from "@/modules/penggajian/ui/kelas";

export function DaftarPeriode({ daftar, aksi }: { daftar: { tahun: string; baris: BarisTabel }[]; aksi?: ReactNode }) {
  const [tahun, setTahun] = useState("semua");
  const tahunTersedia = [...new Set(daftar.map((item) => item.tahun))].sort().reverse();
  const tampil = tahun === "semua" ? daftar : daftar.filter((item) => item.tahun === tahun);

  return (
    <div className={ui.stack}>
      <div className={ui.cardHeader}>
      <label className={`${ui.toolbarField} justify-self-start`}>
        Tahun
        <Select
          aria-label="Tahun"
          items={[{ id: "semua", label: "Semua tahun" }, ...tahunTersedia.map((nilai) => ({ id: nilai, label: nilai }))]}
          selectedKey={tahun}
          onSelectionChange={(key) => { if (key != null) setTahun(String(key)); }}
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </label>
      {aksi}
      </div>
      <TableCardRoot>
        <TableCardHeader title="Daftar periode penggajian" badge={`${tampil.length} periode`} />
        <TabelData
          baris={tampil.map((item) => item.baris)}
          caption="Daftar periode penggajian"
          kolom={[
            { id: "periode", header: "Periode" },
            { id: "rentang", header: "Rentang tanggal" },
            { id: "status", header: "Status" },
            { id: "riwayat", header: "Riwayat status" },
          ]}
          pesanKosong="Tidak ada periode untuk tahun ini."
        />
      </TableCardRoot>
    </div>
  );
}
