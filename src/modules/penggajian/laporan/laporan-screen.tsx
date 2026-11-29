import { Suspense } from "react";

import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { cekIzin } from "@/lib/auth";
import { formatRupiah } from "@/lib/format/money";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { cariLedger, jumlahkan, rekonsiliasi } from "@/modules/penggajian/laporan/hitung";
import { getLaporanPayroll } from "@/modules/penggajian/laporan/queries";
import { TabLaporan } from "@/modules/penggajian/laporan/tab-laporan";
import { sudahTervalidasi } from "@/modules/penggajian/periode/rules";
import { PilihPeriode } from "@/modules/penggajian/presensi/components/pilih-periode";
import { getPeriodeDipilih, listPeriode } from "@/modules/penggajian/presensi/queries";
import { KartuAngka } from "@/modules/penggajian/shared/kartu-angka";
import { Keadaan } from "@/modules/penggajian/shared/states";
import { TautanTombol } from "@/modules/penggajian/shared/tautan-tombol";
import { ui } from "@/modules/penggajian/ui/kelas";

const ITEM = "GJ-007 Melihat laporan payroll";

const PESAN = "Laporan membaca buku besar, jadi angkanya sama dengan jurnal per akun. Hanya dibaca, tidak diekspor.";

/** Payroll is in the books from approval onwards. */
const DI_BUKU_BESAR = ["DISETUJUI", "DIBAYAR", "GAGAL_TRANSFER", "DIPOSTING"];

const NAMA_TIPE = { PRODUKSI: "Produksi", NON_PRODUKSI: "Non-Produksi" } as const;
const rp = (nilai: bigint) => formatRupiah(nilai);
const rpDesimal = (nilai: string) => formatRupiah(jumlahkan([nilai]));

function kepala(judul: readonly string[], kanan = 1) {
  return (
    <thead>
      <tr>
        {judul.map((j, i) => (
          <th className={i >= judul.length - kanan ? ui.right : undefined} key={j} scope="col">{j}</th>
        ))}
      </tr>
    </thead>
  );
}

