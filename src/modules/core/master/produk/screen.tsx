import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";

import { KategoriProdukForm } from "../components/kategori-produk-form";
import { MasterDetailPanel, MiniTable } from "../components/master-detail-panel";
import { MasterStatusButton } from "../components/master-status-button";
import { StatusMasterBadge } from "../components/master-status-badge";
import { ProdukForm } from "../components/produk-form";
import { PATH_MASTER_PRODUK } from "../constants";
import { labelTipe } from "../format";
import { getProdukPageData } from "../queries";

type ProdukScreenProps = {
  profile: Profile;
  produkId?: string;
  mode?: string;
};

export async function ProdukScreen({ mode, produkId, profile }: ProdukScreenProps) {
  const canManageKategori = cekIzin(profile.peran, "kelola_kategori_produk");
  const data = await getProdukPageData(produkId);
  const terpilih = data.terpilih;

  const kategori = (
    <section className="mt-[var(--space-6)]" aria-label="Kategori produk">
      <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
        <PageHeader
          description="Pengelompokan produk. Kategori nonaktif tidak bisa dipasang ke produk baru."
          title="Kategori produk"
          variant="section"
        />

        {canManageKategori ? <KategoriProdukForm /> : null}
        {data.satuanError ? (
          <Notice tone="danger">Daftar satuan gagal dimuat: {data.satuanError}</Notice>
        ) : null}

        <MiniTable
          caption="Daftar kategori produk"
          columns={[
            { header: "Kode" },
            { header: "Nama" },
            { header: "Status" },
            ...(canManageKategori ? [{ header: "Tindakan" }] : []),
          ]}
          empty="Belum ada kategori produk."
          error={
            data.kategoriError
              ? `Daftar kategori gagal dimuat: ${data.kategoriError}`
              : undefined
          }
          rows={data.kategori.map((item) => ({
            id: item.id,
            cells: [
              item.kode,
              item.nama,
              <span className="flex items-center gap-[var(--space-2)]" key="status">
                <StatusMasterBadge aktif={item.aktif} />
              </span>,
              ...(canManageKategori
                ? [
                    <MasterStatusButton
                      aktif={item.aktif}
                      entitas="kategori_produk"
                      id={item.id}
                      key="tindakan"
                      label="Kategori produk"
                      nama={item.kode}
                    />,
                  ]
                : []),
            ],
          }))}
        />
      </div>
    </section>
  );

  return (
    <MasterDetailPanel
      aksiKelola="kelola_data_produk"
      daftar={data.daftar.map((produk) => ({
        id: produk.id,
        kode: produk.kode,
        nama: produk.nama,
        aktif: produk.aktif,
        tipe: labelTipe(produk.tipe),
        satuan: produk.satuan_dasar_kode,
        kategori: produk.kategori_kode ?? "—",
      }))}
      daftarError={data.daftarError}
      deskripsi="Satu daftar produk untuk semua siklus. Produk yang tidak dipakai lagi dinonaktifkan, bukan dihapus; dokumen lama tetap terbaca."
      deskripsiFormTambah="Kode, nama, tipe, dan satuan dasar wajib diisi."
      entitas="produk"
      entitasStatus="produk"
      formTambah={
        <ProdukForm kategori={data.kategori} satuanAktif={data.satuanAktif} />
      }
      formUbah={
        terpilih ? (
          <ProdukForm
            kategori={data.kategori}
            key={terpilih.id}
            produk={terpilih}
            satuanAktif={data.satuanAktif}
            satuanTerkunci={data.satuanTerkunci}
          />
        ) : null
      }
      id={produkId}
      judul="Produk"
      kolom={[
        { id: "tipe", header: "Tipe" },
        { id: "satuan", header: "Satuan" },
      ]}
      label="Produk"
      mode={mode}
      panelSempit
      path={PATH_MASTER_PRODUK}
      peran={profile.peran}
      pesanKosong="Belum ada produk. Tambahkan produk pertama."
      pesanTidakDitemukan="Produk yang dipilih tidak tersedia atau sudah tidak dapat diakses oleh peran Anda."
      riwayat={data.riwayat}
      riwayatError={data.riwayatError}
      sectionsTambahan={kategori}
      terpilih={
        terpilih
          ? {
              ...terpilih,
              subtitle: `${terpilih.kode} · ${labelTipe(terpilih.tipe)}`,
              detailTambahan: (
                <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Satuan dasar</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.satuan_dasar_kode} — {terpilih.satuan_dasar_nama}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Kategori</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.kategori_kode
                        ? `${terpilih.kategori_kode} — ${terpilih.kategori_nama}`
                        : "Tanpa kategori"}
                    </dd>
                  </div>
                </dl>
              ),
            }
          : null
      }
    />
  );
}
