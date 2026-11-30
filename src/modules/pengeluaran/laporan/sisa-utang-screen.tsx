import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { Table, TableCard } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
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
  TidakAdaData,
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
          <Button type="submit">Tampilkan</Button>
        </form>
      </div>

      {pesan ? <PesanError pesan={pesan} /> : null}

      {!data ? null : data.rows.length === 0 ? (
        <TidakAdaData />
      ) : (
        <TableCard.Root size="sm" style={{ marginTop: "var(--space-4)" }}>
          <Table aria-label="Sisa utang per invoice" size="sm">
            <Table.Header>
              <Table.Head id="invoice" label="Invoice" />
              <Table.Head id="jatuh-tempo" label="Jatuh Tempo" />
              <Table.Head align="right" id="total" label="Total" />
              <Table.Head align="right" id="terbayar" label="Terbayar" />
              <Table.Head align="right" id="sisa" label="Sisa" />
              <Table.Head id="umur-utang" label="Umur Utang" />
            </Table.Header>
            <Table.Body>
              {data.rows.map((row) => (
                <Table.Row id={row.invoiceId} key={row.invoiceId}>
                  <Table.Cell>
                    <TautanDokumen
                      href={`/pengeluaran/invoice-pemasok?invoice=${encodeURIComponent(row.invoiceId)}`}
                    >
                      {row.nomorInvoice}
                    </TautanDokumen>
                  </Table.Cell>
                  <Table.Cell>{row.jatuhTempo}</Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(row.totalCents)}
                  </Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(row.terbayarCents)}
                  </Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(row.sisaCents)}
                  </Table.Cell>
                  <Table.Cell>
                    {row.umurHari} hari · {row.bucketLabel}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </TableCard.Root>
      )}

      {data ? (
        <div style={{ marginTop: "var(--space-4)" }}>
          <h2 className="m-0 font-semibold">Rekonsiliasi C-009</h2>
          <TableCard.Root size="sm" className="mt-[var(--space-3)]">
            <Table aria-label="Rekonsiliasi C-009" size="sm">
              <tfoot>
                <tr>
                  <th
                    className="px-[var(--space-5)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)]"
                    scope="row"
                  >
                    Total Sisa
                  </th>
                  <td className="px-[var(--space-5)] py-[var(--space-2)] text-right text-[length:var(--font-size-body-sm)] tabular-nums">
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
                  <td className="px-[var(--space-5)] py-[var(--space-2)] text-right text-[length:var(--font-size-body-sm)] tabular-nums">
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
                  <td className="px-[var(--space-5)] py-[var(--space-2)] text-right text-[length:var(--font-size-body-sm)] tabular-nums">
                    {formatRupiah(data.rekonsiliasi.selisihCents)}
                  </td>
                </tr>
              </tfoot>
            </Table>
          </TableCard.Root>
        </div>
      ) : null}
    </LaporanShell>
  );
}
