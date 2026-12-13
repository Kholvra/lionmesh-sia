"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { PAGE_CLASS } from "@/components/ui/page-classes";
import {
  cekBahanUntukSpk,
  keluarkanBahanUntukSpk,
  terimaBahanUntukSpk,
  ubahSpkDirencanakan,
  ubahStatusSpk,
} from "@/modules/produksi/actions";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { hitungKebutuhanSemuaKomponen } from "@/modules/produksi/kebutuhan-bahan";
import { muatSpkDetail } from "@/modules/produksi/queries";
import { konversiTonKeQtySatuan } from "@/modules/produksi/satuan-stok";
import type { SpkDetailData, StatusSpkInti } from "./types";
import { labelStatusSpk, langkahSpkDariStatus } from "@/modules/produksi/spk-status";
import { STATUS_PERINTAH_PRODUKSI } from "@/modules/produksi/status";

const BULAN_LENGKAP_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatJadwalLengkap(mulaiISO: string, selesaiISO: string, fallback: string): string {
  if (!mulaiISO || !selesaiISO) return fallback;
  const [y1, m1, d1] = mulaiISO.split("-").map(Number);
  const [y2, m2, d2] = selesaiISO.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return fallback;
  if (y1 === y2 && m1 === m2) {
    return `${d1}–${d2} ${BULAN_LENGKAP_ID[m1 - 1]} ${y1}`;
  }
  return `${d1} ${BULAN_LENGKAP_ID[m1 - 1]}–${d2} ${BULAN_LENGKAP_ID[m2 - 1]} ${y2}`;
}

type KebutuhanBahanBaris = {
  id: string;
  bahan: string;
  perLembar: string;
  total: string;
  tersedia: string;
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: KebutuhanBahanBaris) => string | number;
  render: (row: KebutuhanBahanBaris) => ReactNode;
};

function labelCekBahan(status: string): string {
  if (status === "BAHAN_CUKUP" || status === "BAHAN_SIAP") return "bahan cukup";
  if (status === "BAHAN_KURANG" || status === "MENUNGGU_PEMBELIAN") return "bahan kurang, perlu pembelian";
  return status.replaceAll("_", " ").toLowerCase();
}

const PAGINASI = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};


