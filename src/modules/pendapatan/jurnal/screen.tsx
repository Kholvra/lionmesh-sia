import Link from "next/link";

import {
  Button,
  buttonVariants,
} from "@/components/ui/button";
import {
  EmptyState,
  FormField,
  Input,
  NoPermissionState,
  PageHeader,
  Table,
  TableCard,
} from "@/components/ui";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { bolehLihatJurnal, daftarPeranJurnal } from "./akses";
import { formatUang, labelSumber } from "./format";
import { listJurnalPenjualan } from "./queries";

type JurnalListScreenProps = {
  profile: Profile;
  sumberTipe?: string;
  cari?: string;
};

const FILTER_TABS = [
  { key: "SEMUA", label: "Semua" },
  { key: "PENGIRIMAN", label: "Pengiriman (HPP)" },
  { key: "FAKTUR", label: "Faktur" },
  { key: "PENERIMAAN", label: "Penerimaan" },
  { key: "RETUR", label: "Retur" },
  { key: "PEMBALIKAN", label: "Pembalik" },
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
  const adaFilter = sumberTipe !== "SEMUA" || cari.trim() !== "";

  return (
    <div className="grid gap-[var(--space-6)]">
      <PageHeader
        description="Jejak jurnal otomatis dari pengiriman (HPP), penerbitan faktur, penerimaan pembayaran, retur penjualan, dan jurnal pembalik."
        title="Jurnal Penjualan & HPP"
      />

      <nav
        aria-label="Filter sumber jurnal"
        className="flex flex-wrap gap-[var(--space-2)]"
      >
        {FILTER_TABS.map((tab) => {
          const active = sumberTipe === tab.key;
          const href =
            tab.key === "SEMUA"
              ? "/pendapatan/jurnal"
              : `/pendapatan/jurnal?sumber=${tab.key}${cari ? `&q=${encodeURIComponent(cari)}` : ""}`;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={buttonVariants({
                variant: active ? "default" : "outline",
              })}
              href={href}
              key={tab.key}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div>
        <form
          action="/pendapatan/jurnal"
          className="flex flex-wrap items-end gap-[var(--space-3)]"
          method="GET"
        >
          {sumberTipe !== "SEMUA" ? (
            <input name="sumber" type="hidden" value={sumberTipe} />
          ) : null}
          <FormField id="cari-jurnal" label="Cari jurnal" name="q">
            <Input
              defaultValue={cari}
              id="cari-jurnal"
              name="q"
              placeholder="Cari nomor sumber atau pemicu..."
              size="sm"
              type="search"
            />
          </FormField>
          <Button type="submit" variant="outline">
            Cari
          </Button>
        </form>

        {rows.length === 0 ? (
          <div className="mt-[var(--space-4)]">
            <EmptyState
              actionHref={adaFilter ? "/pendapatan/jurnal" : undefined}
              actionLabel={adaFilter ? "Hapus filter" : undefined}
              judul="Belum ada jurnal penjualan"
              teks="Tidak ada jurnal untuk sumber atau kata kunci yang dipilih."
              variant="compact"
            />
          </div>
        ) : (
          <TableCard.Root className="mt-[var(--space-4)]" size="sm">
            <TableCard.Header
              badge={`${rows.length} jurnal`}
              description="Jurnal otomatis siklus pendapatan pada buku besar."
              title="Daftar jurnal penjualan"
            />
            <Table aria-label="Daftar jurnal penjualan">
              <caption className="sr-only">Daftar jurnal penjualan</caption>
            <Table.Header>
              <Table.Head id="tanggal" label="Tanggal" />
              <Table.Head id="sumber" label="Sumber" />
              <Table.Head id="nomor" label="Nomor Transaksi Asal" />
              <Table.Head id="pemicu" label="Pemicu" />
              <Table.Head align="right" id="debit" label="Total Debit" />
              <Table.Head align="right" id="kredit" label="Total Kredit" />
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row id={row.id} key={row.id}>
                  <Table.Cell>{formatTanggal(row.tanggal)}</Table.Cell>
                  <Table.Cell>{labelSumber(row.sumberTipe)}</Table.Cell>
                  <Table.Cell>
                    <Link
                      className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                      href={`/pendapatan/jurnal/${row.id}`}
                    >
                      {row.sumberNomor}
                    </Link>
                  </Table.Cell>
                  <Table.Cell>{row.sumberPemicu}</Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatUang(row.totalDebit)}
                  </Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatUang(row.totalKredit)}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </TableCard.Root>
        )}
      </div>

    </div>
  );
}
