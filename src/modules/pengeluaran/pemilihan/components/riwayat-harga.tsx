"use client";

import { useMemo } from "react";

import {
  DataTable,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { RiwayatHarga } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { formatTanggalSingkat } from "../format";

type Baris = {
  id: string;
  tanggal: string;
  barang: string;
  pemasok: string;
  harga: string;
};

type Props = {
  riwayat: readonly RiwayatHarga[];
  namaBarang: Readonly<Record<string, string>>;
};

export function RiwayatHargaTable({ namaBarang, riwayat }: Props) {
  const baris = useMemo<Baris[]>(
    () =>
      riwayat.map((item) => ({
        id: item.id,
        tanggal: item.tanggal,
        barang: namaBarang[item.produkId] ?? item.produkId,
        pemasok: item.pemasokNama,
        harga: item.harga,
      })),
    [namaBarang, riwayat],
  );
  const columns = useMemo<DataTableColumn<Baris>[]>(
    () => [
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.barang,
        render: (row) => row.barang,
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasok,
        render: (row) => row.pemasok,
      },
      {
        id: "harga",
        header: "Harga net",
        align: "right",
        sortValue: (row) => Number(rupiahKeCents(row.harga)),
        render: (row) => formatRupiah(rupiahKeCents(row.harga)),
      },
    ],
    [],
  );
  const tabel = useTableState(baris, {
    columns,
    emptyMessage: "Belum ada riwayat harga untuk barang di permintaan ini.",
  });

  return (
    <DataTable
      caption="Riwayat harga semua permintaan untuk barang yang sama."
      columns={columns}
      emptyMessage={tabel.emptyMessage}
      onPageChange={tabel.onPageChange}
      onSortChange={tabel.onSortChange}
      page={tabel.page}
      rowKey={(row) => row.id}
      rows={tabel.visibleRows}
      sort={tabel.sort}
      totalItems={tabel.totalItems}
      variant="compact"
    />
  );
}
