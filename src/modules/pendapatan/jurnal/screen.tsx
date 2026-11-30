import Link from "next/link";

import {
  NoPermissionState,
  PageHeader,
} from "@/components/ui";
import {
  TableBody,
  TableCardHeader,
  TableCardRoot,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { FilterToolbar } from "@/modules/pendapatan/shared/filter-toolbar";
import { bolehLihatJurnal, daftarPeranJurnal } from "./akses";
import { formatUang, labelSumber } from "./format";
import { listJurnalPenjualan } from "./queries";

type JurnalListScreenProps = {
  profile: Profile;
  sumberTipe?: string;
  cari?: string;
};

const FILTER_OPTIONS = [
  { id: "SEMUA", label: "Semua sumber" },
  { id: "PENGIRIMAN", label: "Pengiriman (HPP)" },
  { id: "FAKTUR", label: "Faktur" },
  { id: "PENERIMAAN", label: "Penerimaan" },
  { id: "RETUR", label: "Retur" },
  { id: "PEMBALIKAN", label: "Pembalik" },
];

export async function JurnalListScreen({
  profile,
  sumberTipe = "SEMUA",
  cari = "",
}: JurnalListScreenProps) {
  if (!bolehLihatJurnal(profile.peran)) {
    const peran = daftarPeranJurnal();
    return (
      <NoPermissionState
        judul="Jurnal penjualan tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat jurnal penjualan dan HPP. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const rows = await listJurnalPenjualan({ sumberTipe, q: cari });

  return (
    <section
      aria-label="Jurnal Penjualan & HPP"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Jejak jurnal otomatis dari pengiriman (HPP), penerbitan faktur, penerimaan pembayaran, retur penjualan, dan jurnal pembalik."
        title="Jurnal Penjualan & HPP"
      />

      <div className="grid gap-[var(--space-4)]">
        <FilterToolbar
          actionPath="/pendapatan/jurnal"
          searchLabel="Cari jurnal"
          searchPlaceholder="Nomor sumber atau pemicu..."
          searchValue={cari}
          selectLabel="Sumber"
          selectOptions={FILTER_OPTIONS}
          selectParamName="sumber"
          selectValue={sumberTipe}
        />

        <TableCardRoot size="sm">
          <TableCardHeader
            badge={`${rows.length} jurnal`}
            description="Jurnal otomatis siklus pendapatan pada buku besar."
            title="Daftar jurnal penjualan"
          />
          <TableRoot aria-label="Daftar jurnal penjualan">
            <caption className="sr-only">Daftar jurnal penjualan</caption>
            <TableHeader>
              <TableHead id="tanggal" label="Tanggal" />
              <TableHead id="sumber" label="Sumber" />
              <TableHead id="nomor" label="Nomor Transaksi Asal" />
              <TableHead id="pemicu" label="Pemicu" />
              <TableHead id="debit" label="Total Debit" />
              <TableHead id="kredit" label="Total Kredit" />
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableEmptyState
                  colSpan={6}
                  message="Tidak ada jurnal untuk sumber atau kata kunci yang dipilih."
                />
              ) : (
                rows.map((row) => (
                  <TableRow id={row.id} key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatTanggal(row.tanggal)}
                    </TableCell>
                    <TableCell>{labelSumber(row.sumberTipe)}</TableCell>
                    <TableCell>
                      <Link
                        className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                        href={`/pendapatan/jurnal/${row.id}`}
                      >
                        {row.sumberNomor}
                      </Link>
                    </TableCell>
                    <TableCell>{row.sumberPemicu}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatUang(row.totalDebit)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatUang(row.totalKredit)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </TableRoot>
        </TableCardRoot>
      </div>
    </section>
  );
}