async function Konten({ periodeId }: { periodeId?: string }) {
  const sesi = await sesiPenggajian();
  const periode = await getPeriodeDipilih(periodeId);
  const header = (
    <PageHeader
      actions={
        cekIzin(sesi.peran, "jurnal_payroll") && periode ? (
          <TautanTombol href={`/penggajian/laporan/jurnal?periode=${periode.id}`}>Lihat jurnal payroll</TautanTombol>
        ) : undefined
      }
      breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]}
      description={PESAN}
      title={`Laporan payroll${periode ? ` · ${periode.nama}` : ""}`}
      variant="page"
    />
  );
  if (!periode) return <>{header}<Keadaan judul="Belum ada periode penggajian" pesan="Periode dibuat HR lebih dulu." /></>;
  const pilih = <PilihPeriode action="/penggajian/laporan" dipilih={periode.id} periode={await listPeriode()} />;
  if (!DI_BUKU_BESAR.includes(periode.status)) {
    return (
      <>
        {header}
        <div className={ui.stack}>
          {pilih}
          <Keadaan
            judul="Belum ada payroll yang disetujui"
            pesan={sudahTervalidasi(periode.status) ? "Laporan disusun dari payroll yang sudah disetujui Direksi dan masuk buku besar." : `Periode ${periode.nama} belum sampai tahap persetujuan payroll.`}
          />
        </div>
      </>
    );
  }

  const laporan = await getLaporanPayroll(periode.id);
  const l = (peran: string) => cariLedger(laporan.ledger, peran);
  const beban = l("tenaga_kerja_langsung").debitAkrual + l("beban_gaji_admin").debitAkrual;
  const potongan = l("utang_bpjs").kreditAkrual + l("utang_pph21").kreditAkrual;
  const dibayar = l("utang_gaji").debit;
  const sisaUtangGaji = l("utang_gaji").kreditAkrual - dibayar;
  const cocok = rekonsiliasi(laporan.ledger, laporan.departemen);
  const bolehKaryawan = cekIzin(sesi.peran, "baca_data_karyawan");
  const jumlahAkun = (nilai: bigint) => <td className={`${ui.right} ${ui.numeric}`}>{nilai === BigInt(0) ? "" : rp(nilai)}</td>;

  const departemen = (
    <table className={ui.table}>
      <caption className="sr-only">Payroll per departemen dan tipe</caption>
      {kepala(["Departemen", "Tipe", "Karyawan", "Bruto", "Potongan", "Neto"], 3)}
      <tbody>
        {laporan.departemen.map((d) => (
          <tr key={`${d.departemen}-${d.tipe}`}>
            <td>{d.departemen}</td>
            <td>{NAMA_TIPE[d.tipe]}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{d.jumlahKaryawan}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{rpDesimal(d.bruto)}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{rpDesimal(d.potongan)}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{rpDesimal(d.neto)}</td>
          </tr>
        ))}
        <tr className={ui.barisTotal}>
          <td>Total</td>
          <td />
          <td className={`${ui.right} ${ui.numeric}`}>{laporan.departemen.reduce((t, d) => t + d.jumlahKaryawan, 0)}</td>
          <td className={`${ui.right} ${ui.numeric}`}>{rp(jumlahkan(laporan.departemen.map((d) => d.bruto)))}</td>
          <td className={`${ui.right} ${ui.numeric}`}>{rp(jumlahkan(laporan.departemen.map((d) => d.potongan)))}</td>
          <td className={`${ui.right} ${ui.numeric}`}>{rp(jumlahkan(laporan.departemen.map((d) => d.neto)))}</td>
        </tr>
      </tbody>
    </table>
  );

  const perKaryawan = (
    <table className={ui.table}>
      <caption className="sr-only">Payroll per karyawan</caption>
      {kepala(["Karyawan", "Departemen", "Tipe", "Bruto", "Potongan", "Neto"], 3)}
      <tbody>
        {laporan.karyawan.map((k) => (
          <tr key={k.karyawanId}>
            <td>{k.nama} · {k.nik}</td>
            <td>{k.departemen}</td>
            <td>{NAMA_TIPE[k.tipe]}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{rpDesimal(k.bruto)}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{rpDesimal(k.potongan)}</td>
            <td className={`${ui.right} ${ui.numeric}`}>{rpDesimal(k.neto)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const tkl = (
    <table className={ui.table}>
      <caption className="sr-only">Tenaga kerja langsung</caption>
      {kepala(["Pos", "Jumlah"])}
      <tbody>
        <tr><td>Beban gaji karyawan Produksi, menurut rincian payroll</td><td className={`${ui.right} ${ui.numeric}`}>{rp(cocok.tklRincian)}</td></tr>
        <tr><td>Debit tenaga kerja langsung di buku besar ({l("tenaga_kerja_langsung").debitAkrual === BigInt(0) ? "belum ada" : "jurnal akrual"})</td><td className={`${ui.right} ${ui.numeric}`}>{rp(cocok.tklLedger)}</td></tr>
        <tr><td>Dibebankan ke perintah produksi dari kartu jam kerja</td><td className={ui.right}>Dari siklus Produksi</td></tr>
      </tbody>
    </table>
  );

  const tabs = [
    { key: "departemen", label: "Per departemen" },
    ...(bolehKaryawan ? [{ key: "karyawan", label: "Per karyawan" }] : []),
    { key: "tkl", label: "Tenaga kerja langsung" },
  ];

  return (
    <>
      {header}
      <div className={ui.stack}>
        {pilih}
        <KartuAngka
          isi={[
            ["Beban gaji (jurnal akrual)", rp(beban)],
            ["Potongan BPJS dan PPh 21", rp(potongan)],
            ["Gaji bersih dibayarkan", rp(dibayar)],
            ["Utang gaji belum dibayar", rp(sisaUtangGaji)],
          ]}
        />
        <Notice
          title={cocok.cocok ? "Rincian cocok dengan buku besar" : "Rincian tidak cocok dengan buku besar"}
          tone={cocok.cocok ? "success" : "danger"}
        >
          <p>
            Beban per departemen {rp(cocok.bebanRincian)}; buku besar {rp(cocok.bebanLedger)}.
            {cocok.cocok ? "" : " Periksa jurnal payroll dan jurnal pembalik periode ini."}
          </p>
        </Notice>
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Rincian payroll</h2>
          <TabLaporan panels={{ departemen, karyawan: perKaryawan, tkl }} tabs={tabs} />
        </section>
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Jurnal di buku besar per akun</h2>
          <table className={ui.table}>
            <caption className="sr-only">Total per akun dari jurnal payroll</caption>
            {kepala(["Akun", "Debit", "Kredit"], 2)}
            <tbody>
              {laporan.ledger.map((a) => (
                <tr key={a.akunPeran}>
                  <td>{a.akunNomor} · {a.akunNama} <span className={ui.cardHint}>({a.akunPeran})</span></td>
                  {jumlahAkun(a.debit)}
                  {jumlahAkun(a.kredit)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className={ui.cardHint}>Termasuk jurnal akrual, jurnal pembayaran, dan jurnal pembalik periode ini.</p>
        </section>
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>Kewajiban terbuka</h2>
          <table className={ui.table}>
            <caption className="sr-only">Saldo kewajiban payroll</caption>
            {kepala(["Akun", "Saldo"])}
            <tbody>
              {laporan.kewajiban.map((w) => (
                <tr key={w.akunPeran}><td>{w.akunNomor} · {w.akunNama}</td><td className={`${ui.right} ${ui.numeric}`}>{rp(w.saldo)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className={ui.cardHint}>Penyetoran BPJS dan PPh 21 ke negara tidak dijurnal di siklus ini (D-60); saldonya tampil sebagai kewajiban.</p>
        </section>
      </div>
    </>
  );
}

export function LaporanPayrollScreen({ periodeId }: { periodeId?: string }) {
  return (
    <Suspense fallback={<PageHeader breadcrumb={[{ label: "Siklus Penggajian", accent: true }, ITEM]} title="Laporan payroll" variant="page" />}>
      <Konten periodeId={periodeId} />
    </Suspense>
  );
}
