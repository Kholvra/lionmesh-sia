import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { hariIniIso, rentangBulanBerjalan, validasiRentang } from "./calc";
import {
  AksesDitolak,
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
  TidakAdaData,
} from "./components/laporan-shell";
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
    return <AksesDitolak />;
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
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="dari-pembayaran">
              Periode
            </label>
            <div className="flex items-center gap-[var(--space-2)]">
              <input
                className={KELAS.input}
                defaultValue={dari}
                id="dari-pembayaran"
                name="dari"
                type="date"
              />
              <span aria-hidden="true">–</span>
              <input
                className={KELAS.input}
                defaultValue={sampai}
                id="sampai-pembayaran"
                name="sampai"
                type="date"
              />
            </div>
          </div>
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="pemasok-pembayaran">
              Pemasok
            </label>
            <select
              className={KELAS.input}
              defaultValue={pemasokId}
              id="pemasok-pembayaran"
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
                  <th className={KELAS.kolom} scope="col">Tanggal Bayar</th>
                  <th className={KELAS.kolom} scope="col">Nomor</th>
                  <th className={KELAS.kolom} scope="col">Invoice Ref</th>
                  <th className={`${KELAS.kolom} ${KELAS.numerik}`} scope="col">
                    Nominal
                  </th>
                  <th className={KELAS.kolom} scope="col">Rekening</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.pembayaranId}>
                    <td className={KELAS.kolom}>{row.tanggal}</td>
                    <td className={KELAS.kolom}>
                      <TautanDokumen
                        href={`/pengeluaran/pembayaran?bayar=${encodeURIComponent(row.pembayaranId)}`}
                      >
                        {row.nomor}
                      </TautanDokumen>
                    </td>
                    <td className={KELAS.kolom}>{row.invoiceRef}</td>
                    <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                      {formatRupiah(row.nominalCents)}
                    </td>
                    <td className={KELAS.kolom}>{row.rekening}</td>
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
