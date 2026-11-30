import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { Table, TableCard } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import {
  hariIniIso,
  rentangBulanBerjalan,
  validasiRentang,
} from "./calc";
import {
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
  TidakAdaData,
} from "./components/laporan-shell";
import { SelectFilter, TanggalFilter } from "./components/laporan-filter";
import { getLaporanPembelian } from "./queries";

type Props = {
  profile: Profile;
  dari?: string;
  sampai?: string;
  pemasok?: string;
};

export async function PembelianLaporanScreen({
  profile,
  dari: dariParam,
  sampai: sampaiParam,
  pemasok: pemasokParam,
}: Props) {
  if (!cekIzin(profile.peran, "lihat_laporan_pembelian")) {
    return (
      <NoPermissionState
        requiredRole="peran yang berwenang"
        teks="Peran Anda tidak berwenang melihat laporan pembelian."
      />
    );
  }

  const bawaan = rentangBulanBerjalan(hariIniIso());
  const dari = dariParam?.trim() || bawaan.dari;
  const sampai = sampaiParam?.trim() || bawaan.sampai;
  const pemasokId = pemasokParam?.trim() || "";
  const pesanValidasi = validasiRentang(dari, sampai);
  const hasil = pesanValidasi
    ? null
    : await getLaporanPembelian(profile.peran, {
        dari,
        sampai,
        pemasokId,
      });
  const data = hasil?.ok ? hasil.data : null;
  const pesan =
    pesanValidasi ?? (hasil && !hasil.ok ? hasil.message : null);

  return (
    <LaporanShell
      breadcrumb="Siklus Pengeluaran / Laporan / Daftar Pembelian"
      judul="Daftar Pembelian"
      deskripsi="Invoice pemasok pada rentang tanggal tertentu, lengkap dengan nomor PO dan penerimaan referensinya."
    >
      <div className={KELAS.panel}>
        <form
          action="/pengeluaran/laporan/pembelian"
          className={KELAS.formulir}
          method="GET"
        >
          <fieldset className={`${KELAS.medan} m-0 border-0 p-0`}>
            <legend className={KELAS.label}>Periode</legend>
            <div className="flex items-center gap-[var(--space-2)]">
              <TanggalFilter
                defaultValue={dari}
                id="dari-pembelian"
                key={`dari-${dari}`}
                label="Dari"
                name="dari"
              />
              <span aria-hidden="true">–</span>
              <TanggalFilter
                defaultValue={sampai}
                id="sampai-pembelian"
                key={`sampai-${sampai}`}
                label="Sampai"
                name="sampai"
              />
            </div>
          </fieldset>
          <SelectFilter
            id="pemasok-pembelian"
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
          <Button type="submit">Tampilkan</Button>
        </form>
      </div>

      {pesan ? <PesanError pesan={pesan} /> : null}

      {!data ? null : data.rows.length === 0 ? (
        <TidakAdaData />
      ) : (
        <TableCard.Root size="sm" style={{ marginTop: "var(--space-4)" }}>
          <Table aria-label="Daftar pembelian" size="sm">
            <Table.Header>
              <Table.Head id="tanggal" label="Tanggal" />
              <Table.Head id="nomor-po" label="Nomor PO" />
              <Table.Head id="nomor-penerimaan" label="Nomor Penerimaan" />
              <Table.Head id="pemasok" label="Pemasok" />
              <Table.Head id="item" label="Item" />
              <Table.Head align="right" id="qty" label="Qty" />
              <Table.Head align="right" id="total" label="Total" />
            </Table.Header>
            <Table.Body>
              {data.rows.map((row) => (
                <Table.Row id={row.invoiceId} key={row.invoiceId}>
                  <Table.Cell>{row.tanggal}</Table.Cell>
                  <Table.Cell>
                    <TautanDokumen
                      href={
                        row.poId
                          ? `/pengeluaran/purchase-order?po=${encodeURIComponent(row.poId)}`
                          : null
                      }
                    >
                      {row.nomorPo ?? "—"}
                    </TautanDokumen>
                  </Table.Cell>
                  <Table.Cell>
                    <TautanDokumen
                      href={`/pengeluaran/penerimaan?penerimaan=${encodeURIComponent(row.penerimaanId)}`}
                    >
                      {row.nomorPenerimaan ?? "—"}
                    </TautanDokumen>
                  </Table.Cell>
                  <Table.Cell>{row.pemasok}</Table.Cell>
                  <Table.Cell>{row.item}</Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {row.qty}
                  </Table.Cell>
                  <Table.Cell align="right" className="tabular-nums">
                    {formatRupiah(row.totalCents)}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </TableCard.Root>
      )}
    </LaporanShell>
  );
}