function DetailSpkContent({ initialNomorSpk }: { initialNomorSpk?: string }) {
  const [data, setData] = useState<SpkDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { can } = useProduksiActor();
  const [notifikasi, setNotifikasi] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [hasilCek, setHasilCek] = useState<{ tone: "success" | "warning"; message: string } | null>(null);
  const [qtyIssue, setQtyIssue] = useState("");
  const [tglTargetSelesai, setTglTargetSelesai] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const transisi: Partial<Record<StatusSpkInti, { tujuan: StatusSpkInti; aksi: string; label: string }>> = {
    BAHAN_CUKUP: { tujuan: "BERJALAN", aksi: "MULAI", label: "Mulai produksi" },
    BAHAN_SIAP: { tujuan: "BERJALAN", aksi: "MULAI", label: "Mulai produksi" },
  };

  const kirimStatus = () => {
    if (!currentSpk || !statusLanjutan) return;
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("versi", String(currentSpk.versiDokumen));
    formData.set("status_tujuan", statusLanjutan.tujuan);
    formData.set("aksi", statusLanjutan.aksi);
    startTransition(async () => {
      const hasil = await ubahStatusSpk(formData);
      setNotifikasi({ type: hasil.ok ? "success" : "error", message: hasil.ok ? `Status diperbarui menjadi ${statusLanjutan.tujuan}.` : hasil.message });
      if (hasil.ok) {
        denganBatasMuat(muatSpkDetail(currentSpk.nomorSpk)).then((muatUlang) => {
          if (muatUlang.ok) setData(muatUlang.data);
          else setNotifikasi({ type: "error", message: `Data tersimpan, tetapi gagal dimuat ulang: ${muatUlang.message}` });
        }).catch(() => {
          setNotifikasi({ type: "error", message: "Data tersimpan, tetapi gagal dimuat ulang. Muat ulang halaman sebelum melanjutkan." });
        });
      }
    });
  };

  const kirimTerimaBahan = () => {
    if (!currentSpk) return;
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("versi", String(currentSpk.versiDokumen));
    formData.set("kunci", crypto.randomUUID());
    startTransition(async () => {
      const hasil = await terimaBahanUntukSpk(formData);
      setNotifikasi({
        type: hasil.ok ? "success" : "error",
        message: hasil.ok
          ? "Bahan ditandai siap; SPK dapat dilanjutkan."
          : hasil.message,
      });
      if (hasil.ok) {
        const muatUlang = await denganBatasMuat(muatSpkDetail(currentSpk.nomorSpk));
        if (muatUlang.ok) setData(muatUlang.data);
      }
    });
  };

  const kirimCekBahan = () => {
    if (!currentSpk) return;
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("kunci", crypto.randomUUID());
    startTransition(async () => {
      const hasil = await cekBahanUntukSpk(formData);
      if (hasil.ok) {
        const cukup = ["BAHAN_CUKUP", "BAHAN_SIAP"].includes(hasil.data.status);
        setHasilCek({
          tone: cukup ? "success" : "warning",
          message: `Cek bahan selesai: ${labelCekBahan(hasil.data.status)}.`,
        });
      } else {
        setNotifikasi({ type: "error", message: hasil.message });
      }
      if (hasil.ok) {
        denganBatasMuat(muatSpkDetail(currentSpk.nomorSpk)).then((muatUlang) => {
          if (muatUlang.ok) setData(muatUlang.data);
          else setNotifikasi({ type: "error", message: `Data tersimpan, tetapi gagal dimuat ulang: ${muatUlang.message}` });
        }).catch(() => {
          setNotifikasi({ type: "error", message: "Data tersimpan, tetapi gagal dimuat ulang. Muat ulang halaman sebelum melanjutkan." });
        });
      }
    });
  };

  const kirimUbah = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentSpk) return;
    const formData = new FormData(event.currentTarget);
    formData.set("wo_id", currentSpk.woId);
    formData.set("tanggal_perintah", currentSpk.tanggalMulaiISO);
    formData.set("versi", String(currentSpk.versiDokumen));
    formData.set("kunci", crypto.randomUUID());
    startTransition(async () => {
      const hasil = await ubahSpkDirencanakan(formData);
      setNotifikasi({ type: hasil.ok ? "success" : "error", message: hasil.ok ? "Data perintah diperbarui." : hasil.message });
      if (hasil.ok) {
        denganBatasMuat(muatSpkDetail(currentSpk.nomorSpk)).then((muatUlang) => {
          if (muatUlang.ok) setData(muatUlang.data);
          else setNotifikasi({ type: "error", message: `Data tersimpan, tetapi gagal dimuat ulang: ${muatUlang.message}` });
        }).catch(() => {
          setNotifikasi({ type: "error", message: "Data tersimpan, tetapi gagal dimuat ulang. Muat ulang halaman sebelum melanjutkan." });
        });
      }
    });
  };

  const kirimIssue = () => {
    if (!currentSpk || !relatedBom || !qtyIssue) return;
    const qtySatuan = konversiTonKeQtySatuan(
      Number(qtyIssue.replace(",", ".")),
      relatedBom.satuanKode,
    );
    if (qtySatuan === null) {
      setNotifikasi({
        type: "error",
        message: "Satuan komponen belum didukung untuk pengeluaran bahan.",
      });
      return;
    }
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("produk_id", relatedBom.komponenProdukId);
    formData.set("satuan_id", relatedBom.satuanId);
    formData.set("gudang_id", currentSpk.gudangId);
    formData.set("qty_keluar", qtySatuan);
    formData.set("tanggal", new Date().toISOString());
    startTransition(async () => {
      const hasil = await keluarkanBahanUntukSpk(formData);
      setNotifikasi({ type: hasil.ok ? "success" : "error", message: hasil.ok ? "Pengeluaran bahan tercatat." : hasil.message });
      if (hasil.ok) {
        denganBatasMuat(muatSpkDetail(currentSpk.nomorSpk)).then((muatUlang) => {
          if (muatUlang.ok) setData(muatUlang.data);
          else setNotifikasi({ type: "error", message: `Data tersimpan, tetapi gagal dimuat ulang: ${muatUlang.message}` });
        }).catch(() => {
          setNotifikasi({ type: "error", message: "Data tersimpan, tetapi gagal dimuat ulang. Muat ulang halaman sebelum melanjutkan." });
        });
      }
    });
  };

  useEffect(() => {
    if (!initialNomorSpk) return;
    let aktif = true;
    denganBatasMuat(muatSpkDetail(initialNomorSpk)).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setData(hasil.data);
      else setError(hasil.message);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, [initialNomorSpk]);

  const currentSpk = data?.spk ?? null;
  const statusLanjutan = transisi[currentSpk?.statusInti as StatusSpkInti];
  const relatedBom = data?.bom ?? null;

  const kebutuhanBahan = useMemo(() => {
    if (!currentSpk || !relatedBom) return [];
    return hitungKebutuhanSemuaKomponen(
      currentSpk.jumlahLembar,
      relatedBom,
      new Map(Object.entries(data?.stokKomponen ?? {})),
    );
  }, [currentSpk, relatedBom, data?.stokKomponen]);

  const activeStep = langkahSpkDariStatus(currentSpk?.status);
  const jadwalLengkap = currentSpk
    ? formatJadwalLengkap(
        currentSpk.tanggalMulaiISO,
        currentSpk.tanggalSelesaiISO,
        currentSpk.jadwalText,
      )
    : "";
  const statusPerintah = STATUS_PERINTAH_PRODUKSI.find(
    (option) => option.value === currentSpk?.status,
  );
  const versiBomKeterangan = currentSpk
    ? currentSpk.sumberInfo === "—"
      ? currentSpk.versiBom
      : `${currentSpk.versiBom} · ${currentSpk.sumberInfo}`
    : "";

  const kebutuhanBahanRows = useMemo<KebutuhanBahanBaris[]>(
    () => kebutuhanBahan.map((item) => ({
      id: item.produkId,
      bahan: `${item.komponenNama} · ${item.komponenKode}`,
      perLembar: item.perLembarText,
      total: item.totalTonText,
      tersedia: item.tersediaTonText,
    })),
    [kebutuhanBahan],
  );

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "bahan",
        header: "Bahan",
        sortValue: (row) => row.bahan,
        render: (row) => row.bahan,
      },
      {
        id: "per_lembar",
        header: "Per lembar",
        sortValue: (row) => row.perLembar,
        render: (row) => row.perLembar,
      },
      {
        id: "total",
        header: "Total",
        sortValue: (row) => row.total,
        render: (row) => <span className="font-medium">{row.total}</span>,
      },
      {
        id: "tersedia",
        header: "Tersedia",
        sortValue: (row) => row.tersedia,
        render: (row) => row.tersedia,
      },
    ],
    [],
  );

  const table = useTableState(kebutuhanBahanRows, {
    columns,
    emptyMessage: "Belum ada kebutuhan bahan yang dapat dihitung.",
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const columnCount = columns.length;
  const showStateRow = table.visibleRows.length === 0;

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <ErrorState judul="Data SPK tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={PAGE_CLASS}>
        <LoadingState judul="Memuat data SPK..." variant="inline" />
      </div>
    );
  }

  if (!currentSpk || !relatedBom || !kebutuhanBahan) {
    return (
      <div className={PAGE_CLASS}>
        <EmptyState
          judul="Perintah produksi atau versi BOM terkait tidak ditemukan."
          variant="inline"
        />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      {notifikasi ? <Notice className="mt-3" tone={notifikasi.type === "error" ? "error" : "success"} variant="card">{notifikasi.message}</Notice> : null}
      <PageHeader
        breadcrumb={[{ label: "Siklus Produksi", accent: true }, currentSpk.nomorSpk]}
        title={currentSpk.nomorSpk}
        variant="page"
      />

      <div className="shadow-card mt-4 overflow-hidden rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)]">
        <div className="px-5 py-4">
          <SpkStepper
            activeStep={activeStep}
            completedMarker="number"
            connectorTone="neutral"
            hoverable
            variant="plain"
          />
        </div>

        <section className="border-t border-[color:var(--border-subtle)] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Perintah produksi
            </h2>
            <Badge color={statusPerintah?.tone ?? "neutral"} size="sm" type="color">
              {statusPerintah?.label ??
                labelStatusSpk(currentSpk.status, STATUS_PERINTAH_PRODUKSI)}
            </Badge>
          </div>

          {hasilCek ? (
            <p
              className={`mt-[var(--space-3)] text-[length:var(--font-size-caption)] ${
                hasilCek.tone === "success"
                  ? "text-[color:var(--status-success-text)]"
                  : "text-[color:var(--status-warning-text)]"
              }`}
            >
              {hasilCek.message}
            </p>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <p className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Produk</p>
              <p className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {currentSpk.produkNama} ·{" "}
                {currentSpk.jumlahLembar.toLocaleString("id-ID")} {currentSpk.produkSatuanKode}
              </p>
            </div>

            <div>
              <p className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Jadwal</p>
              <p className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {jadwalLengkap} · Mesin ditentukan saat pelaksanaan
              </p>
            </div>

            <div>
              <p className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">Versi BOM</p>
              <p className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {versiBomKeterangan}
              </p>
            </div>
          </div>
        </section>

        {currentSpk.statusInti === "DIRENCANAKAN" && can("cancel_spk") && (
          <section className="border-t border-[color:var(--border-subtle)] px-5 py-4">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Ubah perintah (DIRENCANAKAN)
            </h2>
            <form
              className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4"
              key={currentSpk.woId}
              onSubmit={kirimUbah}
            >
              <FormField label="Target jumlah" name="target_qty" required>
                <Input
                  defaultValue={String(currentSpk.jumlahLembar)}
                  inputMode="numeric"
                  trailingAdornment={<span aria-hidden="true">{currentSpk.produkSatuanKode}</span>}
                  type="text"
                />
              </FormField>
              <FormField label="Tanggal target selesai" name="tgl_target_selesai" required>
                <DatePickerField
                  name="tgl_target_selesai"
                  onChange={setTglTargetSelesai}
                  size="sm"
                  value={tglTargetSelesai ?? (currentSpk.tanggalSelesaiISO || null)}
                />
              </FormField>
              <div className="grid gap-[var(--space-1)] text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
                Gudang sumber bahan
                <p className="text-[length:var(--font-size-body-sm)] font-normal text-[color:var(--text-primary)]">
                  {currentSpk.gudangNama}
                </p>
                <input name="gudang_id" type="hidden" value={currentSpk.gudangId} />
              </div>
              <div className="flex items-end">
                <Button busy={pending} type="submit" variant="outline">
                  Simpan perubahan
                </Button>
              </div>
            </form>
          </section>
        )}

        <div className="border-t border-[color:var(--border-subtle)]">
          <TableCard.Root className="rounded-none shadow-none" size="sm">
            <TableCard.Header title="Kebutuhan bahan" />
            <Table
              aria-label={`Kebutuhan bahan untuk ${currentSpk.nomorSpk}`}
              size="sm"
              sortDescriptor={sortDescriptor}
              onSortChange={(next) =>
                table.setSort({ columnId: String(next.column), direction: next.direction })
              }
            >
              <caption className="sr-only">
                {`Kebutuhan bahan untuk ${currentSpk.nomorSpk}`}
              </caption>
              <Table.Header>
                {columns.map((column) => (
                  <Table.Head
                    key={column.id}
                    id={column.id}
                    label={column.header}
                    allowsSorting={Boolean(column.sortValue)}
                    align={column.align}
                    sortLabel={`Urutkan ${column.header} ${
                      table.sort?.columnId === column.id && table.sort.direction === "ascending"
                        ? "menurun"
                        : "menaik"
                    }`}
                  />
                ))}
              </Table.Header>
              <Table.Body>
                {showStateRow ? (
                  <TableEmptyState colSpan={columnCount} message={table.emptyMessage} />
                ) : (
                  table.visibleRows.map((row) => (
                    <Table.Row key={row.id} id={row.id}>
                      {columns.map((column) => (
                        <Table.Cell key={column.id} align={column.align}>
                          {column.render(row)}
                        </Table.Cell>
                      ))}
                    </Table.Row>
                  ))
                )}
              </Table.Body>
            </Table>
            {!showStateRow && table.totalItems > 0 ? (
              <TablePagination
                labels={PAGINASI}
                onPageChange={table.onPageChange}
                page={table.page}
                pageSize={table.pageSize}
                totalItems={table.totalItems}
              />
            ) : null}
          </TableCard.Root>
        </div>

        <div className="border-t border-[color:var(--border-subtle)] px-5 py-4">
          <Button
            className="px-0"
            render={
              <Link href={`/produksi/pembelian-bahan?spk=${currentSpk.nomorSpk.toLowerCase()}`} />
            }
            size="sm"
            variant="link"
          >
            <span>Lihat status bahan</span>
            <ArrowRight aria-hidden="true" />
          </Button>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            {currentSpk.statusInti === "DIRENCANAKAN" && can("check_stok_bahan") && (
              <Button busy={pending} onClick={kirimCekBahan} type="button" variant="outline">
                Cek ketersediaan bahan
              </Button>
            )}
            {currentSpk.statusInti === "MENUNGGU_PEMBELIAN" && can("terima_bahan") && (
              <Button
                busy={pending}
                onClick={kirimTerimaBahan}
                type="button"
                variant="outline"
              >
                Tandai bahan siap
              </Button>
            )}
            {statusLanjutan && can("check_stok_bahan") && (
              <Button
                busy={pending}
                onClick={kirimStatus}
                type="button"
                variant="outline"
              >
                {statusLanjutan.label}
              </Button>
            )}
            {can("issue_bahan_gudang") && (
              <>
                <FormField id="qty-issue" label="Qty keluar (ton)" name="qtyIssue">
                  <Input
                    className="w-[calc(var(--space-10)*4+var(--space-5))]!"
                    id="qty-issue"
                    min="0"
                    name="qtyIssue"
                    onChange={(event) => setQtyIssue(event.target.value)}
                    placeholder="Qty keluar (ton)"
                    step="0.0001"
                    type="number"
                    value={qtyIssue}
                  />
                </FormField>
                <Button
                  busy={pending}
                  onClick={kirimIssue}
                  type="button"
                >
                  Keluarkan bahan
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DetailSpkScreen({ nomorSpk }: { nomorSpk?: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat data SPK..." variant="inline" />}>
      <DetailSpkContent initialNomorSpk={nomorSpk} />
    </Suspense>
  );
}
