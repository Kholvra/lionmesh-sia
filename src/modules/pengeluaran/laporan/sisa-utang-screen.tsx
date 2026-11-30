import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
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
import {
  STATUS_INVOICE_DIZINKAN,
  hariIniIso,
  validasiPerTanggal,
  validasiStatus,
} from "./calc";
import {
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
} from "./components/laporan-shell";
import { SelectFilter, TanggalFilter } from "./components/laporan-filter";
import { getLaporanUtang } from "./queries";

type Props = {
  profile: Profile;
  pemasok?: string;
  status?: string;
  perTanggal?: string;
};

export async function SisaUtangLaporanScreen({
  profile,
  pemasok: pemasokParam,
  status: statusParam,
  perTanggal: perTanggalParam,
}: Props) {
  if (!cekIzin(profile.peran, "lihat_invoice_pemasok")) {
    return (
      <NoPermissionState
        requiredRole="peran yang berwenang"
        teks="Peran Anda tidak berwenang melihat laporan sisa utang."
      />
    );
  }

  const hariIni = hariIniIso();
  const perTanggal = perTanggalParam?.trim() || hariIni;
  const pemasokId = pemasokParam?.trim() || "";
  const status = statusParam?.trim() || "";
  const pesanValidasi =
    validasiPerTanggal(perTanggal, hariIni) ?? validasiStatus(status);
  const hasil = pesanValidasi
    ? null
    : await getLaporanUtang(profile.peran, { perTanggal, pemasokId, status });
  const data = hasil?.ok ? hasil.data : null;
  const pesan =
    pesanValidasi ?? (hasil && !hasil.ok ? hasil.message : null);

  return (
    <LaporanShell
      breadcrumb="Siklus Pengeluaran / Laporan / Sisa Utang per Invoice"
      judul="Sisa Utang per Invoice"
      deskripsi="Sisa utang tiap invoice sesuai invoice_pemasok_sisa, dengan umur berdasarkan Per tanggal dan rekonsiliasi terhadap jurnal C-009."
    >
      <div className={KELAS.panel}>
        <form
          action="/pengeluaran/laporan/sisa-utang"
          className={KELAS.formulir}
          method="GET"
        >
          <SelectFilter
            id="pemasok-utang"
            key={`pemasok-${pemasokId}`}
            label="Pemasok"
            name="pemasok"
            options={(data?.pemasok ?? []).map((item) => ({
              id: item.id,
              label: item.nama,
            }))}
            placeholder="Semua pemasok"
            selectedKey={pemasokId}
          />
          <SelectFilter
            id="status-utang"
            key={`status-${status}`}
            label="Status"
            name="status"
            options={STATUS_INVOICE_DIZINKAN.map((item) => ({
              id: item,
              label: item,
            }))}
            placeholder="Semua status yang diizinkan"
            selectedKey={status}
          />
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="per-tanggal-utang">
              Per tanggal
            </label>
            <TanggalFilter
              defaultValue={perTanggal}
              id="per-tanggal-utang"
              key={`per-tanggal-${perTanggal}`}
              label="Per tanggal"
              max={hariIni}
              name="perTanggal"
            />
          </div>
          <Button type="submit" variant="outline">Tampilkan</Button>
        </form>
      </div>

      {pesan ? <PesanError pesan={pesan} /> : null}

      {!data ? null : (
        <TableCardRoot className="mt-[var(--space-4)]" size="sm">
          <TableCardHeader badge={`${data.rows.length} invoice`} title="Sisa utang per invoice" />
          <TableRoot aria-label="Sisa utang per invoice" size="sm">
            <TableHeader>
              <TableHead id="invoice" label="Invoice" />
              <TableHead id="jatuh-tempo" label="Jatuh Tempo" />
              <TableHead id="total" label="Total" />
              <TableHead id="terbayar" label="Terbayar" />
              <TableHead id="sisa" label="Sisa" />
              <TableHead id="umur-utang" label="Umur Utang" />
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableEmptyState
                  colSpan={6}
                  message="Belum ada data pada filter yang dipilih."
                />
              ) : (
                data.rows.map((row) => (
                  <TableRow id={row.invoiceId} key={row.invoiceId}>
                    <TableCell>
                      <TautanDokumen
                        href={`/pengeluaran/invoice-pemasok?invoice=${encodeURIComponent(row.invoiceId)}`}
                      >
                        {row.nomorInvoice}
                      </TautanDokumen>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{row.jatuhTempo}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatRupiah(row.totalCents)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatRupiah(row.terbayarCents)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatRupiah(row.sisaCents)}
                    </TableCell>
                    <TableCell>
                      {row.umurHari} hari · {row.bucketLabel}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </TableRoot>
        </TableCardRoot>
      )}

      {data ? (
        <div className="mt-[var(--space-4)]">
          <TableCardRoot size="sm">
            <TableCardHeader title="Rekonsiliasi C-009" />
            <TableRoot aria-label="Rekonsiliasi C-009" size="sm">
              <tfoot>
                <tr>
                  <th
                    className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)]"
                    scope="row"
                  >
                    Total Sisa
                  </th>
                  <td className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)] tabular-nums">
                    {formatRupiah(data.rekonsiliasi.totalSisaCents)}
                  </td>
                </tr>
                <tr>
                  <th
                    className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)]"
                    scope="row"
                  >
                    Saldo C-009
                  </th>
                  <td className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)] tabular-nums">
                    {formatRupiah(data.rekonsiliasi.saldoC009Cents)}
                  </td>
                </tr>
                <tr>
                  <th
                    className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)]"
                    scope="row"
                  >
                    Selisih
                  </th>
                  <td className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)] tabular-nums">
                    {formatRupiah(data.rekonsiliasi.selisihCents)}
                  </td>
                </tr>
              </tfoot>
            </TableRoot>
          </TableCardRoot>
        </div>
      ) : null}
    </LaporanShell>
  );
}
