import Link from "next/link";
import { notFound } from "next/navigation";

import { NoPermissionState, PageHeader, Ringkasan } from "@/components/ui";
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
import { bolehLihatJurnalPengeluaran, daftarPeranJurnalPengeluaran } from "./akses";
import { formatUangPengeluaran, labelSumberPengeluaran } from "./format";
import { getJurnalPengeluaranDetail } from "./queries";

type Props = {
  profile: Profile;
  id: string;
};

function hrefSumber(
  tipe: string,
  sumberId: string,
  jurnalAsalId: string | null,
): string | null {
  const id = encodeURIComponent(sumberId);
  if (tipe === "PENERIMAAN_BARANG") {
    return `/pengeluaran/penerimaan?penerimaan=${id}`;
  }
  if (tipe === "INVOICE_PEMASOK") {
    return `/pengeluaran/invoice-pemasok?invoice=${id}`;
  }
  if (tipe === "PEMBAYARAN_PEMASOK") {
    return `/pengeluaran/pembayaran?bayar=${id}`;
  }
  if (tipe === "PEMBALIKAN" && jurnalAsalId) {
    return `/pengeluaran/jurnal/${jurnalAsalId}`;
  }
  return null;
}

export async function JurnalPengeluaranDetailScreen({ id, profile }: Props) {
  if (!bolehLihatJurnalPengeluaran(profile.peran)) {
    const peran = daftarPeranJurnalPengeluaran();
    return (
      <NoPermissionState
        judul="Detail jurnal tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat rincian jurnal pengeluaran. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const detail = await getJurnalPengeluaranDetail(id);
  if (!detail) {
    notFound();
  }

  const sumberHref = hrefSumber(
    detail.sumberTipe,
    detail.sumberId,
    detail.jurnalAsalId,
  );

  return (
    <div className="grid gap-[var(--space-6)]">
      <PageHeader
        back={{ href: "/pengeluaran/jurnal", label: "Kembali ke jurnal pengeluaran" }}
        breadcrumb={["Siklus Pengeluaran", "Jurnal Pengeluaran", detail.sumberNomor]}
        description={`Sumber: ${labelSumberPengeluaran(detail.sumberTipe)} · Pemicu: ${detail.sumberPemicu} · Tanggal: ${formatTanggal(detail.tanggal)}`}
        title={`Jurnal ${detail.sumberNomor}`}
      />

      <Ringkasan
        items={[
          { label: "Jenis transaksi", nilai: labelSumberPengeluaran(detail.sumberTipe) },
          {
            label: "Nomor transaksi asal",
            nilai: sumberHref ? (
              <Link
                className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                href={sumberHref}
              >
                {detail.sumberNomor}
              </Link>
            ) : (
              detail.sumberNomor
            ),
          },
          { label: "Total debit", nilai: formatUangPengeluaran(detail.totalDebit) },
          { label: "Total kredit", nilai: formatUangPengeluaran(detail.totalKredit) },
        ]}
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="col-span-8">
          <TableCardRoot size="sm">
            <TableCardHeader
              description="Jurnal diposting otomatis oleh buku besar."
              title="Baris Jurnal"
            />
            <TableRoot aria-label="Baris jurnal">
              <TableHeader>
                <TableHead id="akun" label="Akun" />
                <TableHead id="peran" label="Peran Akun" />
                <TableHead id="debit" label="Debit" />
                <TableHead id="kredit" label="Kredit" />
              </TableHeader>
              <TableBody>
                {detail.baris.length === 0 ? (
                  <TableEmptyState
                    colSpan={4}
                    message="Jurnal ini belum memiliki baris rincian."
                  />
                ) : (
                  detail.baris.map((baris) => (
                    <TableRow id={baris.id} key={baris.id}>
                      <TableCell>
                        <span className="font-medium">
                          {baris.akunNomor} — {baris.akunNama}
                        </span>
                      </TableCell>
                      <TableCell>{baris.akunPeran}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {baris.debit > 0 ? formatUangPengeluaran(baris.debit) : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {baris.kredit > 0 ? formatUangPengeluaran(baris.kredit) : "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </TableRoot>
          </TableCardRoot>
        </div>

        <div className="col-span-4">
          <TableCardRoot size="sm">
            <TableCardHeader title="Keterangan Jurnal" />
            <dl className="grid gap-[var(--space-3)] p-[var(--space-6)] text-[length:var(--font-size-body)]">
              <div className="flex justify-between gap-[var(--space-3)]">
                <dt className="text-[color:var(--text-muted)]">ID Jurnal</dt>
                <dd className="m-0 text-end font-medium wrap-anywhere tabular-nums">
                  {detail.id}
                </dd>
              </div>
              <div className="flex justify-between gap-[var(--space-3)]">
                <dt className="text-[color:var(--text-muted)]">Pemicu</dt>
                <dd className="m-0 text-end font-medium">{detail.sumberPemicu}</dd>
              </div>
              {detail.jurnalAsalId ? (
                <div className="flex justify-between gap-[var(--space-3)]">
                  <dt className="text-[color:var(--text-muted)]">
                    Jurnal Asal (Pembalik)
                  </dt>
                  <dd className="m-0 text-end font-medium">
                    <Link
                      className="text-[color:var(--text-link)] no-underline hover:underline"
                      href={`/pengeluaran/jurnal/${detail.jurnalAsalId}`}
                    >
                      {detail.jurnalAsalId.slice(0, 8)}
                    </Link>
                  </dd>
                </div>
              ) : null}
            </dl>
          </TableCardRoot>
        </div>
      </div>
    </div>
  );
}
