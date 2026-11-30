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
  hariIniIso,
  rentangBulanBerjalan,
  validasiRentang,
} from "./calc";
import {
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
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
          <div aria-labelledby="periode-pembelian-label" className={KELAS.medan} role="group">
            <span className={KELAS.label} id="periode-pembelian-label">Periode</span>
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
          </div>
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
          <Button type="submit" variant="outline">Tampilkan</Button>
        </form>
      </div>

      {pesan ? <PesanError pesan={pesan} /> : null}

      {!data ? null : (
        <TableCardRoot className="mt-[var(--space-4)]" size="sm">
          <TableCardHeader badge={`${data.rows.length} baris`} title="Daftar pembelian" />
          <TableRoot aria-label="Daftar pembelian" size="sm">
            <TableHeader>
              <TableHead id="tanggal" label="Tanggal" />
              <TableHead id="nomor-po" label="Nomor PO" />
              <TableHead id="nomor-penerimaan" label="Nomor Penerimaan" />
              <TableHead id="pemasok" label="Pemasok" />
              <TableHead id="item" label="Item" />
              <TableHead id="qty" label="Qty" />
              <TableHead id="total" label="Total" />
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableEmptyState
                  colSpan={7}
                  message="Belum ada data pada filter yang dipilih."
                />
              ) : (
                data.rows.map((row) => (
                  <TableRow id={row.invoiceId} key={row.invoiceId}>
                    <TableCell className="whitespace-nowrap">{row.tanggal}</TableCell>
                    <TableCell>
                      <TautanDokumen
                        href={
                          row.poId
                            ? `/pengeluaran/purchase-order?po=${encodeURIComponent(row.poId)}`
                            : null
                        }
                      >
                        {row.nomorPo ?? "—"}
                      </TautanDokumen>
                    </TableCell>
                    <TableCell>
                      <TautanDokumen
                        href={`/pengeluaran/penerimaan?penerimaan=${encodeURIComponent(row.penerimaanId)}`}
                      >
                        {row.nomorPenerimaan ?? "—"}
                      </TautanDokumen>
                    </TableCell>
                    <TableCell>{row.pemasok}</TableCell>
                    <TableCell>{row.item}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {row.qty}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatRupiah(row.totalCents)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </TableRoot>
        </TableCardRoot>
      )}
    </LaporanShell>
  );
}
