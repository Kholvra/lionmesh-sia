import Link from "next/link";
import { notFound } from "next/navigation";

import {
  NoPermissionState,
  PageHeader,
  Ringkasan,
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
import { bolehLihatJurnal, daftarPeranJurnal } from "./akses";
import { formatUang, labelSumber } from "./format";
import { getJurnalDetail } from "./queries";

type JurnalDetailScreenProps = {
  profile: Profile;
  id: string;
};

function getSourceHref(sumberTipe: string, sumberNomor: string): string | null {
  const enc = encodeURIComponent(sumberNomor);
  if (sumberTipe === "PENGIRIMAN") return `/pendapatan/pengiriman/${enc}`;
  if (sumberTipe === "FAKTUR") return `/pendapatan/faktur/${enc}`;
  if (sumberTipe === "PENERIMAAN") return `/pendapatan/pembayaran/${enc}`;
  if (sumberTipe === "RETUR") return `/pendapatan/retur/${enc}`;
  return null;
}

export async function JurnalDetailScreen({
  profile,
  id,
}: JurnalDetailScreenProps) {
  if (!bolehLihatJurnal(profile.peran)) {
    const peran = daftarPeranJurnal();
    return (
      <NoPermissionState
        judul="Detail jurnal tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat rincian jurnal. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const detail = await getJurnalDetail(id);
  if (!detail) {
    notFound();
  }

  const sourceHref = getSourceHref(detail.sumberTipe, detail.sumberNomor);

  return (
    <div className="grid gap-[var(--space-6)]">
      <PageHeader
        back={{ href: "/pendapatan/jurnal", label: "Kembali ke daftar jurnal" }}
        breadcrumb={[
          "Siklus Pendapatan",
          "Jurnal Penjualan & HPP",
          detail.sumberNomor,
        ]}
        description={`Sumber: ${labelSumber(detail.sumberTipe)} · Pemicu: ${detail.sumberPemicu} · Tanggal: ${formatTanggal(detail.tanggal)}`}
        title={`Jurnal ${detail.sumberNomor}`}
      />

      <Ringkasan
        items={[
          { label: "Jenis transaksi", nilai: labelSumber(detail.sumberTipe) },
          {
            label: "Nomor transaksi asal",
            nilai: sourceHref ? (
              <Link
                className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                href={sourceHref}
              >
                {detail.sumberNomor}
              </Link>
            ) : (
              detail.sumberNomor
            ),
          },
          { label: "Total debit", nilai: formatUang(detail.totalDebit) },
          { label: "Total kredit", nilai: formatUang(detail.totalKredit) },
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
                  detail.baris.map((b) => (
                    <TableRow id={b.id} key={b.id}>
                      <TableCell>
                        <span className="font-medium">
                          {b.akunNomor} — {b.akunNama}
                        </span>
                      </TableCell>
                      <TableCell>{b.akunPeran}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {b.debit > 0 ? formatUang(b.debit) : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {b.kredit > 0 ? formatUang(b.kredit) : "—"}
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
                  <Link className="text-[color:var(--text-link)] no-underline hover:underline" href={`/pendapatan/jurnal/${detail.id}`}>
                    {detail.id}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-[var(--space-3)]">
                <dt className="text-[color:var(--text-muted)]">Pemicu</dt>
                <dd className="m-0 text-end font-medium">
                  {detail.sumberPemicu}
                </dd>
              </div>
              {detail.jurnalAsalId ? (
                <div className="flex justify-between gap-[var(--space-3)]">
                  <dt className="text-[color:var(--text-muted)]">
                    Jurnal Asal (Pembalik)
                  </dt>
                  <dd className="m-0 text-end font-medium">
                    <Link
                      className="text-[color:var(--text-link)] no-underline hover:underline"
                      href={`/pendapatan/jurnal/${detail.jurnalAsalId}`}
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
