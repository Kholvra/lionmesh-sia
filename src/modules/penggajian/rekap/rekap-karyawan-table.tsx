"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { TabelData, type BarisTabel, type KolomTabel } from "@/modules/penggajian/shared/tabel-data";
import { ui } from "@/modules/penggajian/ui/kelas";

const SEMUA = "SEMUA";

export type DepartemenRekap = {
  id: string;
  label: string;
  baris: readonly (BarisTabel & { nama: string })[];
};

/** One employee table for HR and Supervisor Lapangan, filtered by department and name. */
export function RekapKaryawanTable({ departemen, kolom }: { departemen: readonly DepartemenRekap[]; kolom: readonly KolomTabel[] }) {
  const [pilihan, setPilihan] = useState(SEMUA);
  const [pencarian, setPencarian] = useState("");
  const terpilih = departemen.find((dep) => dep.id === pilihan);
  const kata = pencarian.trim().toLowerCase();
  const baris = (terpilih?.baris ?? departemen.flatMap((dep) => dep.baris))
    .filter((row) => !kata || row.nama.toLowerCase().includes(kata));

  return (
    <>
      <div className={`${ui.toolbar} flex-wrap`}>
        <label className={ui.toolbarField}>
          Departemen
          <Select
            aria-label="Departemen"
            items={[{ id: SEMUA, label: "Semua departemen" }, ...departemen.map(({ id, label }) => ({ id, label }))]}
            onSelectionChange={(key) => setPilihan(key == null ? SEMUA : String(key))}
            selectedKey={terpilih?.id ?? SEMUA}
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </label>
        <label className={ui.toolbarField}>
          Cari karyawan
          <Input size="sm" type="search" placeholder="Nama karyawan" value={pencarian} onChange={(event) => setPencarian(event.target.value)} />
        </label>
      </div>
      <TableCardRoot>
        <TableCardHeader title="Rekap per karyawan" />
        <TabelData
          key={JSON.stringify([terpilih?.id, kata])}
          baris={baris}
          caption="Rekap presensi dan lembur per karyawan"
          kolom={kolom}
          pesanKosong="Tidak ada karyawan yang cocok dengan filter."
        />
      </TableCardRoot>
    </>
  );
}
