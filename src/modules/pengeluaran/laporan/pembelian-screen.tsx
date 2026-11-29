import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import {
  hariIniIso,
  rentangBulanBerjalan,
  validasiRentang,
} from "./calc";
import {
  AksesDitolak,
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
  TidakAdaData,
} from "./components/laporan-shell";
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
    return <AksesDitolak />;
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
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="dari-pembelian">
              Periode
            </label>
            <div className="flex items-center gap-[var(--space-2)]">
              <input
                className={KELAS.input}
                defaultValue={dari}
                id="dari-pembelian"
                name="dari"
                type="date"
              />
              <span aria-hidden="true">–</span>
              <input
                className={KELAS.input}
                defaultValue={sampai}
                id="sampai-pembelian"
                name="sampai"
                type="date"
              />
            </div>
          </div>
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="pemasok-pembelian">
              Pemasok
            </label>
            <select
              className={KELAS.input}
              defaultValue={pemasokId}
              id="pemasok-pembelian"
              name="pemasok"
            >
              <option value="">Semua pemasok</option>
              {(data?.pemasok ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nama}
                </option>
              ))}
            </select>
          </div>
          <button className={KELAS.tombol} type="submit">
            Tampilkan
          </button>
        </form>
      </div>

      {pesan ? <PesanError pesan={pesan} /> : null}

      <div className={KELAS.panel} style={{ marginTop: "var(--space-4)" }}>
        {!data ? null : data.rows.length === 0 ? (
          <TidakAdaData />
        ) : (
          <div className="w-full overflow-x-auto">
            <table className={KELAS.tabel}>
              <thead>
                <tr>
                  <th className={KELAS.kolom} scope="col">Tanggal</th>
                  <th className={KELAS.kolom} scope="col">Nomor PO</th>
                  <th className={KELAS.kolom} scope="col">Nomor Penerimaan</th>
                  <th className={KELAS.kolom} scope="col">Pemasok</th>
                  <th className={KELAS.kolom} scope="col">Item</th>
                  <th className={KELAS.kolom} scope="col">Qty</th>
                  <th className={`${KELAS.kolom} ${KELAS.numerik}`} scope="col">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.invoiceId}>
                    <td className={KELAS.kolom}>{row.tanggal}</td>
                    <td className={KELAS.kolom}>
                      <TautanDokumen
                        href={
                          row.poId
                            ? `/pengeluaran/purchase-order?po=${encodeURIComponent(row.poId)}`
                            : null
                        }
                      >
                        {row.nomorPo ?? "—"}
                      </TautanDokumen>
                    </td>
                    <td className={KELAS.kolom}>
                      <TautanDokumen
                        href={`/pengeluaran/penerimaan?penerimaan=${encodeURIComponent(row.penerimaanId)}`}
                      >
                        {row.nomorPenerimaan ?? "—"}
                      </TautanDokumen>
                    </td>
                    <td className={KELAS.kolom}>{row.pemasok}</td>
                    <td className={KELAS.kolom}>{row.item}</td>
                    <td className={`${KELAS.kolom} ${KELAS.numerik}`}>{row.qty}</td>
                    <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                      {formatRupiah(row.totalCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </LaporanShell>
  );
}
