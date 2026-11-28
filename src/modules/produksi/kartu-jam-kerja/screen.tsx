"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Select } from "@/components/ui/select";
import { SubmitButton, submitButtonClassName } from "@/components/ui/submit-button";
import {
  STATUS_KARTU_JAM_KERJA,
  STATUS_POSTING_HPP,
  StatusBadge,
} from "@/components/ui/status-badge";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { formatRupiah } from "@/lib/format/money";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { bebankanTklKeSpk, catatJamKerja } from "@/modules/produksi/actions";
import { muatKartuData } from "@/modules/produksi/queries-lanjutan";
import type { HppSpkSummary, KartuData, KartuJamKerjaItem } from "./types";

type ActiveTab = "jam_kerja" | "kalkulasi_hpp";

const rupiahCents = (nilai: number) => BigInt(Math.round(nilai)) * BigInt(100);

const kolomKjk: DataTableColumn<KartuJamKerjaItem>[] = [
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
    render: (row) => (
      <StatusBadge
        status={row.status}
        statuses={STATUS_KARTU_JAM_KERJA}
        variant="compact"
      />
    ),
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

const kolomHpp: DataTableColumn<HppSpkSummary>[] = [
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
    render: (row) => (
      <StatusBadge
        status={row.statusPostingHpp}
        statuses={STATUS_POSTING_HPP}
        variant="compact"
      />
    ),
  },
  {
    id: "aksi",
    header: "Aksi",
    align: "right",
    render: (row) => (
      <TableActionLink href={`/produksi/biaya-hpp/${row.nomorSpk.toLowerCase()}`}>
        Lihat HPP
      </TableActionLink>
    ),
  },
];

