import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Notice } from "@/components/ui/alert/notice";
import { buttonVariants } from "@/components/ui/button";
import {
  TableBody,
  TableCardRoot,
  TableCell,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import type { EntitasMaster, RiwayatStatusMaster } from "@/core/master/types";
import { MATRIKS_IZIN, cekIzin, type AksiDomain } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";

import { MasterStatusButton } from "./master-status-button";
import { MasterTable, type MasterBaris, type MasterKolom } from "./master-table";
import { RiwayatMaster } from "./riwayat-master";
import { StatusMasterBadge } from "./master-status-badge";

export type MasterDetailItem = {
  id: string;
  kode: string;
  nama: string;
  aktif: boolean;
  /** Text under the name; screens compose it from their own fields. */
  subtitle?: string;
  /** Extra read-only fields (e.g. produk's satuan/kategori definition list). */
  detailTambahan?: ReactNode;
};

export type MasterDetailPanelProps = {
  /** Permission key is the single source for the role named in permission copy. */
  aksiKelola: AksiDomain;
  /** Entity name used in copy, headings and ARIA labels. */
  entitas: string;
  /** Capitalised entity name used in status actions and not-found headings. */
  label: string;
  /** Entity value sent to the status server action. */
  entitasStatus: EntitasMaster;
  judul: string;
  deskripsi: string;
  path: string;
  peran: Profile["peran"];
  id?: string;
  mode?: string;
  daftar: readonly MasterBaris[];
  daftarError?: string | null;
  kolom: readonly MasterKolom[];
  pesanKosong: string;
  terpilih: MasterDetailItem | null;
  riwayat: readonly RiwayatStatusMaster[];
  riwayatError?: string | null;
  formUbah: ReactNode;
  formTambah: ReactNode;
  deskripsiFormTambah: string;
  pesanTidakDitemukan: string;
  /** Intentional split: produk's wider list takes 7 columns, its detail 5. */
  panelSempit?: boolean;
  /** Quick-add forms and their compact tables stay owned by the route. */
  sectionsTambahan?: ReactNode;
};

function izinCopy(aksi: AksiDomain, entitas: string): string {
  const peran = MATRIKS_IZIN[aksi];
  const sebutan =
    peran.length > 1
      ? `${peran.slice(0, -1).join(", ")} atau ${peran[peran.length - 1]}`
      : peran[0];
  return `Master ${entitas} hanya dapat diubah oleh peran ${sebutan}.`;
}

/**
 * The five master states (edit form → detail → not found → add form → no
 * permission) and the detail/list panel pair live here only. Routes pass data,
 * copy and their own form elements.
 */
export function MasterDetailPanel({
  aksiKelola,
  daftar,
  daftarError,
  deskripsi,
  deskripsiFormTambah,
  entitas,
  entitasStatus,
  formTambah,
  formUbah,
  id,
  judul,
  label,
  kolom,
  mode,
  panelSempit = false,
  path,
  peran,
  pesanKosong,
  pesanTidakDitemukan,
  riwayat,
  riwayatError,
  sectionsTambahan,
  terpilih,
}: MasterDetailPanelProps) {
  const canManage = cekIzin(peran, aksiKelola);
  const pesanIzin = izinCopy(aksiKelola, entitas);
  const tampilkanFormUbah = canManage && mode === "edit" && terpilih !== null;

  return (
    <section aria-label={`Master ${entitas}`} className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader description={deskripsi} title={judul} />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <section
          aria-label={`Detail ${entitas}`}
          className={panelSempit ? "min-w-0 col-span-5!" : "min-w-0 col-span-6"}
        >
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            {terpilih && tampilkanFormUbah ? (
              <>
                <PageHeader
                  description={terpilih.kode}
                  title={`Ubah ${entitas}`}
                  variant="section"
                />
                {formUbah}
              </>
            ) : terpilih ? (
              <div>
                <div className="flex items-start justify-between gap-[var(--space-4)] mb-[var(--space-5)]">
                  <div>
                    <h2 className="m-0 text-[color:var(--text-primary)] text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)] wrap-anywhere">{terpilih.nama}</h2>
                    <p className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
                      {terpilih.subtitle ?? terpilih.kode}
                    </p>
                  </div>
                  <StatusMasterBadge aktif={terpilih.aktif} />
                </div>

                {terpilih.detailTambahan}

                {canManage ? (
                  <div className="flex flex-wrap items-center gap-[var(--space-3)] mt-[var(--space-4)]">
                    <Link
                      className={buttonVariants({
                        size: "lg",
                        variant: "outline",
                      })}
                      href={`${path}?id=${terpilih.id}&mode=edit`}
                    >
                      Ubah data
                    </Link>
                    <MasterStatusButton
                      aktif={terpilih.aktif}
                      entitas={entitasStatus}
                      id={terpilih.id}
                      label={label}
                      nama={terpilih.kode}
                    />
                  </div>
                ) : (
                  <p className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">{pesanIzin}</p>
                )}

                <hr className="mt-[var(--space-6)] mr-0 mb-[var(--space-4)] ml-0 border-0 border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)]" />
                <RiwayatMaster
                  errorMessage={riwayatError ?? undefined}
                  riwayat={riwayat}
                />
              </div>
            ) : id ? (
              <div>
                <PageHeader title={`${label} tidak ditemukan`} variant="section" />
                <p className="m-0 px-[var(--space-4)] py-[var(--space-8)] border-[length:var(--border-width-default)] border-dashed border-[var(--border-strong)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-center">{pesanTidakDitemukan}</p>
              </div>
            ) : canManage ? (
              <>
                <PageHeader
                  description={deskripsiFormTambah}
                  title={`Tambah ${entitas}`}
                  variant="section"
                />
                {formTambah}
              </>
            ) : (
              <div>
                <PageHeader title={`Detail ${entitas}`} variant="section" />
                <p className="m-0 px-[var(--space-4)] py-[var(--space-8)] border-[length:var(--border-width-default)] border-dashed border-[var(--border-strong)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-center">
                  Pilih {entitas} dari daftar untuk melihat detail. {pesanIzin}
                </p>
              </div>
            )}
          </div>
        </section>

        <section
          aria-label={`Daftar ${entitas}`}
          className={panelSempit ? "min-w-0 col-span-7!" : "min-w-0 col-span-6"}
        >
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <PageHeader
              actions={
                canManage ? (
                  <Link
                    className={buttonVariants({
                      className: "shrink-0",
                      size: "lg",
                    })}
                    href={path}
                  >
                    Tambah {entitas}
                  </Link>
                ) : null
              }
              description={`${daftar.length} ${entitas} · Aktor: ${peran ?? "—"}`}
              title={`Daftar ${entitas}`}
              variant="section"
            />

            <MasterTable
              caption={`Daftar ${entitas}`}
              emptyMessage={pesanKosong}
              errorMessage={daftarError ?? undefined}
              hrefBase={path}
              kolom={kolom}
              rows={daftar}
              selectedId={id}
            />
          </div>
        </section>
      </div>

      {sectionsTambahan}
    </section>
  );
}

export type MiniTableColumn = {
  header: string;
  align?: "right";
};

export type MiniTableRow = {
  id: string;
  cells: readonly ReactNode[];
};

export type MiniTableProps = {
  caption: string;
  columns: readonly MiniTableColumn[];
  rows: readonly MiniTableRow[];
  /** Complete, already formatted failure message. */
  error?: string;
  empty: string;
};

/** Compact quick-reference table shared by satuan, mata uang and produk. */
export function MiniTable({ caption, columns, empty, error, rows }: MiniTableProps) {
  if (error) {
    return (
      <Notice className="m-0 px-[var(--space-4)] py-[var(--space-3)] border-[length:var(--border-width-default)] border-solid rounded-[var(--radius-md)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] border-[var(--status-danger-bg)] bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)]" tone="danger">
        {error}
      </Notice>
    );
  }

  if (rows.length === 0) {
    return <p className="m-0 px-[var(--space-4)] py-[var(--space-8)] border-[length:var(--border-width-default)] border-dashed border-[var(--border-strong)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-center">{empty}</p>;
  }

  return (
    <TableCardRoot className="rounded-none bg-transparent shadow-none ring-0" size="sm">
      <TableRoot size="sm">
        <caption className="mt-[var(--space-1)] mr-0 mb-0 ml-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">{caption}</caption>
        <TableHeader>
          {columns.map((column, index) => (
            <TableHead
              align={column.align}
              className={column.align === "right" ? "tabular-nums" : undefined}
              id={column.header}
              key={index}
              label={column.header}
            />
          ))}
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow id={row.id} key={row.id}>
              {row.cells.map((cell, index) => (
                <TableCell
                  align={columns[index]?.align}
                  className={
                    columns[index]?.align === "right" ? "tabular-nums" : undefined
                  }
                  key={index}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </TableRoot>
    </TableCardRoot>
  );
}
