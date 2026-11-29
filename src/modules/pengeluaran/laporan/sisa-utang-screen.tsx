import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import {
  STATUS_INVOICE_DIZINKAN,
  hariIniIso,
  validasiPerTanggal,
  validasiStatus,
} from "./calc";
import {
  AksesDitolak,
  KELAS,
  LaporanShell,
  PesanError,
  TautanDokumen,
  TidakAdaData,
} from "./components/laporan-shell";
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
    return <AksesDitolak />;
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
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="pemasok-utang">
              Pemasok
            </label>
            <select
              className={KELAS.input}
              defaultValue={pemasokId}
              id="pemasok-utang"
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
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="status-utang">
              Status
            </label>
            <select
              className={KELAS.input}
              defaultValue={status}
              id="status-utang"
              name="status"
            >
              <option value="">Semua status yang diizinkan</option>
              {STATUS_INVOICE_DIZINKAN.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className={KELAS.medan}>
            <label className={KELAS.label} htmlFor="per-tanggal-utang">
              Per tanggal
            </label>
            <input
              className={KELAS.input}
              defaultValue={perTanggal}
              id="per-tanggal-utang"
              max={hariIni}
              name="perTanggal"
              type="date"
            />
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
                  <th className={KELAS.kolom} scope="col">Invoice</th>
                  <th className={KELAS.kolom} scope="col">Jatuh Tempo</th>
                  <th className={`${KELAS.kolom} ${KELAS.numerik}`} scope="col">
                    Total
                  </th>
                  <th className={`${KELAS.kolom} ${KELAS.numerik}`} scope="col">
                    Terbayar
                  </th>
                  <th className={`${KELAS.kolom} ${KELAS.numerik}`} scope="col">
                    Sisa
                  </th>
                  <th className={KELAS.kolom} scope="col">Umur Utang</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.invoiceId}>
                    <td className={KELAS.kolom}>
                      <TautanDokumen
                        href={`/pengeluaran/invoice-pemasok?invoice=${encodeURIComponent(row.invoiceId)}`}
                      >
                        {row.nomorInvoice}
                      </TautanDokumen>
                    </td>
                    <td className={KELAS.kolom}>{row.jatuhTempo}</td>
                    <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                      {formatRupiah(row.totalCents)}
                    </td>
                    <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                      {formatRupiah(row.terbayarCents)}
                    </td>
                    <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                      {formatRupiah(row.sisaCents)}
                    </td>
                    <td className={KELAS.kolom}>
                      {row.umurHari} hari · {row.bucketLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data ? (
        <div className={KELAS.panel} style={{ marginTop: "var(--space-4)" }}>
          <h2 className="m-0 font-semibold">Rekonsiliasi C-009</h2>
          <table className={KELAS.tabel} style={{ marginTop: "var(--space-3)" }}>
            <tfoot>
              <tr>
                <th className={KELAS.kolom} scope="row">Total Sisa</th>
                <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                  {formatRupiah(data.rekonsiliasi.totalSisaCents)}
                </td>
              </tr>
              <tr>
                <th className={KELAS.kolom} scope="row">Saldo C-009</th>
                <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                  {formatRupiah(data.rekonsiliasi.saldoC009Cents)}
                </td>
              </tr>
              <tr>
                <th className={KELAS.kolom} scope="row">Selisih</th>
                <td className={`${KELAS.kolom} ${KELAS.numerik}`}>
                  {formatRupiah(data.rekonsiliasi.selisihCents)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : null}
    </LaporanShell>
  );
}
