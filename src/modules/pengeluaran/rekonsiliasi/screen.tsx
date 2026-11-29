import type { StatusOption } from "@/components/ui";
import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { Select } from "@/components/ui/select/select";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { ImporForm } from "./components/impor-form";
import { MutasiRowActions } from "./components/mutasi-row-actions";
import { getRekonPageData } from "./queries";

type Props = {
  profile: Profile;
  periode?: string;
  rekeningId?: string;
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

const STATUS_REKON: readonly StatusOption[] = [
  { value: "BELUM_COCOK", label: "Belum cocok", tone: "warning" },
  { value: "COCOK", label: "Cocok", tone: "success" },
  { value: "SELISIH", label: "Selisih", tone: "danger" },
];

function StatusLabel({ status }: { status: string }) {
  const option = STATUS_REKON.find((candidate) => candidate.value === status);
  return option ? (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  ) : (
    status
  );
}

export async function RekonsiliasiScreen({ periode, profile, rekeningId }: Props) {
  const canRekon = cekIzin(profile.peran, "rekonsiliasi_bank");
  const data = await getRekonPageData(profile.peran, { periode, rekeningId });

  const labelRekening = new Map(
    data.rekening.map((item) => [item.id, `${item.namaBank} · ${item.nomor}`]),
  );

  const belum = data.daftar.filter((row) => row.status !== "COCOK").length;
  const cocok = data.daftar.filter((row) => row.status === "COCOK").length;

  return (
    <section
      aria-label="Rekonsiliasi bank"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        breadcrumb={["Siklus Pengeluaran", "Rekonsiliasi Bank"]}
        description="Impor mutasi bank dari CSV, cocokkan dengan baris jurnal kas, dan tandai selisih. Rekonsiliasi tidak membuat jurnal dan tidak mengubah saldo."
        title="Rekonsiliasi bank"
      />

      <form
        className="flex flex-wrap items-end gap-[var(--space-4)] mb-[var(--space-6)]"
        method="get"
      >
        <label className="grid gap-[var(--space-1)] min-w-[200px]">
          <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">Periode</span>
          <Input
            defaultValue={data.periode}
            name="periode"
            type="month"
            wrapperClassName="w-full"
          />
        </label>
        <label className="grid gap-[var(--space-1)] min-w-[200px]">
          <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">Rekening</span>
          <Select
            items={[
              { id: "", label: "Semua rekening" },
              ...data.rekening.map((item) => ({
                id: item.id,
                label: `${item.namaBank} · ${item.nomor}`,
              })),
            ]}
            name="rekening"
            placeholder="Semua rekening"
            defaultSelectedKey={data.rekeningId ?? ""}
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </label>
        <Button size="sm" type="submit" variant="outline">
          Tampilkan
        </Button>
      </form>

      {data.error ? (
        <Notice tone="error" variant="plain">
          {data.error}
        </Notice>
      ) : null}

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <section className="min-w-0 col-span-6" aria-labelledby="impor-mutasi">
          <div className={KARTU_CLASS}>
            <PanelHeader
              id="impor-mutasi"
              meta={`${data.impor.length} berkas pernah diimpor · Aktor: ${labelAktor(profile.peran)}`}
              title="Impor mutasi"
            />

            {canRekon ? (
              <ImporForm
                periode={data.periode}
                profil={data.profil.map((item) => ({
                  id: item.id,
                  nama: item.nama,
                  pemetaan: item.pemetaan,
                }))}
                rekening={data.rekening.map((item) => ({
                  id: item.id,
                  label: `${item.namaBank} · ${item.nomor}`,
                }))}
              />
            ) : (
              <p className={common.emptyState}>
                Hanya Accounting yang dapat mengimpor mutasi bank.
              </p>
            )}

            {data.impor.length > 0 ? (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <caption className={TABLE_CAPTION_CLASS}>Riwayat impor terakhir.</caption>
                  <thead>
                    <tr>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Berkas</th>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Periode</th>
                      <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Baris</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.impor.slice(0, 5).map((row) => (
                      <tr className="group" key={row.id}>
                        <th className={TABLE_CELL_CLASS} scope="row">{row.namaBerkas}</th>
                        <td className={TABLE_CELL_CLASS}>{row.periode.slice(0, 7)}</td>
                        <td className={TABLE_CELL_CLASS} data-align="right">{row.jumlahBaris}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        </section>

        <section className="min-w-0 col-span-6" aria-label="Hasil rekonsiliasi">
          <div className={KARTU_CLASS}>
            <PanelHeader
              meta={`${data.daftar.length} mutasi · ${cocok} cocok · ${belum} belum cocok · jendela ${data.jendelaHari} hari`}
              title={`Mutasi ${data.periode}`}
            />

            {data.daftar.length === 0 ? (
              <p className={common.emptyState}>
                Belum ada mutasi untuk periode ini.
              </p>
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <caption className={TABLE_CAPTION_CLASS}>
                    Mutasi bank, status pencocokan, dan aksi.
                  </caption>
                  <thead>
                    <tr>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Tanggal</th>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Arah</th>
                      <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Nominal</th>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Referensi</th>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Status</th>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.daftar.map((row) => (
                      <tr className="group" key={row.id}>
                        <th className={TABLE_CELL_CLASS} scope="row">{row.tanggal}</th>
                        <td className={TABLE_CELL_CLASS}>{row.arah === "MASUK" ? "Masuk" : "Keluar"}</td>
                        <td className={TABLE_CELL_CLASS} data-align="right">
                          {formatRupiah(rupiahKeCents(row.nominal))}
                        </td>
                        <td className={TABLE_CELL_CLASS}>{row.referensi ?? "—"}</td>
                        <td className={TABLE_CELL_CLASS}>
                          <StatusLabel status={row.status} />
                          {row.alasanSelisih ? (
                            <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)]">
                              {" · "}{row.alasanSelisih}
                            </span>
                          ) : null}
                        </td>
                        <td className={TABLE_CELL_CLASS}>
                          {canRekon ? (
                            <MutasiRowActions
                              mutasiId={row.id}
                              opsi={data.jurnalKas.map((item) => ({
                                id: item.detailId,
                                label: `${item.tanggal.slice(0, 10)} · ${item.nomor} · ${
                                  Number(item.debit) > 0
                                    ? formatRupiah(rupiahKeCents(item.debit))
                                    : formatRupiah(rupiahKeCents(item.kredit))
                                }`,
                              }))}
                              status={row.status}
                            />
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <hr className="mt-[var(--space-6)] mb-[var(--space-4)] border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

            <h3 className={common.panelTitle}>Sisi buku: jurnal kas belum cocok</h3>
            <p className={common.panelMeta}>
              {data.jurnalKas.length} baris jurnal akun kas tanpa mutasi pasangan.
              {data.rekeningId
                ? ` Rekening: ${labelRekening.get(data.rekeningId) ?? "—"}.`
                : ""}
            </p>

            {data.jurnalKas.length === 0 ? (
              <p className={common.emptyState}>
                Semua baris jurnal kas periode ini sudah berpasangan.
              </p>
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Tanggal</th>
                      <th className={TABLE_HEADER_CELL_CLASS} scope="col">Sumber</th>
                      <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Debit</th>
                      <th className={TABLE_HEADER_CELL_CLASS} data-align="right" scope="col">Kredit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.jurnalKas.map((row) => (
                      <tr className="group" key={row.detailId}>
                        <th className={TABLE_CELL_CLASS} scope="row">{row.tanggal.slice(0, 10)}</th>
                        <td className={TABLE_CELL_CLASS}>{row.nomor}</td>
                        <td className={TABLE_CELL_CLASS} data-align="right">
                          {Number(row.debit) > 0
                            ? formatRupiah(rupiahKeCents(row.debit))
                            : "—"}
                        </td>
                        <td className={TABLE_CELL_CLASS} data-align="right">
                          {Number(row.kredit) > 0
                            ? formatRupiah(rupiahKeCents(row.kredit))
                            : "—"}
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
    </section>
  );
}
