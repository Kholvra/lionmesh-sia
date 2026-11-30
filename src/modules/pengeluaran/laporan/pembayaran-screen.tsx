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
import { hariIniIso, rentangBulanBerjalan, validasiRentang } from "./calc";
import {
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
} from "./components/laporan-shell";
import { SelectFilter, TanggalFilter } from "./components/laporan-filter";
import { getLaporanPembayaran } from "./queries";

type Props = {
  profile: Profile;
  dari?: string;
  sampai?: string;
  pemasok?: string;
};

export async function PembayaranLaporanScreen({
  profile,
  dari: dariParam,
  sampai: sampaiParam,
  pemasok: pemasokParam,
}: Props) {
  if (!cekIzin(profile.peran, "lihat_laporan_kas")) {
    return (
      <NoPermissionState
        requiredRole="peran yang berwenang"
        teks="Peran Anda tidak berwenang melihat laporan pembayaran pemasok."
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
    : await getLaporanPembayaran(profile.peran, { dari, sampai, pemasokId });
  const data = hasil?.ok ? hasil.data : null;
  const pesan =
    pesanValidasi ?? (hasil && !hasil.ok ? hasil.message : null);

  return (
    <LaporanShell
      breadcrumb="Siklus Pengeluaran / Laporan / Pembayaran Pemasok"
      judul="Pembayaran pemasok"
      deskripsi="Satu baris per pembayaran pemasok, dengan rekening tujuan dan nomor invoice yang dialokasikan."
    >
      <div className={KELAS.panel}>
        <form
          action="/pengeluaran/laporan/pembayaran"
          className={KELAS.formulir}
          method="GET"
        >
          <div aria-labelledby="periode-pembayaran-label" className={KELAS.medan} role="group">
            <span className={KELAS.label} id="periode-pembayaran-label">Periode</span>
            <div className="flex items-center gap-[var(--space-2)]">
              <TanggalFilter
                defaultValue={dari}
                id="dari-pembayaran"
                key={`dari-${dari}`}
                label="Dari"
                name="dari"
              />
              <span aria-hidden="true">–</span>
              <TanggalFilter
                defaultValue={sampai}
                id="sampai-pembayaran"
                key={`sampai-${sampai}`}
                label="Sampai"
                name="sampai"
              />
            </div>
          </div>
          <SelectFilter
            id="pemasok-pembayaran"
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
          <TableCardHeader badge={`${data.rows.length} baris`} title="Daftar pembayaran pemasok" />
          <TableRoot aria-label="Daftar pembayaran pemasok" size="sm">
            <TableHeader>
              <TableHead id="tanggal-bayar" label="Tanggal Bayar" />
              <TableHead id="nomor" label="Nomor" />
              <TableHead id="invoice-ref" label="Invoice Ref" />
              <TableHead id="nominal" label="Nominal" />
              <TableHead id="rekening" label="Rekening" />
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableEmptyState
                  colSpan={5}
                  message="Belum ada data pada filter yang dipilih."
                />
              ) : (
                data.rows.map((row) => (
                  <TableRow id={row.pembayaranId} key={row.pembayaranId}>
                    <TableCell className="whitespace-nowrap">{row.tanggal}</TableCell>
                    <TableCell>
                      <TautanDokumen
                        href={`/pengeluaran/pembayaran?bayar=${encodeURIComponent(row.pembayaranId)}`}
                      >
                        {row.nomor}
                      </TautanDokumen>
                    </TableCell>
                    <TableCell>{row.invoiceRef}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatRupiah(row.nominalCents)}
                    </TableCell>
                    <TableCell>{row.rekening}</TableCell>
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
