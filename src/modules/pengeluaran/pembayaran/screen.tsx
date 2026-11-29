import Link from "next/link";

import type { StatusOption } from "@/components/ui";
import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { CatatPembayaranForm } from "./components/catat-form";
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
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";
const TABLE_VIEWPORT_CLASS =
  "w-full min-w-0 max-w-full overflow-x-auto rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-strong)] bg-[var(--bg-surface)]";
const TABLE_CLASS =
  "w-full min-w-max border-separate border-spacing-0 text-start text-[color:var(--text-primary)]";
const TABLE_CAPTION_CLASS =
  "mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]";
const TABLE_HEADER_CELL_CLASS =
  "h-[var(--table-header-height)] whitespace-nowrap border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] px-[var(--space-4)] py-[var(--space-2)] text-start text-[length:var(--font-size-caption)] font-medium uppercase leading-[var(--line-height-caption)] tracking-[var(--letter-spacing-caption)] text-[color:var(--ink-500)] [&[data-align=right]]:text-end";
const TABLE_CELL_CLASS =
  "h-[var(--table-row-height)] whitespace-nowrap border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] group-last:border-b-0 [&[data-align=right]]:tabular-nums [&[data-align=right]]:text-end";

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

  return (
    <section
      aria-label="Pembayaran pemasok"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        breadcrumb={["Siklus Pengeluaran", "Pembayaran Pemasok"]}
        description="Catat pembayaran utang, alokasikan otomatis ke invoice tertua, dan verifikasi sebelum mencatat hasil transfer."
        title="Pembayaran pemasok"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div>
          <section className="min-w-0 col-span-6" aria-labelledby="utang-terbuka">
            <div className={KARTU_CLASS}>
              <PanelHeader
                id="utang-terbuka"
                meta={`${data.utang.length} invoice · Aktor: ${labelAktor(profile.peran)}`}
                title="Utang terbuka"
              />

              {data.error ? (
                <Notice tone="error" variant="plain">
                  {data.error}
                </Notice>
              ) : null}

              {data.utang.length === 0 ? (
                <p className={common.emptyState}>Tidak ada utang yang bisa dibayar.</p>
              ) : (
                <div className={TABLE_VIEWPORT_CLASS}>
                  <table className={TABLE_CLASS}>
                    <caption className={TABLE_CAPTION_CLASS}>
                      Invoice berstatus tercatat atau dibayar sebagian, urut tanggal.
                    </caption>
                    <thead>
                      <tr>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Invoice</th>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Pemasok</th>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Jatuh tempo</th>
                        <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Sisa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.utang.map((row) => (
                        <tr className="group" key={row.invoiceId}>
                          <th className={TABLE_CELL_CLASS} scope="row">{row.nomorInvoice}</th>
                          <td className={TABLE_CELL_CLASS}>{row.pemasokNama}</td>
                          <td className={TABLE_CELL_CLASS}>
                            {formatTanggalSingkat(row.jatuhTempo)}
                          </td>
                          <td className={TABLE_CELL_CLASS} data-align="right">
                            {formatRupiah(rupiahKeCents(row.sisa))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="min-w-0 col-span-6" aria-labelledby="daftar-bayar" style={{ marginTop: "var(--space-6)" }}>
            <div className={KARTU_CLASS}>
              <PanelHeader
                id="daftar-bayar"
                meta={`${data.daftar.length} dokumen`}
                title="Daftar pembayaran"
              />

              {data.daftar.length === 0 ? (
                <p className={common.emptyState}>Belum ada pembayaran.</p>
              ) : (
                <div className={TABLE_VIEWPORT_CLASS}>
                  <table className={TABLE_CLASS}>
                    <caption className="sr-only">Daftar pembayaran</caption>
                    <thead>
                      <tr>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Nomor</th>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Pemasok</th>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Tanggal</th>
                        <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Nominal</th>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.daftar.map((row) => (
                        <tr className="group" key={row.dokumenId}>
                          <th className={TABLE_CELL_CLASS} scope="row">
                            <Button
                              render={
                                <Link href={`${PATH_BAYAR}?bayar=${row.dokumenId}`} />
                              }
                              size="sm"
                              variant="link"
                            >
                              {row.nomor}
                            </Button>
                          </th>
                          <td className={TABLE_CELL_CLASS}>{row.pemasokNama}</td>
                          <td className={TABLE_CELL_CLASS}>
                            {formatTanggalSingkat(row.tanggal)}
                          </td>
                          <td className={TABLE_CELL_CLASS} data-align="right">
                            {formatRupiah(rupiahKeCents(row.nominal))}
                          </td>
                          <td className={TABLE_CELL_CLASS}>
                            <StatusLabel status={row.status} statuses={STATUS_BAYAR} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="min-w-0 col-span-6" aria-label="Detail pembayaran">
          <div className={KARTU_CLASS}>
            {terpilih ? (
              <>
                <header className={common.detailHeader}>
                  <div>
                    <h2 className={common.detailNumber}>{terpilih.header.nomor}</h2>
                    <p className={common.detailSubtitle}>
                      {terpilih.header.pemasokNama} ·{" "}
                      {formatTanggalSingkat(terpilih.header.tanggal)} ·{" "}
                      {terpilih.header.rekeningLabel}
                    </p>
                  </div>
                  <StatusLabel
                    status={terpilih.header.status}
                    statuses={STATUS_BAYAR}
                  />
                </header>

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

                <div className={TABLE_VIEWPORT_CLASS}>
                  <table className={TABLE_CLASS}>
                    <caption className={TABLE_CAPTION_CLASS}>
                      Alokasi pembayaran ke invoice, tertua dulu.
                    </caption>
                    <thead>
                      <tr>
                        <th className={TABLE_HEADER_CELL_CLASS} scope="col">Invoice</th>
                        <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Nominal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {terpilih.alokasi.map((row) => (
                        <tr className="group" key={row.id}>
                          <th className={TABLE_CELL_CLASS} scope="row">
                            {row.invoiceNomor ?? row.invoiceId}
                          </th>
                          <td className={TABLE_CELL_CLASS} data-align="right">
                            {formatRupiah(rupiahKeCents(row.nominal))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <PembayaranActions
                  bisaBatal={canCatat}
                  bisaHasil={canCatat}
                  bisaVerifikasi={canVerifikasi}
                  dokumenId={terpilih.header.dokumenId}
                  status={terpilih.header.status}
                  terverifikasi={terpilih.header.diverifikasiOleh !== null}
                  versi={terpilih.header.versi}
                />

                <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

                <section aria-labelledby="riwayat-bayar">
                  <h3 className={common.panelTitle} id="riwayat-bayar">
                    Riwayat status
                  </h3>
                  {terpilih.riwayat.length === 0 ? (
                    <p className={common.emptyState}>Belum ada riwayat.</p>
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
              </>
            ) : canCatat ? (
              <>
                <header className={common.detailHeader}>
                  <div>
                    <h2 className={common.detailNumber}>Catat pembayaran</h2>
                    <p className={common.detailSubtitle}>
                      Alokasi otomatis ke invoice tertua; kelebihan bayar ditolak.
                    </p>
                  </div>
                </header>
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
              </>
            ) : bayarId ? (
              <div>
                <h2 className={common.panelTitle}>Pembayaran tidak ditemukan</h2>
                <Link className={buttonVariants({ variant: "outline" })} href={PATH_BAYAR}>
                  Kembali ke daftar
                </Link>
              </div>
            ) : (
              <p className={common.emptyState}>
                Pilih pembayaran untuk melihat detail. Hanya Finance yang dapat
                mencatat pembayaran baru.
              </p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
