import Link from "next/link";

import { Button } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
} from "@/components/ui/table";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PATH_PESANAN } from "./constants";
import { formatRupiah, formatTanggal } from "./format";
import { listPesananKetersediaan } from "./queries";
import { STATUS_PESANAN_OPTIONS } from "./types";

type KetersediaanScreenProps = {
  profile: Profile;
};

export async function KetersediaanScreen({ profile }: KetersediaanScreenProps) {
  const canAlokasi = cekIzin(profile.peran, "cek_alokasi_stok");

  if (!cekIzin(profile.peran, "lihat_ketersediaan_barang")) {
    return (
      <NoPermissionState
        judul="Akses ditolak"
        requiredRole="pengguna dengan peran aktif"
        teks="Peran Anda tidak memiliki akses ke layar ketersediaan barang. Hubungi administrator bila akses ini dibutuhkan."
      />
    );
  }

  const hasil = await listPesananKetersediaan();

  return (
    <section
      aria-label="Ketersediaan barang pesanan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        actions={
          <Button render={<Link href={PATH_PESANAN} />} size="sm" variant="outline">
            Daftar pesanan
          </Button>
        }
        description="Daftar pesanan terverifikasi yang menunggu pemeriksaan dan reservasi stok gudang sebelum pengiriman."
        title="Ketersediaan Barang & Alokasi Stok"
      />

      <TableCard.Root>
        <TableCard.Header
          badge={`${hasil.items.length} pesanan`}
          description={
            canAlokasi
              ? "Pilih pesanan untuk memeriksa stok tersedia dan menyimpan alokasi."
              : "Tampilan baca status ketersediaan stok pesanan."
          }
          title="Antrean cek & alokasi stok"
        />
        <Table aria-label="Antrean cek dan alokasi stok">
          <caption className="sr-only">Antrean cek dan alokasi stok</caption>
          <Table.Header>
            <Table.Head id="nomor" label="Nomor pesanan" />
            <Table.Head id="tanggal" label="Tanggal" />
            <Table.Head id="pelanggan" label="Pelanggan" />
            <Table.Head align="right" id="total" label="Total" />
            <Table.Head id="status" label="Status" />
            <Table.Head id="aksi" label="Aksi" />
          </Table.Header>
          <Table.Body>
            {hasil.error ? (
              <TableErrorState
                colSpan={6}
                message={hasil.error}
                description="Coba muat ulang halaman ini."
              />
            ) : hasil.items.length === 0 ? (
              <TableEmptyState
                colSpan={6}
                message="Belum ada pesanan terverifikasi yang menunggu alokasi stok."
              />
            ) : (
              hasil.items.map((p) => (
                <Table.Row id={p.id} key={p.id}>
                  <Table.Cell>
                    <span className="font-semibold">{p.nomor}</span>
                  </Table.Cell>
                  <Table.Cell>{formatTanggal(p.tanggal)}</Table.Cell>
                  <Table.Cell>{p.pelangganNama}</Table.Cell>
                  <Table.Cell align="right">
                    <span className="tabular-nums">{formatRupiah(p.total)}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PESANAN_OPTIONS}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <Button
                      className="h-[var(--control-height)]"
                      render={<Link href={`${PATH_PESANAN}/${p.id}`} />}
                      size="sm"
                    >
                      {canAlokasi ? "Periksa & alokasi" : "Lihat detail"}
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
      </TableCard.Root>
    </section>
  );
}
