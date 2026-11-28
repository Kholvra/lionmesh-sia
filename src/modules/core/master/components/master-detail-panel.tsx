import Link from "next/link";
import type { ReactNode } from "react";

import { Notice, PageHeader, StatusBadge, submitButtonClassName } from "@/components/ui";
import type { EntitasMaster, RiwayatStatusMaster } from "@/core/master/types";
import { MATRIKS_IZIN, cekIzin, type AksiDomain } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";

import { MasterStatusButton } from "./master-status-button";
import { MasterTable, type MasterBaris, type MasterKolom } from "./master-table";
import { RiwayatMaster } from "./riwayat-master";
import { STATUS_MASTER, statusMaster } from "../format";
import styles from "../master.module.css";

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
    <section aria-label={`Master ${entitas}`} className={styles.page}>
      <PageHeader description={deskripsi} title={judul} />

      <div className={styles.layout}>
        <section
          aria-label={`Detail ${entitas}`}
          className={`${styles.panel}${panelSempit ? " col-span-5!" : ""}`}
        >
          <div className={styles.panelCard}>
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
                <div className={styles.detailHeader}>
                  <div>
                    <h2 className={`${styles.detailName} wrap-anywhere`}>{terpilih.nama}</h2>
                    <p className={styles.detailSubtitle}>
                      {terpilih.subtitle ?? terpilih.kode}
                    </p>
                  </div>
                  <StatusBadge
                    status={statusMaster(terpilih.aktif)}
                    statuses={STATUS_MASTER}
                  />
                </div>

                {terpilih.detailTambahan}

                {canManage ? (
                  <div className="flex flex-wrap items-center gap-[var(--space-3)] mt-[var(--space-4)]">
                    <Link
                      className={submitButtonClassName({
                        size: "lg",
                        variant: "secondary",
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
                  <p className={styles.panelMeta}>{pesanIzin}</p>
                )}

                <hr className={styles.sectionDivider} />
                <RiwayatMaster
                  errorMessage={riwayatError ?? undefined}
                  riwayat={riwayat}
                />
              </div>
            ) : id ? (
              <div>
                <PageHeader title={`${label} tidak ditemukan`} variant="section" />
                <p className={styles.emptyState}>{pesanTidakDitemukan}</p>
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
                <p className={styles.emptyState}>
                  Pilih {entitas} dari daftar untuk melihat detail. {pesanIzin}
                </p>
              </div>
            )}
          </div>
        </section>

        <section
          aria-label={`Daftar ${entitas}`}
          className={`${styles.listPanel}${panelSempit ? " col-span-7!" : ""}`}
        >
          <div className={styles.panelCard}>
            <PageHeader
              actions={
                canManage ? (
                  <Link
                    className={submitButtonClassName({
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
      <Notice className={styles.messageError} tone="danger">
        {error}
      </Notice>
    );
  }

  if (rows.length === 0) {
    return <p className={styles.emptyState}>{empty}</p>;
  }

  return (
    <table className={`${styles.tabelMini} w-full border-collapse text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]`}>
      <caption className={styles.panelMeta}>{caption}</caption>
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th
              className={column.align === "right" ? "text-right! tabular-nums" : undefined}
              key={index}
              scope="col"
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            {row.cells.map((cell, index) => (
              <td
                className={
                  columns[index]?.align === "right" ? "text-right! tabular-nums" : undefined
                }
                key={index}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
