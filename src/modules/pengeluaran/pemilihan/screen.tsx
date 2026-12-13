import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { PATH_PEMASOK } from "../pemasok/constants";
import { STATUS_PERMINTAAN } from "../permintaan/format";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
} from "./format";
import { PenetapanForm } from "./components/penetapan-form";
import { PenawaranForm } from "./components/penawaran-form";
import { PerbandinganTable } from "./components/perbandingan-table";
import { PemilihanTable } from "./components/pemilihan-table";
import { RiwayatHargaTable } from "./components/riwayat-harga";
import { PATH_PEMILIHAN } from "./constants";
import { hitungPerbandingan } from "./perbandingan";
import { getPemilihanPageData } from "./queries";

type Props = {
  profile: Profile;
  permintaanId?: string;
};

type StatusOption = { value: string; label: string; tone: BadgeTone };

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly StatusOption[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge className="font-semibold" color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

function hariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
}

export async function PemilihanScreen({ permintaanId, profile }: Props) {
  const canPilih = cekIzin(profile.peran, "pilih_pemasok_po");
  const canBuatPemasok = cekIzin(profile.peran, "buat_ubah_pemasok");
  const data = await getPemilihanPageData(profile.peran, permintaanId);
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const satuanById = new Map(data.satuan.map((item) => [item.id, item]));
  const pemasokById = new Map(data.pemasok.map((item) => [item.id, item]));
  // Inactive suppliers stay visible for price history but cannot be chosen.
  const pemasokAktif = data.pemasok.filter((item) => item.aktif);

  const perbandingan = terpilih
    ? hitungPerbandingan(terpilih.items, terpilih.penawaran)
    : null;

  const namaBarangMap: Readonly<Record<string, string>> = Object.fromEntries(
    (terpilih?.items ?? []).map((item) => [
      item.id,
      produkById.get(item.produk_id)?.nama ?? item.produk_id,
    ]),
  );
  const namaSatuanMap: Readonly<Record<string, string>> = Object.fromEntries(
    data.satuan.map((item) => [item.id, item.kode]),
  );
  const namaProdukMap: Readonly<Record<string, string>> = Object.fromEntries(
    data.produk.map((item) => [item.id, item.nama]),
  );

  const namaSatuan = (satuanId: string): string =>
    satuanById.get(satuanId)?.kode ?? "";

  const namaProduk = (produkId: string): string =>
    produkById.get(produkId)?.nama ?? produkId;

  const bolehPilih = canPilih && terpilih?.header.status === "DISETUJUI";

  return (
    <section aria-label="Pemilihan pemasok" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        actions={
          canBuatPemasok ? (
            <Link
              className={buttonVariants({ variant: "outline", size: "lg" })}
              href={PATH_PEMASOK}
            >
              Tambah pemasok baru
            </Link>
          ) : null
        }
        description="Bandingkan harga net antar pemasok untuk permintaan yang sudah disetujui, lalu tetapkan satu pemasok sebagai dasar purchase order."
        title="Pemilihan pemasok"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <section className="min-w-0 col-span-6" aria-labelledby="daftar-pemilihan">
          <PemilihanTable
            errorMessage={data.error ?? undefined}
            headerBadge={`${data.daftar.length} permintaan`}
            headerDescription="Klik baris untuk membandingkan harga"
            headerTitle="Permintaan siap dipilih"
            rows={data.daftar}
            selectedId={permintaanId}
          />
        </section>

        <section className="min-w-0 col-span-6" aria-label="Detail pemilihan pemasok">
          {terpilih && perbandingan ? (
            <div className="min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
              <PanelHeader
                action={
                  <StatusLabel
                    status={terpilih.header.status}
                    statuses={STATUS_PERMINTAAN}
                  />
                }
                id="detail-pemilihan"
                meta={`Diajukan oleh ${terpilih.header.pemohonNama} · ${formatTanggal(terpilih.header.createdAt)}`}
                title={terpilih.header.nomor}
              />

                <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Tanggal butuh</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {formatTanggalSingkat(terpilih.header.tanggalButuh)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Estimasi nilai</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.header.nominal === null
                        ? "Belum diisi"
                        : formatRupiah(rupiahKeCents(terpilih.header.nominal))}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Pemasok terpilih</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.pemasokTerpilihId === null
                        ? "Belum ditetapkan"
                        : (pemasokById.get(terpilih.pemasokTerpilihId)?.nama ??
                          terpilih.pemasokTerpilihId)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Alasan pemilihan</dt>
                    <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                      {terpilih.alasanPemilihan ?? "—"}
                    </dd>
                  </div>
                </dl>

                <ul className="grid gap-[var(--space-2)] mt-[var(--space-4)] mr-0 mb-0 ml-0 p-0 list-none" aria-label="Barang yang diminta">
                  {terpilih.items.map((item) => (
                    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-[var(--space-3)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]" key={item.id}>
                      <span className="wrap-anywhere font-semibold">
                        {namaProduk(item.produk_id)}
                      </span>
                      <span className="tabular-nums text-[color:var(--text-secondary)]">
                        {formatQty(item.qty)} {namaSatuan(item.satuan_id)}
                      </span>
                    </li>
                  ))}
                </ul>

                <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                {bolehPilih && data.pemasokError ? (
                  <section className="min-w-0" aria-labelledby="pemasok-error">
                    <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />
                    <EmptyState
                      message={data.pemasokError}
                      title="Gagal memuat pemasok"
                      variant="compact"
                    />
                  </section>
                ) : bolehPilih && pemasokAktif.length === 0 ? (
                  <section className="min-w-0" aria-labelledby="pemasok-kosong">
                    <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />
                    <EmptyState
                      actionHref={canBuatPemasok ? PATH_PEMASOK : undefined}
                      actionLabel={canBuatPemasok ? "Tambah pemasok baru" : undefined}
                      message="Tambahkan pemasok di halaman Pemasok, lalu kembali ke halaman ini untuk mencatat harga pembanding. Daftar pemasok aktif dimuat ulang saat halaman ini dibuka."
                      title="Belum ada pemasok untuk dibandingkan"
                      variant="compact"
                    />
                  </section>
                ) : null}

                {bolehPilih && pemasokAktif.length > 0 ? (
                  <section className="min-w-0 grid gap-[var(--space-4)]" aria-labelledby="input-harga">
                    <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />
                    <PanelHeader id="input-harga" title="Tambah harga pembanding" />
                    <PenawaranForm
                      hariIni={hariIniJakarta()}
                      items={terpilih.items.map((item) => ({
                        id: item.id,
                        label: `${namaProduk(item.produk_id)} · ${formatQty(item.qty)} ${namaSatuan(item.satuan_id)}`,
                        satuan: namaSatuan(item.satuan_id),
                      }))}
                      pemasok={pemasokAktif.map((item) => ({
                        id: item.id,
                        nama: item.nama,
                      }))}
                      permintaanId={terpilih.header.dokumenId}
                    />
                  </section>
                ) : null}

                <section className="min-w-0" aria-labelledby="perbandingan-harga">
                  <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />
                  <PanelHeader id="perbandingan-harga" title="Perbandingan harga" />
                  <PerbandinganTable
                    namaBarang={namaBarangMap}
                    namaSatuan={namaSatuanMap}
                    pemasok={pemasokAktif}
                    perbandingan={perbandingan}
                  />
                </section>

                {bolehPilih && pemasokAktif.length > 0 ? (
                  <section className="min-w-0 grid gap-[var(--space-4)]" aria-labelledby="tetapkan-pemasok">
                    <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />
                    <PanelHeader id="tetapkan-pemasok" title="Tetapkan pemasok" />
                    <PenetapanForm
                      pemasok={perbandingan.total
                        .filter((total) =>
                          pemasokAktif.some((item) => item.id === total.pemasokId),
                        )
                        .map((total) => ({
                          id: total.pemasokId,
                          nama: pemasokById.get(total.pemasokId)?.nama ?? total.pemasokId,
                          lengkap: total.lengkap,
                          total: total.total,
                          termurah: total.termurah,
                        }))}
                      perbandingan={perbandingan}
                      permintaanId={terpilih.header.dokumenId}
                      versi={terpilih.header.versi}
                    />
                  </section>
                ) : null}

                <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section className="min-w-0" aria-labelledby="riwayat-harga">
                  <PanelHeader id="riwayat-harga" title="Riwayat harga barang" />
                  <RiwayatHargaTable
                    namaBarang={namaProdukMap}
                    riwayat={data.riwayatHarga}
                  />
                </section>

                <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section className="min-w-0" aria-labelledby="riwayat-pemilihan">
                  <PanelHeader
                    id="riwayat-pemilihan"
                    meta={`${terpilih.riwayat.length} catatan`}
                    title="Riwayat status"
                  />
                  {terpilih.riwayat.length === 0 ? (
                    <EmptyState
                      message="Belum ada riwayat status."
                      variant="inline"
                    />
                  ) : (
                    <ol className="grid gap-[var(--space-2)] mt-[var(--space-3)] mr-0 mb-0 ml-0 p-0 list-none">
                      {terpilih.riwayat.map((item) => (
                        <li className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]" key={item.id}>
                          <span className="text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)]">
                            {labelAksi(item.aksi)} · {item.status_asal ?? "—"} →{" "}
                            {item.status_tujuan}
                          </span>
                          <span className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
                            {formatTanggal(item.created_at)}
                            {item.alasan ? ` · ${item.alasan}` : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
            </div>
          ) : permintaanId ? (
            <EmptyState
              actionHref={PATH_PEMILIHAN}
              actionLabel="Kembali ke daftar"
              message="Permintaan tidak tersedia atau belum disetujui."
              title="Permintaan tidak ditemukan"
              variant="compact"
            />
          ) : (
            <EmptyState
              message="Pilih permintaan yang sudah disetujui untuk membandingkan harga dan menetapkan pemasok."
              title="Belum ada permintaan dipilih"
              variant="compact"
            />
          )}
        </section>
      </div>
    </section>
  );
}
