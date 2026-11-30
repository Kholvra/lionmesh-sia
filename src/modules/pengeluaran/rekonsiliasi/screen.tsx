import type { StatusOption } from "@/components/ui";
import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState } from "@/components/ui/states";
import {
  TableBody,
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
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { ImporForm } from "./components/impor-form";
import { MutasiRowActions } from "./components/mutasi-row-actions";
import { PeriodeBulanSelect } from "./components/periode-bulan-select";
import { RekeningSelect } from "./components/rekening-select";
import { getRekonPageData } from "./queries";

type Props = {
  profile: Profile;
  periode?: string;
  rekeningId?: string;
};

const KARTU_CLASS =
  "min-w-0 grid gap-[var(--space-5)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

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
        <label className="grid gap-[var(--space-1)]">
          <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">Periode</span>
          <PeriodeBulanSelect
            defaultValue={data.periode}
            id="rekon-periode"
            key={`rekon-${data.periode}`}
            name="periode"
          />
        </label>
        <label className="grid gap-[var(--space-1)] min-w-[200px]">
          <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">Rekening</span>
          <RekeningSelect
            defaultSelectedKey={data.rekeningId ?? ""}
            items={[
              { id: "", label: "Semua rekening" },
              ...data.rekening.map((item) => ({
                id: item.id,
                label: `${item.namaBank} · ${item.nomor}`,
              })),
            ]}
          />
        </label>
        <Button type="submit" variant="outline">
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
              meta={`${data.impor.length} berkas pernah diimpor`}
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
              <EmptyState
                judul="Akses terbatas"
                teks="Hanya Accounting yang dapat mengimpor mutasi bank."
                variant="inline"
              />
            )}

            <TableCardRoot className="rounded-none bg-transparent shadow-none ring-0" size="sm">
              <TableRoot size="sm">
                <caption className="sr-only">Riwayat impor terakhir.</caption>
                <TableHeader>
                  <TableHead id="berkas" label="Berkas" />
                  <TableHead id="periode" label="Periode" />
                  <TableHead id="baris" label="Baris" />
                </TableHeader>
                <TableBody>
                  {data.impor.length === 0 ? (
                    <TableEmptyState colSpan={3} message="Belum ada berkas mutasi yang diimpor." />
                  ) : (
                    data.impor.slice(0, 5).map((row) => (
                      <TableRow id={row.id} key={row.id}>
                        <TableCell role="rowheader">{row.namaBerkas}</TableCell>
                        <TableCell>{row.periode.slice(0, 7)}</TableCell>
                        <TableCell className="tabular-nums">{row.jumlahBaris}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>
          </div>
        </section>

        <section className="min-w-0 col-span-6" aria-label="Hasil rekonsiliasi">
          <div className={KARTU_CLASS}>
            <PanelHeader
              meta={`${data.daftar.length} mutasi · ${cocok} cocok · ${belum} belum cocok`}
              title={`Mutasi ${data.periode}`}
            />

            <TableCardRoot className="rounded-none bg-transparent shadow-none ring-0" size="sm">
              <TableRoot size="sm">
                <caption className="sr-only">
                  Mutasi bank, status pencocokan, dan aksi.
                </caption>
                <TableHeader>
                  <TableHead id="tanggal" label="Tanggal" />
                  <TableHead id="arah" label="Arah" />
                  <TableHead id="nominal" label="Nominal" />
                  <TableHead id="referensi" label="Referensi" />
                  <TableHead id="status" label="Status" />
                  <TableHead id="aksi" label="Aksi" />
                </TableHeader>
                <TableBody>
                  {data.daftar.length === 0 ? (
                    <TableEmptyState colSpan={6} message="Belum ada mutasi untuk periode ini." />
                  ) : (
                    data.daftar.map((row) => (
                      <TableRow id={row.id} key={row.id}>
                        <TableCell role="rowheader">{row.tanggal}</TableCell>
                        <TableCell>{row.arah === "MASUK" ? "Masuk" : "Keluar"}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatRupiah(rupiahKeCents(row.nominal))}
                        </TableCell>
                        <TableCell>{row.referensi ?? "—"}</TableCell>
                        <TableCell>
                          <StatusLabel status={row.status} />
                          {row.alasanSelisih ? (
                            <span className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)]">
                              {" · "}{row.alasanSelisih}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell>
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
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>

            <hr className="mt-[var(--space-6)] mb-[var(--space-4)] border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />

            <PanelHeader
              meta={`${data.jurnalKas.length} baris jurnal akun kas tanpa mutasi pasangan.${
                data.rekeningId
                  ? ` Rekening: ${labelRekening.get(data.rekeningId) ?? "—"}.`
                  : ""
              }`}
              title="Sisi buku: jurnal kas belum cocok"
            />

            <TableCardRoot className="rounded-none bg-transparent shadow-none ring-0" size="sm">
              <TableRoot size="sm">
                <TableHeader>
                  <TableHead id="tanggal" label="Tanggal" />
                  <TableHead id="sumber" label="Sumber" />
                  <TableHead id="debit" label="Debit" />
                  <TableHead id="kredit" label="Kredit" />
                </TableHeader>
                <TableBody>
                  {data.jurnalKas.length === 0 ? (
                    <TableEmptyState colSpan={4} message="Semua baris jurnal kas periode ini sudah berpasangan." />
                  ) : (
                    data.jurnalKas.map((row) => (
                      <TableRow id={row.detailId} key={row.detailId}>
                        <TableCell role="rowheader">{row.tanggal.slice(0, 10)}</TableCell>
                        <TableCell>{row.nomor}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {Number(row.debit) > 0
                            ? formatRupiah(rupiahKeCents(row.debit))
                            : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {Number(row.kredit) > 0
                            ? formatRupiah(rupiahKeCents(row.kredit))
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>
          </div>
        </section>
      </div>
    </section>
  );
}
