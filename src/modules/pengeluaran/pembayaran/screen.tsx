import type { StatusOption } from "@/components/ui";
import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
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
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { CatatPembayaranForm } from "./components/catat-form";
import { DaftarPembayaranTable } from "./components/daftar-pembayaran-table";
import { PembayaranActions } from "./components/pembayaran-actions";
import { PATH_BAYAR } from "./constants";
import {
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_BAYAR,
} from "./format";
import { getBayarPageData, hariIniJakarta } from "./queries";

type Props = {
  profile: Profile;
  bayarId?: string;
  pemasokId?: string;
};

const KARTU_CLASS =
  "min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly StatusOption[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  return option ? (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  ) : null;
}

export async function PembayaranScreen({ bayarId, pemasokId, profile }: Props) {
  const canCatat = cekIzin(profile.peran, "bayar_pemasok");
  const canVerifikasi = cekIzin(profile.peran, "verifikasi_pembayaran_pemasok");
  const data = await getBayarPageData(profile.peran, { bayarId });
  const terpilih = data.terpilih;

  const utangPerPemasok = new Map<
    string,
    { id: string; nama: string; sisa: number; jumlahInvoice: number }
  >();
  for (const row of data.utang) {
    const current = utangPerPemasok.get(row.pemasokId) ?? {
      id: row.pemasokId,
      nama: row.pemasokNama,
      sisa: 0,
      jumlahInvoice: 0,
    };
    current.sisa += Number(row.sisa);
    current.jumlahInvoice += 1;
    utangPerPemasok.set(row.pemasokId, current);
  }
  const pemasokUtang = [...utangPerPemasok.values()];

  if (data.denied) {
    return <NoPermissionState requiredRole="peran yang berwenang" teks={data.error ?? "Peran Anda tidak memiliki akses ke pembayaran pemasok."} />;
  }

  return (
    <section
      aria-label="Pembayaran pemasok"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Catat pembayaran utang, alokasikan otomatis ke invoice tertua, dan verifikasi sebelum mencatat hasil transfer."
        title="Pembayaran pemasok"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="min-w-0 col-span-6 grid gap-[var(--space-6)]">
          <section aria-labelledby="utang-terbuka" className="min-w-0">
            {data.error ? (
              <div className="mb-[var(--space-3)]">
                <Notice tone="error" variant="plain">
                  {data.error}
                </Notice>
              </div>
            ) : null}

            <TableCardRoot size="sm">
              <TableCardHeader
                badge={`${data.utang.length} invoice`}
                title="Utang terbuka"
              />
              <TableRoot aria-label="Utang terbuka" size="sm">
                <caption className="sr-only">
                  Invoice berstatus tercatat atau dibayar sebagian, urut tanggal.
                </caption>
                <TableHeader>
                  <TableHead id="invoice" label="Invoice" />
                  <TableHead id="pemasok" label="Pemasok" />
                  <TableHead id="jatuh-tempo" label="Jatuh tempo" />
                  <TableHead id="sisa" label="Sisa" />
                </TableHeader>
                <TableBody>
                  {data.utang.length === 0 ? (
                    <TableEmptyState colSpan={4} message="Tidak ada utang yang bisa dibayar." />
                  ) : (
                    data.utang.map((row) => (
                      <TableRow id={row.invoiceId} key={row.invoiceId}>
                        <TableCell role="rowheader">{row.nomorInvoice}</TableCell>
                        <TableCell>{row.pemasokNama}</TableCell>
                        <TableCell>{formatTanggalSingkat(row.jatuhTempo)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatRupiah(rupiahKeCents(row.sisa))}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>
          </section>

          <section aria-labelledby="daftar-bayar" className="min-w-0">
            <DaftarPembayaranTable rows={data.daftar} selectedId={bayarId} />
          </section>
        </div>

        <section className="min-w-0 col-span-6" aria-label="Detail pembayaran">
          {terpilih ? (
            <div className={KARTU_CLASS}>
              <PanelHeader
                action={
                  <StatusLabel
                    status={terpilih.header.status}
                    statuses={STATUS_BAYAR}
                  />
                }
                meta={`${terpilih.header.pemasokNama} · ${formatTanggalSingkat(terpilih.header.tanggal)} · ${terpilih.header.rekeningLabel}`}
                title={terpilih.header.nomor}
              />

              <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0">
                <div className="min-w-0">
                  <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">
                    Nominal
                  </dt>
                  <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                    {formatRupiah(rupiahKeCents(terpilih.header.nominal))}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">
                    Verifikasi Accounting
                  </dt>
                  <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                    {terpilih.header.diverifikasiOleh ? "Sudah diverifikasi" : "Belum"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">
                    Bukti transfer
                  </dt>
                  <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                    {data.buktiUrl ? (
                      <a
                        className="text-[color:var(--text-link)] underline underline-offset-2"
                        href={data.buktiUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        Buka bukti transfer
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">
                    Alasan gagal
                  </dt>
                  <dd className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
                    {terpilih.header.alasanGagal ?? "—"}
                  </dd>
                </div>
              </dl>

              <TableCardRoot className="rounded-none bg-transparent shadow-none ring-0" size="sm">
                <TableRoot size="sm">
                  <caption className="sr-only">
                    Alokasi pembayaran ke invoice, tertua dulu.
                  </caption>
                  <TableHeader>
                    <TableHead id="invoice" label="Invoice" />
                    <TableHead id="nominal" label="Nominal" />
                  </TableHeader>
                  <TableBody>
                    {terpilih.alokasi.length === 0 ? (
                      <TableEmptyState colSpan={2} message="Belum ada alokasi invoice." />
                    ) : (
                      terpilih.alokasi.map((row) => (
                        <TableRow id={row.id} key={row.id}>
                          <TableCell role="rowheader">{row.invoiceNomor ?? row.invoiceId}</TableCell>
                          <TableCell className="whitespace-nowrap tabular-nums">
                            {formatRupiah(rupiahKeCents(row.nominal))}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </TableRoot>
              </TableCardRoot>

              <PembayaranActions
                bisaBatal={canCatat}
                bisaHasil={canCatat}
                bisaVerifikasi={canVerifikasi}
                dokumenId={terpilih.header.dokumenId}
                status={terpilih.header.status}
                terverifikasi={Boolean(terpilih.header.diverifikasiOleh)}
                versi={terpilih.header.versi}
              />

              <hr className="my-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

              <section aria-labelledby="riwayat-bayar">
                <PanelHeader
                  id="riwayat-bayar"
                  meta={`${terpilih.riwayat.length} catatan`}
                  title="Riwayat status"
                />
                {terpilih.riwayat.length === 0 ? (
                  <EmptyState
                    judul="Belum ada riwayat status"
                    teks="Perubahan status pembayaran akan tercatat di sini."
                    variant="inline"
                  />
                ) : (
                  <ol className="grid gap-[var(--space-2)] mt-[var(--space-3)] mr-0 mb-0 ml-0 p-0 list-none">
                    {terpilih.riwayat.map((item) => (
                      <li
                        className="grid gap-[var(--space-1)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]"
                        key={item.id}
                      >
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
          ) : canCatat ? (
            <div className={KARTU_CLASS}>
              <PanelHeader
                meta="Alokasi otomatis ke invoice tertua; kelebihan bayar ditolak."
                title="Catat pembayaran"
              />
              <CatatPembayaranForm
                hariIni={hariIniJakarta()}
                pemasok={pemasokUtang.map((item) => ({
                  id: item.id,
                  nama: item.nama,
                  sisa: item.sisa.toString(),
                  jumlahInvoice: item.jumlahInvoice,
                }))}
                pemasokTerpilih={pemasokId}
                rekening={data.rekening.map((item) => ({
                  id: item.id,
                  label: `${item.namaBank} · ${item.nomor} · ${item.namaPemilik}`,
                }))}
              />
            </div>
          ) : bayarId ? (
            <EmptyState
              actionHref={PATH_BAYAR}
              actionLabel="Kembali ke daftar"
              judul="Pembayaran tidak ditemukan"
              teks="Pembayaran yang dipilih tidak tersedia atau tidak dapat diakses."
              variant="compact"
            />
          ) : (
            <EmptyState
              judul="Belum ada pembayaran dipilih"
              teks="Pilih pembayaran dari daftar untuk melihat detail."
              variant="compact"
            />
          )}
        </section>
      </div>
    </section>
  );
}
