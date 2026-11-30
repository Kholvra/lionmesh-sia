import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  TableBody,
  TableCardHeader,
  TableCardRoot,
  TableCell,
  TableEmptyState,
  TableErrorState,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { TableActionLink } from "@/modules/pendapatan/shared/table-action-link";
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
          <Link className={buttonVariants({ variant: "outline" })} href={PATH_PESANAN}>
            Daftar pesanan
          </Link>
        }
        description="Daftar pesanan terverifikasi yang menunggu pemeriksaan dan reservasi stok gudang sebelum pengiriman."
        title="Ketersediaan Barang & Alokasi Stok"
      />

      <TableCardRoot size="sm">
        <TableCardHeader
          badge={`${hasil.items.length} pesanan`}
          description={
            canAlokasi
              ? "Pilih pesanan untuk memeriksa stok tersedia dan menyimpan alokasi."
              : "Tampilan baca status ketersediaan stok pesanan."
          }
          title="Antrean cek & alokasi stok"
        />
        <TableRoot aria-label="Antrean cek dan alokasi stok">
          <caption className="sr-only">Antrean cek dan alokasi stok</caption>
          <TableHeader>
            <TableHead id="nomor" label="Nomor pesanan" />
            <TableHead id="tanggal" label="Tanggal" />
            <TableHead id="pelanggan" label="Pelanggan" />
            <TableHead id="total" label="Total" />
            <TableHead id="status" label="Status" />
            <TableHead id="aksi" label="Aksi" />
          </TableHeader>
          <TableBody>
            {hasil.error ? (
              <TableErrorState
                colSpan={6}
                description="Coba muat ulang halaman ini."
                message={hasil.error}
              />
            ) : hasil.items.length === 0 ? (
              <TableEmptyState
                colSpan={6}
                message="Belum ada pesanan terverifikasi yang menunggu alokasi stok."
              />
            ) : (
              hasil.items.map((p) => (
                <TableRow id={p.id} key={p.id}>
                  <TableCell>
                    <Link
                      className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                      href={`${PATH_PESANAN}/${p.id}`}
                    >
                      {p.nomor}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatTanggal(p.tanggal)}
                  </TableCell>
                  <TableCell>{p.pelangganNama}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {formatRupiah(p.total)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={p.status}
                      statuses={STATUS_PESANAN_OPTIONS}
                    />
                  </TableCell>
                  <TableCell>
                    <TableActionLink href={`${PATH_PESANAN}/${p.id}`}>
                      {canAlokasi ? "Periksa & alokasi" : "Lihat detail"}
                    </TableActionLink>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </TableRoot>
      </TableCardRoot>
    </section>
  );
}
