import { Suspense } from "react";
import { LoadingState } from "@/components/ui/states";

import { formatRupiah } from "@/lib/format/money";
import { createClient } from "@/lib/supabase/server";
import { formatTanggal } from "@/lib/format/date";
import { getTabelTarif } from "@/modules/penggajian/payroll/queries";
import type { BarisTer } from "@/modules/penggajian/payroll/tarif-ter";
import type { VersiTarif } from "@/modules/penggajian/payroll/tarif";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/modules/penggajian/shared/page-header";
import { ui } from "@/modules/penggajian/ui/kelas";

function Versi<T>({ judul, daftar, isi }: { judul: string; daftar: readonly VersiTarif<T>[]; isi: (v: T) => string }) {
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>{judul}</h2>
      <ol className={ui.timeline}>
        {[...daftar].reverse().map((v) => (
          <li key={v.versi}>
            <span><strong>{v.versi}</strong> · berlaku dari {formatTanggal(v.berlakuDari)}{v.contoh ? " · data contoh" : ""}</span>
            <span>{isi(v.nilai)}</span>
            <span className={ui.timelineMeta}>Sumber: {v.sumber}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const teks = (tabel: readonly BarisTer[]) => `${tabel.length} lapisan, ${tabel[0][1]}% s.d. ${formatRupiah(BigInt(tabel[0][0] ?? 0) * BigInt(100))} sampai ${tabel[tabel.length - 1][1]}%`;

async function Konten() {
  const supabase = await createClient();
  const tarif = await getTabelTarif(supabase);
  if (!tarif.ok) {
    return <Notice title="Tabel tarif gagal dimuat" tone="danger">{tarif.message}</Notice>;
  }
  const t = tarif.data;
  return (
    <div className={ui.stack}>
      <Notice title="Versi dipilih per tabel: berlaku dari ≤ tanggal akhir periode, yang terbaru." tone="info">
        <p>Draft yang sudah dihitung menyimpan versi yang dipakai, jadi versi baru tidak mengubahnya.</p>
      </Notice>
      <Versi daftar={t.ter} isi={(v) => `A: ${teks(v.A)} · B: ${teks(v.B)} · C: ${teks(v.C)}`} judul="TER PPh Pasal 21 (tarif_ter)" />
      <Versi daftar={t.bpjs} isi={(v) => `Pekerja: JHT ${v.jhtPekerjaPersen}% · JP ${v.jpPekerjaPersen}% sampai ${formatRupiah(BigInt(v.jpBatasUpah) * BigInt(100))} · Kesehatan ${v.kesehatanPekerjaPersen}% sampai ${formatRupiah(BigInt(v.kesehatanBatasUpah) * BigInt(100))}. Pemberi kerja: JHT ${v.jhtPemberiKerjaPersen}% · JP ${v.jpPemberiKerjaPersen}% · Kesehatan ${v.kesehatanPemberiKerjaPersen}% · JKK ${v.jkkPersen}% · JKM ${v.jkmPersen}%`} judul="BPJS (tarif_bpjs)" />
      <Versi daftar={t.lemburHariKerja} isi={(v) => `Upah sejam 1/${v.pembagiUpahSejam} upah sebulan · jam pertama ${v.pengaliJamPertama}× · jam berikutnya ${v.pengaliJamBerikutnya}×`} judul="Lembur hari kerja (tarif_lembur)" />
      <Versi daftar={t.perusahaan} isi={(v) => `Tunjangan tetap per jabatan ${Object.entries(v.tunjanganTetapPerJabatan).map(([kode, n]) => `${kode}: ${formatRupiah(BigInt(n) * BigInt(100))}`).join(" / ")} · tunjangan kehadiran ${formatRupiah(BigInt(v.tunjanganKehadiranPerHari) * BigInt(100))} per hari hadir`} judul="Parameter perusahaan" />
    </div>
  );
}

export function TarifScreen() {
  return (
    <>
      <PageHeader back={{ href: "/penggajian/payroll", label: "Draft payroll" }} breadcrumb={[{ label: "Siklus Penggajian", accent: true }, "Menghitung payroll"]} description="Tabel diisi dari regulasi yang dikutip. Layar ini hanya membaca." title="Tabel tarif berversi" variant="page" />
      <Suspense fallback={<LoadingState judul="Memuat tabel tarif" teks="Versi tarif dan sumber regulasinya sedang disiapkan." variant="compact" />}>
        <Konten />
      </Suspense>
    </>
  );
}
