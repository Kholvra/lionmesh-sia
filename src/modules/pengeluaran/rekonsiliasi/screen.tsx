import type { StatusOption } from "@/components/ui";
import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { Select } from "@/components/ui/select/select";
import { Table, TableCard } from "@/components/ui/table";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { NoPermissionState } from "@/components/ui/no-permission-state";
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
const TABLE_CAPTION_CLASS =
  "mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]";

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

  if (data.denied) {
    return <NoPermissionState requiredRole="peran yang berwenang" teks={data.error ?? "Peran Anda tidak memiliki akses ke rekonsiliasi bank."} />;
  }

  return (
    <section
      aria-label="Rekonsiliasi bank"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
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
              <TableCard.Root size="sm">
                <Table size="sm">
                  <caption className={TABLE_CAPTION_CLASS}>Riwayat impor terakhir.</caption>
                  <Table.Header>
                    <Table.Head id="berkas" label="Berkas" />
                    <Table.Head id="periode" label="Periode" />
                    <Table.Head align="right" id="baris" label="Baris" />
                  </Table.Header>
                  <Table.Body>
                    {data.impor.slice(0, 5).map((row) => (
                      <Table.Row id={row.id} key={row.id}>
                        <Table.Cell role="rowheader">{row.namaBerkas}</Table.Cell>
                        <Table.Cell>{row.periode.slice(0, 7)}</Table.Cell>
                        <Table.Cell align="right" className="tabular-nums">{row.jumlahBaris}</Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              </TableCard.Root>
            ) : null}
          </div>
        </section>

        <section className="min-w-0 col-span-6" aria-label="Hasil rekonsiliasi">
          <div className={KARTU_CLASS}>
            <PanelHeader
              meta={`${data.daftar.length} mutasi · ${cocok} cocok · ${belum} belum cocok`}
              title={`Mutasi ${data.periode}`}
            />

            {data.daftar.length === 0 ? (
              <p className={common.emptyState}>
                Belum ada mutasi untuk periode ini.
              </p>
            ) : (
              <TableCard.Root size="sm">
                <Table size="sm">
                  <caption className={TABLE_CAPTION_CLASS}>
                    Mutasi bank, status pencocokan, dan aksi.
                  </caption>
                  <Table.Header>
                    <Table.Head id="tanggal" label="Tanggal" />
                    <Table.Head id="arah" label="Arah" />
                    <Table.Head align="right" id="nominal" label="Nominal" />
                    <Table.Head id="referensi" label="Referensi" />
                    <Table.Head id="status" label="Status" />
                    <Table.Head id="aksi" label="Aksi" />
                  </Table.Header>
                  <Table.Body>
                    {data.daftar.map((row) => (
                      <Table.Row id={row.id} key={row.id}>
                        <Table.Cell role="rowheader">{row.tanggal}</Table.Cell>
                        <Table.Cell>{row.arah === "MASUK" ? "Masuk" : "Keluar"}</Table.Cell>
                        <Table.Cell align="right" className="tabular-nums">
                          {formatRupiah(rupiahKeCents(row.nominal))}
                        </Table.Cell>
                        <Table.Cell>{row.referensi ?? "—"}</Table.Cell>
                        <Table.Cell>
                          <StatusLabel status={row.status} />
                          {row.alasanSelisih ? (
                            <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)]">
                              {" · "}{row.alasanSelisih}
                            </span>
                          ) : null}
                        </Table.Cell>
                        <Table.Cell>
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
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              </TableCard.Root>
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
              <TableCard.Root size="sm">
                <Table size="sm">
                  <Table.Header>
                    <Table.Head id="tanggal" label="Tanggal" />
                    <Table.Head id="sumber" label="Sumber" />
                    <Table.Head align="right" id="debit" label="Debit" />
                    <Table.Head align="right" id="kredit" label="Kredit" />
                  </Table.Header>
                  <Table.Body>
                    {data.jurnalKas.map((row) => (
                      <Table.Row id={row.detailId} key={row.detailId}>
                        <Table.Cell role="rowheader">{row.tanggal.slice(0, 10)}</Table.Cell>
                        <Table.Cell>{row.nomor}</Table.Cell>
                        <Table.Cell align="right" className="tabular-nums">
                          {Number(row.debit) > 0
                            ? formatRupiah(rupiahKeCents(row.debit))
                            : "—"}
                        </Table.Cell>
                        <Table.Cell align="right" className="tabular-nums">
                          {Number(row.kredit) > 0
                            ? formatRupiah(rupiahKeCents(row.kredit))
                            : "—"}
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              </TableCard.Root>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