export function KartuJamKerjaScreen() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("jam_kerja");
  const { can, activeRole } = useProduksiActor();
  const canRecordKjk = can("record_kartu_jam_kerja");
  const router = useRouter();
  const [data, setData] = useState<KartuData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let aktif = true;
    muatKartuData().then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setData(hasil.data);
      else setError(hasil.message);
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const [selectedKartuIds, setSelectedKartuIds] = useState<string[]>([]);
  const [biayaNotifikasi, setBiayaNotifikasi] = useState<string | null>(null);
  const bisaBebankan = can("post_final_hpp");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isModalOpen && !dialog.open) {
      previouslyFocused.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!isModalOpen && dialog.open) {
      dialog.close();
      const target = previouslyFocused.current;
      if (target?.isConnected) target.focus();
      previouslyFocused.current = null;
    }
  }, [isModalOpen]);

  const dismissModal = () => {
    if (!isModalOpen) return;
    setIsModalOpen(false);
    setFormError(null);
  };

  const bebankanTkl = () => {
    if (selectedKartuIds.length === 0) {
      setBiayaNotifikasi("Pilih minimal satu kartu jam kerja.");
      return;
    }
    const woId = kjkList.find((item) => item.id === selectedKartuIds[0])?.woId;
    if (!woId) return;
    const formData = new FormData();
    formData.set("wo_id", woId);
    selectedKartuIds.forEach((id) => formData.append("kartu_ids", id));
    formData.set("tanggal", new Date().toISOString());
    startTransition(async () => {
      const hasil = await bebankanTklKeSpk(formData);
      setBiayaNotifikasi(
        hasil.ok ? `TKL ${selectedKartuIds.length} kartu dibebankan ke WIP.` : hasil.message,
      );
      if (hasil.ok) setSelectedKartuIds([]);
    });
  };

  const handleSimpanKjk = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const reg = parseFloat(formJamReguler);
    const lem = formJamLembur.trim() === "" ? 0 : parseFloat(formJamLembur);
    const tarif = parseFloat(formTarif);

    if (Number.isNaN(reg) || reg < 0 || Number.isNaN(lem) || lem < 0) {
      setFormError("Jam kerja reguler dan lembur harus berupa angka positif.");
      return;
    }
    if (reg + lem <= 0) {
      setFormError("Total jam kerja harus lebih dari 0 jam.");
      return;
    }
    if (Number.isNaN(tarif) || tarif < 0) {
      setFormError("Tarif per jam wajib diisi dengan angka yang valid.");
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
      const segar = await muatKartuData();
      if (segar.ok) {
        setData(segar.data);
      } else {
        setBiayaNotifikasi(
          `Catatan tersimpan, tetapi daftar tidak dapat dimuat ulang: ${segar.message}`,
        );
      }
      setIsModalOpen(false);
      setFormError(null);
    });
  };


  const totalJamKeseluruhan = kjkList.reduce((acc, c) => acc + c.totalJam, 0);
  const totalTklKeseluruhan = kjkList.reduce((acc, c) => acc + c.totalTkl, 0);

  if (error) {
    return (
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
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
      <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat kartu jam kerja..." variant="inline" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--layout-content-max)] text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        description="Pencatatan kartu jam kerja tenaga kerja langsung (TKL) per SPK dan perhitungan HPP produk selesai menggunakan rumus mengikat (Bahan + TKL + Overhead + Rework − Reject abnormal)."
        title="Biaya produksi & HPP"
        variant="cycle"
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

      {biayaNotifikasi && <Notice className="mt-3" tone="info" variant="card">{biayaNotifikasi}</Notice>}
      {bisaBebankan && activeTab === "jam_kerja" && kjkList.length > 0 && (
        <section className="shadow-card mt-4 rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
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
            <SubmitButton
              className="self-end"
              pending={pending}
              size="sm"
              type="submit"
            >
              Bebankan TKL terpilih
            </SubmitButton>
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

        {activeTab === "jam_kerja" &&
          (canRecordKjk ? (
            <SubmitButton
              onClick={() => setIsModalOpen(true)}
              size="sm"
              type="button"
            >
              + Catat jam kerja
            </SubmitButton>
          ) : (
            <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--ink-200)] bg-[var(--bg-subtle)] px-3 py-[var(--space-2)] text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
              Pencatatan jam kerja: Wewenang Produksi (Aktor: {activeRole})
            </span>
          ))}
      </div>

      {/* TAB 1: KARTU JAM KERJA */}
        <section
          aria-labelledby="kjk-tab-jam_kerja"
          className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]"
          hidden={activeTab !== "jam_kerja"}
          id="kjk-panel-jam_kerja"
          role="tabpanel"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Daftar kartu jam kerja per perintah produksi
            </h2>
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
          </div>

          <DataTable
            caption="Daftar kartu jam kerja per perintah produksi"
            columns={kolomKjk}
            emptyMessage="Belum ada kartu jam kerja yang dicatat."
            onPageChange={tabelKjk.onPageChange}
            onSortChange={tabelKjk.onSortChange}
            page={tabelKjk.page}
            rowKey={(row) => row.id}
            rows={tabelKjk.visibleRows}
            selectable={
              bisaBebankan
                ? {
                    selectedKeys: selectedKartuIds,
                    onSelectionChange: (keys) => setSelectedKartuIds(keys.map(String)),
                    labelForRow: (row) =>
                      `Pilih kartu ${row.nomorSpk} · ${row.namaKaryawan}`,
                  }
                : undefined
            }
            sort={tabelKjk.sort}
            totalItems={tabelKjk.totalItems}
            variant="compact"
          />
        </section>

      {/* TAB 2: KALKULASI HPP */}
        <section
          aria-labelledby="kjk-tab-kalkulasi_hpp"
          className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]"
          hidden={activeTab !== "kalkulasi_hpp"}
          id="kjk-panel-kalkulasi_hpp"
          role="tabpanel"
        >
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
            Ringkasan HPP & biaya per perintah produksi
          </h2>

          <DataTable
            caption="Ringkasan HPP dan biaya per perintah produksi"
            columns={kolomHpp}
            emptyMessage="Belum ada perhitungan HPP yang tersedia."
            onPageChange={tabelHpp.onPageChange}
            onSortChange={tabelHpp.onSortChange}
            page={tabelHpp.page}
            rowKey={(row) => row.nomorSpk}
            rows={tabelHpp.visibleRows}
            sort={tabelHpp.sort}
            totalItems={tabelHpp.totalItems}
            variant="compact"
          />
        </section>

      {/* MODAL TAMBAH JAM KERJA */}
      {/* P1-UNMAPPABLE: min(500px, 100vw - space-8) has no exact token:
          --dialog-confirm-width is 480px and --dialog-form-width is 640px;
          substituting either would change the modal width. Token decision. */}
      {isModalOpen && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          aria-modal="true"
          className="m-auto max-h-[calc(100vh-var(--space-8))] w-[min(500px,calc(100vw-var(--space-8)))] overflow-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 text-[color:var(--text-primary)] shadow-[var(--shadow-lg)] backdrop:bg-[var(--bg-overlay)]"
          onClick={(event) => {
            if (event.target === dialogRef.current) dismissModal();
          }}
          onCancel={(event) => {
            event.preventDefault();
            dismissModal();
          }}
          onClose={() => {
            if (isModalOpen) dismissModal();
          }}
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
              <button
                aria-label="Tutup dialog"
                className={submitButtonClassName({
                  className: "text-[color:var(--text-muted)]",
                  size: "sm",
                  variant: "secondary",
                })}
                onClick={dismissModal}
                type="button"
              >
                ×
              </button>
            </header>

            {formError && (
              <Notice tone="error" variant="plain">
                {formError}
              </Notice>
            )}

            <FormField label="Nomor SPK" name="wo_id" required>
              <Select
                onChange={(e) => setFormSpk(e.target.value)}
                value={formSpk}
              >
                <option value="">Pilih perintah produksi...</option>
                {data.spkOptions.map((item) => (
                  <option key={item.woId} value={item.woId}>
                    {item.nomorSpk} ({item.produkNama})
                  </option>
                ))}
              </Select>
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Nama Karyawan" name="karyawan_id" required>
                <Select
                  onChange={(e) => setFormKaryawan(e.target.value)}
                  value={formKaryawan}
                >
                  <option value="">Pilih karyawan...</option>
                  {data.karyawanOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nama}
                    </option>
                  ))}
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
              <FormField label="Tanggal" name="tanggal" required>
                <Input
                  onChange={(e) => setFormTanggal(e.target.value)}
                  type="date"
                  value={formTanggal}
                />
              </FormField>
              <FormField label="Jam Reguler" name="jam_kerja_reguler" required>
                <Input
                  min="0"
                  onChange={(e) => setFormJamReguler(e.target.value)}
                  step="0.5"
                  type="number"
                  value={formJamReguler}
                />
              </FormField>
              <FormField label="Jam Lembur" name="jam_lembur">
                <Input
                  min="0"
                  onChange={(e) => setFormJamLembur(e.target.value)}
                  step="0.5"
                  type="number"
                  value={formJamLembur}
                />
              </FormField>
            </div>

            <FormField label="Tarif per jam" name="tarif_per_jam" required>
              <Input
                min="0"
                onChange={(e) => setFormTarif(e.target.value)}
                step="1"
                type="number"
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
                className={submitButtonClassName({ size: "sm", variant: "secondary" })}
                onClick={dismissModal}
                ref={cancelRef}
                type="button"
              >
                Batal
              </button>
              <SubmitButton pending={pending}>Simpan Catatan</SubmitButton>
            </footer>
          </Form>
        </dialog>
      )}
    </div>
  );
}
