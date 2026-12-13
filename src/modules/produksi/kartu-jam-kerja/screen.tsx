"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Dialog, DialogPopup } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TablePaginationLabels,
} from "@/components/ui/table";
import type { ProduksiColumn } from "@/modules/produksi/table-column";
import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { CARD_CLASS, CENTERED_PAGE_CLASS } from "@/components/ui/page-classes";
import { formatRupiah } from "@/lib/format/money";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { bebankanTklKeSpk, catatJamKerja } from "@/modules/produksi/actions";
import { STATUS_KARTU_JAM_KERJA, STATUS_POSTING_HPP, type StatusOption } from "@/modules/produksi/status";
import { muatKartuData } from "@/modules/produksi/queries-lanjutan";
import type { HppSpkSummary, KartuData, KartuJamKerjaItem } from "./types";

type ActiveTab = "jam_kerja" | "kalkulasi_hpp";

const rupiahCents = (nilai: number) => BigInt(Math.round(nilai)) * BigInt(100);

function statusBadge(status: string, statuses: readonly StatusOption[]) {
  const option = statuses.find((item) => item.value === status);
  return option ? (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  ) : null;
}

const paginationLabels: TablePaginationLabels = {
  showing: (start, end, total) => `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

const kolomKjk: ProduksiColumn<KartuJamKerjaItem>[] = [
  {
    id: "perintah",
    header: "Perintah",
    sortValue: (row) => row.nomorSpk,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)]">
        {row.nomorSpk}
      </span>
    ),
  },
  {
    id: "karyawan",
    header: "Karyawan",
    sortValue: (row) => row.namaKaryawan,
    render: (row) => (
      <>
        <p className="font-medium text-[color:var(--ink-900)]">{row.namaKaryawan}</p>
        <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">{row.nik}</p>
      </>
    ),
  },
  {
    id: "tanggal",
    header: "Tanggal",
    sortValue: (row) => row.tanggalISO,
    render: (row) => row.tanggal,
  },
  {
    id: "jam",
    header: "Reguler · Lembur",
    sortValue: (row) => row.jamReguler + row.jamLembur,
    render: (row) => `${row.jamReguler}j · ${row.jamLembur}j`,
  },
  {
    id: "total-jam",
    header: "Total Jam",
    sortValue: (row) => row.totalJam,
    render: (row) => `${row.totalJam} jam`,
  },
  {
    id: "tarif",
    header: "Tarif / Jam",
    sortValue: (row) => row.tarifPerJam,
    render: (row) => formatRupiah(rupiahCents(row.tarifPerJam)),
  },
  {
    id: "tkl",
    header: "Biaya TKL",
    sortValue: (row) => row.totalTkl,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {formatRupiah(rupiahCents(row.totalTkl))}
      </span>
    ),
  },
  {
    id: "status",
    header: "Status",
    sortValue: (row) => row.status,
    render: (row) => statusBadge(row.status, STATUS_KARTU_JAM_KERJA),
  },
  {
    id: "kegiatan",
    header: "Kegiatan",
    sortValue: (row) => row.kegiatan,
    render: (row) => (
      <span className="text-[color:var(--text-muted)]">{row.kegiatan}</span>
    ),
  },
];

const kolomHpp: ProduksiColumn<HppSpkSummary>[] = [
  {
    id: "perintah",
    header: "Perintah",
    sortValue: (row) => row.nomorSpk,
    render: (row) => (
      <>
        <p className="font-semibold text-[color:var(--ink-900)]">{row.nomorSpk}</p>
        <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">{row.jadwalText}</p>
      </>
    ),
  },
  {
    id: "produk",
    header: "Produk",
    sortValue: (row) => row.produkNama,
    render: (row) => row.produkNama,
  },
  {
    id: "lulus",
    header: "Lulus QC",
    sortValue: (row) => row.jumlahLulus,
    render: (row) => `${row.jumlahLulus} lembar`,
  },
  {
    id: "bahan",
    header: "Bahan Baku",
    sortValue: (row) => row.biayaBahanRp,
    render: (row) => formatRupiah(rupiahCents(row.biayaBahanRp)),
  },
  {
    id: "tkl",
    header: "TKL",
    sortValue: (row) => row.biayaTklRp,
    render: (row) => formatRupiah(rupiahCents(row.biayaTklRp)),
  },
  {
    id: "overhead",
    header: "Overhead",
    sortValue: (row) => row.biayaOverheadRp,
    render: (row) => formatRupiah(rupiahCents(row.biayaOverheadRp)),
  },
  {
    id: "total",
    header: "Total HPP",
    sortValue: (row) => row.totalHppRp,
    render: (row) => (
      <span className="font-semibold text-[color:var(--ink-900)] tabular-nums">
        {formatRupiah(rupiahCents(row.totalHppRp))}
      </span>
    ),
  },
  {
    id: "per-lembar",
    header: "HPP / Lembar",
    sortValue: (row) => row.hppPerUnitRp,
    render: (row) => (
      <span className="font-semibold text-[color:var(--status-warning-text)] tabular-nums">
        {formatRupiah(rupiahCents(row.hppPerUnitRp))}
      </span>
    ),
  },
  {
    id: "status",
    header: "Status HPP",
    sortValue: (row) => row.statusPostingHpp,
    render: (row) => statusBadge(row.statusPostingHpp, STATUS_POSTING_HPP),
  },
  {
    id: "aksi",
    header: "Aksi",
    render: (row) => (
      <Button
        className="px-0"
        render={
          <Link href={`/produksi/biaya-hpp/${row.nomorSpk.toLowerCase()}`} />
        }
        size="sm"
        variant="link"
      >
        <span>Lihat HPP</span>
        <ArrowRight aria-hidden="true" />
      </Button>
    ),
  },
];

function sanitizeJamInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.,]/g, "");
  const firstSep = cleaned.search(/[.,]/);
  if (firstSep === -1) return cleaned;
  const head = cleaned.slice(0, firstSep + 1);
  const tail = cleaned.slice(firstSep + 1).replace(/[.,]/g, "");
  return head + tail;
}

function parseJamInput(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  return normalized === "" ? NaN : Number(normalized);
}

function formatRupiahInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("id-ID");
}

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  return digits === "" ? NaN : Number(digits);
}

export function KartuJamKerjaScreen() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("jam_kerja");
  const { can } = useProduksiActor();
  const canRecordKjk = can("record_kartu_jam_kerja");
  const router = useRouter();
  const [data, setData] = useState<KartuData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let aktif = true;
    denganBatasMuat(muatKartuData()).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setData(hasil.data);
      else setError(hasil.message);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, [retryCount]);

  const handleRetry = () => {
    setError(null);
    setData(null);
    setRetryCount((count) => count + 1);
    router.refresh();
  };

  const kjkList = data?.kjk ?? [];
  const hppList = data?.hpp ?? [];
  const tabelKjk = useTableState(kjkList, {
    columns: kolomKjk,
    emptyMessage: "Belum ada kartu jam kerja yang dicatat.",
  });
  const tabelHpp = useTableState(hppList, {
    columns: kolomHpp,
    emptyMessage: "Belum ada perhitungan HPP yang tersedia.",
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formSpk, setFormSpk] = useState("");
  const [formKaryawan, setFormKaryawan] = useState("");
  const [formTanggal, setFormTanggal] = useState("");
  const [formJamReguler, setFormJamReguler] = useState("");
  const [formJamLembur, setFormJamLembur] = useState("");
  const [formTarif, setFormTarif] = useState("");
  const [formKegiatan, setFormKegiatan] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formFieldErrors, setFormFieldErrors] = useState<
    Partial<Record<"wo_id" | "karyawan_id" | "tanggal" | "jam_kerja" | "tarif_per_jam", string>>
  >({});
  const titleId = useId();
  const descriptionId = useId();

  const [selectedKartuIds, setSelectedKartuIds] = useState<string[]>([]);
  const [biayaNotifikasi, setBiayaNotifikasi] = useState<{ type: "error" | "success" | "warning"; message: string } | null>(null);
  const bisaBebankan = can("post_final_hpp");

  const dismissModal = () => {
    if (!isModalOpen) return;
    setIsModalOpen(false);
    setFormError(null);
    setFormFieldErrors({});
  };

  const bebankanTkl = () => {
    if (selectedKartuIds.length === 0) {
      setBiayaNotifikasi({ type: "error", message: "Pilih minimal satu kartu jam kerja." });
      return;
    }
    const woId = kjkList.find((item) => item.id === selectedKartuIds[0])?.woId;
    if (!woId) return;
    const formData = new FormData();
    formData.set("wo_id", woId);
    selectedKartuIds.forEach((id) => formData.append("kartu_ids", id));
    formData.set("tanggal", new Date().toISOString());
    startTransition(async () => {
      const jumlahKartu = selectedKartuIds.length;
      const hasil = await bebankanTklKeSpk(formData);
      setBiayaNotifikasi({
        type: hasil.ok ? "success" : "error",
        message: hasil.ok ? `TKL ${jumlahKartu} kartu dibebankan ke WIP.` : hasil.message,
      });
      if (!hasil.ok) return;
      setSelectedKartuIds([]);
      // Reload so the card status and HPP figures reflect the posting.
      const segar = await denganBatasMuat(muatKartuData()).catch(() => null);
      if (segar?.ok) setData(segar.data);
      else {
        setBiayaNotifikasi({
          type: "warning",
          message: `Pembebanan tersimpan, tetapi daftar tidak dapat dimuat ulang: ${segar && !segar.ok ? segar.message : "waktu pemuatan habis"}`,
        });
      }
    });
  };

  const handleSimpanKjk = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: typeof formFieldErrors = {};
    if (!formSpk) errors.wo_id = "Pilih perintah produksi.";
    if (!formKaryawan) errors.karyawan_id = "Pilih karyawan.";
    if (!formTanggal) errors.tanggal = "Pilih tanggal.";
    const reg = parseJamInput(formJamReguler);
    const lem = formJamLembur.trim() === "" ? 0 : parseJamInput(formJamLembur);
    const tarif = parseRupiahInput(formTarif);

    if (Number.isNaN(reg) || reg < 0 || Number.isNaN(lem) || lem < 0) {
      errors.jam_kerja = "Jam kerja reguler dan lembur harus berupa angka positif.";
    } else if (reg + lem <= 0) {
      errors.jam_kerja = "Total jam kerja harus lebih dari 0 jam.";
    }
    if (Number.isNaN(tarif) || tarif < 0) {
      errors.tarif_per_jam = "Tarif per jam wajib diisi dengan angka yang valid.";
    }
    setFormFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError("Lengkapi isian yang ditandai sebelum menyimpan.");
      return;
    }

    const formData = new FormData();
    formData.set("wo_id", formSpk);
    formData.set("karyawan_id", formKaryawan);
    formData.set("tanggal", formTanggal);
    formData.set("jam_kerja", String(reg + lem));
    formData.set("tarif_per_jam", String(tarif));
    formData.set("keterangan", formKegiatan);

    startTransition(async () => {
      const hasil = await catatJamKerja(formData);
      if (!hasil.ok) {
        setFormError(hasil.message);
        return;
      }
      const segar = await denganBatasMuat(muatKartuData()).catch(() => null);
      if (segar?.ok) {
        setData(segar.data);
      } else {
        setBiayaNotifikasi({
          type: "warning",
          message: `Catatan tersimpan, tetapi daftar tidak dapat dimuat ulang: ${segar && !segar.ok ? segar.message : "waktu pemuatan habis"}`,
        });
      }
      setIsModalOpen(false);
      setFormError(null);
    });
  };


  const totalJamKeseluruhan = kjkList.reduce((acc, c) => acc + c.totalJam, 0);
  const totalTklKeseluruhan = kjkList.reduce((acc, c) => acc + c.totalTkl, 0);

  if (error) {
    return (
      <div className={CENTERED_PAGE_CLASS}>
        <ErrorState
          judul="Data biaya produksi tidak dapat dimuat."
          teks={error}
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={CENTERED_PAGE_CLASS}>
        <LoadingState judul="Memuat kartu jam kerja..." variant="inline" />
      </div>
    );
  }
  const kjkSelectable = bisaBebankan
    ? {
        selectedKeys: selectedKartuIds,
        onSelectionChange: (keys: readonly string[]) =>
          setSelectedKartuIds(keys.map(String)),
        labelForRow: (row: KartuJamKerjaItem) =>
          `Pilih kartu ${row.nomorSpk} · ${row.namaKaryawan}`,
      }
    : undefined;
  const kjkSortDescriptor = tabelKjk.sort
    ? { column: tabelKjk.sort.columnId, direction: tabelKjk.sort.direction }
    : null;
  const hppSortDescriptor = tabelHpp.sort
    ? { column: tabelHpp.sort.columnId, direction: tabelHpp.sort.direction }
    : null;
  const kjkColumnCount = kolomKjk.length + (kjkSelectable ? 1 : 0);
  const kjkShowStateRow = tabelKjk.visibleRows.length === 0;
  const hppShowStateRow = tabelHpp.visibleRows.length === 0;

  return (
    <div className={CENTERED_PAGE_CLASS}>
      <PageHeader
        description="Pencatatan kartu jam kerja tenaga kerja langsung (TKL) per SPK dan perhitungan HPP produk selesai menggunakan rumus mengikat (Bahan + TKL + Overhead + Rework − Reject abnormal)."
        title="Biaya produksi & HPP"
        variant="page"
      />

      <Notice
        className="mt-5"
        title={
          data.tarifOverheadPerDlh === null
            ? "Tarif overhead belum ditetapkan"
            : `Tarif Overhead Predeterminasi: ${formatRupiah(rupiahCents(data.tarifOverheadPerDlh))} / DLH`
        }
        tone="warning"
        variant="card"
      >
        <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
          Pembebanan TKL dan overhead otomatis dialokasikan ke akun WIP (Barang
          Dalam Proses) saat hasil dicatat. Jurnal HPP final diposting oleh
          Accounting saat SPK selesai.
        </p>
      </Notice>

      {biayaNotifikasi ? <Notice className="mt-3" tone={biayaNotifikasi.type} variant="card">{biayaNotifikasi.message}</Notice> : null}
      {bisaBebankan && activeTab === "jam_kerja" && kjkList.length > 0 && (
        <section className={CARD_CLASS}>
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">Bebankan TKL ke WIP</h2>
          <Form
            className="mt-3 flex flex-wrap gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              bebankanTkl();
            }}
          >
            <p className="w-full text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              Pilih kartu pada tabel di bawah, lalu bebankan TKL terpilih ke WIP.
            </p>
            <Button
              className="self-end"
              pending={pending}
              type="submit"
            >
              Bebankan TKL terpilih
            </Button>
          </Form>
        </section>
      )}

      {/* Action Bar & Tab Switcher */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          getPanelId={(key) => `kjk-panel-${key}`}
          getTabId={(key) => `kjk-tab-${key}`}
          items={[
            {
              key: "jam_kerja",
              label: `Kartu Jam Kerja TKL (${kjkList.length})`,
            },
            {
              key: "kalkulasi_hpp",
              label: `Kalkulasi HPP Perintah (${hppList.length})`,
            },
          ]}
          label="Tampilan kartu jam kerja"
          onValueChange={(key) => setActiveTab(key as ActiveTab)}
          value={activeTab}
        />

        {activeTab === "jam_kerja" && canRecordKjk ? (
          <Button
            onClick={() => setIsModalOpen(true)}
            type="button"
          >
            + Catat jam kerja
          </Button>
        ) : null}
      </div>

      {/* TAB 1: KARTU JAM KERJA */}
        <TableCard.Root
          aria-labelledby="kjk-tab-jam_kerja"
          className="mt-4"
          hidden={activeTab !== "jam_kerja"}
          id="kjk-panel-jam_kerja"
          role="tabpanel"
          size="sm"
        >
          <TableCard.Header
            contentTrailing={
              <div className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                Total jam:{" "}
                <span className="font-semibold text-[color:var(--ink-900)]">
                  {totalJamKeseluruhan} jam
                </span>{" "}
                · Akumulasi TKL:{" "}
                <span className="font-semibold text-[color:var(--ink-900)]">
                  {formatRupiah(rupiahCents(totalTklKeseluruhan))}
                </span>
              </div>
            }
            title="Daftar kartu jam kerja per perintah produksi"
          />

          <Table
            aria-label="Daftar kartu jam kerja per perintah produksi"
            onSelectionChange={
              kjkSelectable
                ? (keys) =>
                    kjkSelectable.onSelectionChange(
                      keys === "all"
                        ? tabelKjk.visibleRows.map((row) => row.id)
                        : Array.from(keys, String),
                    )
                : undefined
            }
            selectedKeys={
              kjkSelectable ? new Set(kjkSelectable.selectedKeys) : undefined
            }
            selectionMode={kjkSelectable ? "multiple" : undefined}
            size="sm"
            sortDescriptor={kjkSortDescriptor}
            onSortChange={(next) =>
              tabelKjk.setSort({
                columnId: String(next.column),
                direction: next.direction,
              })
            }
          >
            <caption className="sr-only">
              Daftar kartu jam kerja per perintah produksi
            </caption>
            <Table.Header selectAllLabel="Pilih semua baris pada halaman ini">
              {kolomKjk.map((column) => (
                <Table.Head
                  key={column.id}
                  id={column.id}
                  label={column.header}
                  allowsSorting={Boolean(column.sortValue)}
                  align={column.align}
                  sortLabel={`Urutkan ${column.header} ${
                    tabelKjk.sort?.columnId === column.id &&
                    tabelKjk.sort.direction === "ascending"
                      ? "menurun"
                      : "menaik"
                  }`}
                />
              ))}
            </Table.Header>
            <Table.Body>
              {tabelKjk.visibleRows.length === 0 ? (
                <TableEmptyState
                  colSpan={kjkColumnCount}
                  description={
                    canRecordKjk
                      ? "Klik '+ Catat jam kerja' di kanan atas untuk mencatat jam TKL pertama."
                      : undefined
                  }
                  message="Belum ada kartu jam kerja yang dicatat."
                />
              ) : (
                tabelKjk.visibleRows.map((row) => (
                  <Table.Row
                    key={String(row.id)}
                    id={row.id}
                    selectionLabel={kjkSelectable?.labelForRow?.(row)}
                  >
                    {kolomKjk.map((column) => (
                      <Table.Cell key={column.id} align={column.align}>
                        {column.render(row)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
          {!kjkShowStateRow && tabelKjk.totalItems > 0 ? (
            <TablePagination
              labels={paginationLabels}
              onPageChange={tabelKjk.onPageChange}
              page={tabelKjk.page}
              pageSize={tabelKjk.pageSize}
              totalItems={tabelKjk.totalItems}
            />
          ) : null}
        </TableCard.Root>

      {/* TAB 2: KALKULASI HPP */}
        <TableCard.Root
          aria-labelledby="kjk-tab-kalkulasi_hpp"
          className="mt-4"
          hidden={activeTab !== "kalkulasi_hpp"}
          id="kjk-panel-kalkulasi_hpp"
          role="tabpanel"
          size="sm"
        >
          <TableCard.Header title="Ringkasan HPP & biaya per perintah produksi" />

          <Table
            aria-label="Ringkasan HPP dan biaya per perintah produksi"
            onSortChange={(next) =>
              tabelHpp.setSort({
                columnId: String(next.column),
                direction: next.direction,
              })
            }
            size="sm"
            sortDescriptor={hppSortDescriptor}
          >
            <caption className="sr-only">
              Ringkasan HPP dan biaya per perintah produksi
            </caption>
            <Table.Header selectAllLabel="Pilih semua baris pada halaman ini">
              {kolomHpp.map((column) => (
                <Table.Head
                  key={column.id}
                  id={column.id}
                  label={column.header}
                  allowsSorting={Boolean(column.sortValue)}
                  align={column.align}
                  sortLabel={`Urutkan ${column.header} ${
                    tabelHpp.sort?.columnId === column.id &&
                    tabelHpp.sort.direction === "ascending"
                      ? "menurun"
                      : "menaik"
                  }`}
                />
              ))}
            </Table.Header>
            <Table.Body>
              {tabelHpp.visibleRows.length === 0 ? (
                <TableEmptyState
                  colSpan={kolomHpp.length}
                  message="Belum ada perhitungan HPP yang tersedia."
                />
              ) : (
                tabelHpp.visibleRows.map((row) => (
                  <Table.Row key={String(row.nomorSpk)} id={row.nomorSpk}>
                    {kolomHpp.map((column) => (
                      <Table.Cell key={column.id} align={column.align}>
                        {column.render(row)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
          {!hppShowStateRow && tabelHpp.totalItems > 0 ? (
            <TablePagination
              labels={paginationLabels}
              onPageChange={tabelHpp.onPageChange}
              page={tabelHpp.page}
              pageSize={tabelHpp.pageSize}
              totalItems={tabelHpp.totalItems}
            />
          ) : null}
        </TableCard.Root>

      {/* MODAL TAMBAH JAM KERJA */}
      {/* P1-UNMAPPABLE: min(500px, 100vw - space-8) has no exact token:
          --dialog-confirm-width is 480px and --dialog-form-width is 640px;
          substituting either would change the modal width. Token decision. */}
      <Dialog
        onOpenChange={(open) => {
          if (!open) dismissModal();
        }}
        open={isModalOpen}
      >
        <DialogPopup
          aria-describedby={descriptionId}
          aria-labelledby={titleId}
          className="max-h-[calc(100vh-var(--space-8))] max-w-[500px] overflow-auto rounded-[var(--radius-lg)] p-0"
          showCloseButton={false}
        >
          <Form
            className="grid gap-[var(--space-4)] p-[var(--space-5)]"
            onSubmit={handleSimpanKjk}
          >
            <header className="flex items-start justify-between gap-[var(--space-3)]">
              <div>
                <h2 className="text-[length:var(--font-size-section)] font-semibold" id={titleId}>
                  Catat Jam Kerja Tenaga Kerja Langsung (TKL)
                </h2>
                <p
                  className="mt-1 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]"
                  id={descriptionId}
                >
                  Data jam kerja akan dibebankan ke biaya WIP perintah produksi.
                </p>
              </div>
              <Button
                aria-label="Tutup dialog"
                onClick={dismissModal}
                size="icon"
                type="button"
                variant="ghost"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </header>

            {formError && (
              <Notice tone="error" variant="plain">
                {formError}
              </Notice>
            )}

            <FormField error={formFieldErrors.wo_id} label="Nomor SPK" name="wo_id" required>
              <Select
                items={data.spkOptions.map((item) => ({
                  id: item.woId,
                  label: `${item.nomorSpk} (${item.produkNama})`,
                }))}
                onSelectionChange={(key) => setFormSpk(key == null ? "" : String(key))}
                placeholder="Pilih perintah produksi..."
                selectedKey={formSpk || null}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField error={formFieldErrors.karyawan_id} label="Nama Karyawan" name="karyawan_id" required>
                <Select
                  items={data.karyawanOptions.map((item) => ({ id: item.id, label: item.nama }))}
                  onSelectionChange={(key) => setFormKaryawan(key == null ? "" : String(key))}
                  placeholder="Pilih karyawan..."
                  selectedKey={formKaryawan || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>
              <FormField label="NIK / ID Karyawan" name="nik">
                <Input
                  readOnly
                  type="text"
                  value={
                    data.karyawanOptions.find((item) => item.id === formKaryawan)
                      ?.nik ?? "—"
                  }
                />
              </FormField>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <FormField error={formFieldErrors.tanggal} label="Tanggal" name="tanggal" required>
                <DatePickerField
                  onChange={(iso) => setFormTanggal(iso ?? "")}
                  timeZone="Asia/Jakarta"
                  value={formTanggal || null}
                />
              </FormField>
              <FormField error={formFieldErrors.jam_kerja} label="Jam Reguler" name="jam_kerja_reguler" required>
                <Input
                  inputClassName="tabular-nums"
                  inputMode="decimal"
                  onChange={(e) => setFormJamReguler(sanitizeJamInput(e.target.value))}
                  placeholder="0"
                  type="text"
                  value={formJamReguler}
                />
              </FormField>
              <FormField label="Jam Lembur" name="jam_lembur">
                <Input
                  inputClassName="tabular-nums"
                  inputMode="decimal"
                  onChange={(e) => setFormJamLembur(sanitizeJamInput(e.target.value))}
                  placeholder="0"
                  type="text"
                  value={formJamLembur}
                />
              </FormField>
            </div>

            <FormField error={formFieldErrors.tarif_per_jam} label="Tarif per jam" name="tarif_per_jam" required>
              <Input
                inputClassName="tabular-nums"
                inputMode="numeric"
                onChange={(e) => setFormTarif(formatRupiahInput(e.target.value))}
                placeholder="50.000"
                prefix={
                  <span className="pl-[12px] text-[length:14px] font-medium select-none">
                    Rp
                  </span>
                }
                type="text"
                value={formTarif}
              />
            </FormField>

            <FormField label="Kegiatan / Mesin" name="keterangan">
              <Input
                onChange={(e) => setFormKegiatan(e.target.value)}
                placeholder="Contoh: Operator Mesin Las 1"
                type="text"
                value={formKegiatan}
              />
            </FormField>

            <footer className="mt-1 flex justify-end gap-2">
              <button
                className={buttonVariants({ size: "sm", variant: "outline" })}
                onClick={dismissModal}
                type="button"
              >
                Batal
              </button>
              <Button pending={pending} type="submit">
                Simpan Catatan
              </Button>
            </footer>
          </Form>
        </DialogPopup>
      </Dialog>
    </div>
  );
}
