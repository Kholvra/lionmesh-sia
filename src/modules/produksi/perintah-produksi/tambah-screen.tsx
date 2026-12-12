"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";
import { PAGE_CLASS } from "@/components/ui/page-classes";
import { buatSpk } from "@/modules/produksi/actions";
import type { BomItem } from "@/modules/produksi/bom-produk/types";
import { muatSpkForm, muatStokBahan } from "@/modules/produksi/queries";
import {
  formSpkDapatDitampilkan,
  hitungKebutuhanBahanPratinjau,
  parseLembar,
} from "./form-state";
import type { SpkFormData } from "./types";

function labelProduk(bom: BomItem): string {
  return `${bom.produkNama} · ${bom.produkKode}`;
}

function labelVersi(bom: BomItem): string {
  return `v${bom.versiNumber} · berlaku sejak ${bom.berlakuDari}`;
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

const PAGINASI = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

interface FormErrors {
  produk?: string;
  jumlah?: string;
  gudang?: string;
  mulai?: string;
  selesai?: string;
}

export function TambahPerintahProduksiScreen() {
  const router = useRouter();
  const [data, setData] = useState<SpkFormData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [stokTon, setStokTon] = useState<number | null>(null);
  const [stokError, setStokError] = useState<string | null>(null);
  const [stokRetry, setStokRetry] = useState(0);
  const [pending, startTransition] = useTransition();

  const [selectedProdukLabel, setSelectedProdukLabel] = useState("");
  const [selectedBomId, setSelectedBomId] = useState("");
  const [jumlahInput, setJumlahInput] = useState("");
  const [selectedGudang, setSelectedGudang] = useState("");
  const [mulaiISO, setMulaiISO] = useState("");
  const [selesaiISO, setSelesaiISO] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});

  useEffect(() => {
    let aktif = true;
    denganBatasMuat(muatSpkForm()).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) {
        setError(hasil.message);
        return;
      }
      setData(hasil.data);
      const bomAwal = hasil.data.bomList[0] ?? null;
      setSelectedProdukLabel(bomAwal ? labelProduk(bomAwal) : "");
      setSelectedBomId(bomAwal?.id ?? "");
      setSelectedGudang(hasil.data.gudangOptions[0]?.id ?? "");
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, []);

  const produkOptions = useMemo(
    () => (data?.bomList ?? []).map((b) => labelProduk(b)),
    [data],
  );
  const activeBom = useMemo(
    () => (data?.bomList ?? []).find((b) => b.id === selectedBomId) ?? null,
    [data, selectedBomId],
  );
  const versiOptions = useMemo(
    () =>
      (data?.bomList ?? [])
        .filter((bom) => labelProduk(bom) === selectedProdukLabel)
        .map((bom) => labelVersi(bom)),
    [data, selectedProdukLabel],
  );

  useEffect(() => {
    if (!activeBom || !selectedGudang) return;
    let aktif = true;
    denganBatasMuat(muatStokBahan(activeBom.komponenProdukId, selectedGudang)).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) {
        setStokTon(hasil.data);
        setStokError(null);
      } else {
        setStokTon(null);
        setStokError(hasil.message);
      }
    }).catch(() => {
      if (aktif) {
        setStokTon(null);
        setStokError("Gagal memuat stok. Silakan coba lagi.");
      }
    });
    return () => {
      aktif = false;
    };
  }, [activeBom, selectedGudang, stokRetry]);

  const versiBomLabel = activeBom ? labelVersi(activeBom) : "Tidak ada versi BOM berlaku";
  const kebutuhanKalkulasi = useMemo(
    () => hitungKebutuhanBahanPratinjau(jumlahInput, activeBom, stokTon),
    [jumlahInput, activeBom, stokTon],
  );

  const kebutuhanBahanRows = useMemo<KebutuhanBahanBaris[]>(
    () =>
      activeBom && kebutuhanKalkulasi
        ? [
            {
              id: activeBom.id,
              bahan: `${activeBom.komponenNama} · ${activeBom.komponenKode}`,
              perLembar: kebutuhanKalkulasi.perLembarText,
              total: kebutuhanKalkulasi.totalTonText,
              tersedia: kebutuhanKalkulasi.tersediaTonText,
            },
          ]
        : [],
    [activeBom, kebutuhanKalkulasi],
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


  const handleSimpan = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};

    if (!activeBom) {
      nextErrors.produk = "Produk harus memiliki versi BOM yang berlaku.";
    }

    const qty = parseLembar(jumlahInput);
    if (Number.isNaN(qty) || qty <= 0) {
      nextErrors.jumlah = "Jumlah produksi harus lebih dari 0 lembar.";
    }

    if (!selectedGudang) {
      nextErrors.gudang = "Gudang wajib dipilih.";
    }

    if (!mulaiISO) {
      nextErrors.mulai = "Tanggal mulai wajib diisi.";
    }

    if (!selesaiISO) {
      nextErrors.selesai = "Tanggal selesai wajib diisi.";
    } else if (mulaiISO && selesaiISO < mulaiISO) {
      nextErrors.selesai = "Tanggal selesai tidak boleh sebelum tanggal mulai SPK.";
    }

    if (Object.keys(nextErrors).length > 0 || !activeBom) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    const formData = new FormData();
    formData.set("produk_id", activeBom.produkId);
    formData.set("bom_versi_id", activeBom.id);
    formData.set("gudang_id", selectedGudang);
    formData.set("tanggal_perintah", mulaiISO);
    formData.set("tgl_target_selesai", selesaiISO);
    formData.set("target_qty", String(qty));

    startTransition(async () => {
      const hasil = await buatSpk(formData);
      if (!hasil.ok) {
        setServerError(hasil.message);
        return;
      }
      router.push(
        `/produksi/perintah-produksi/${hasil.data.dokumen.nomor.toLowerCase()}?saved=1`,
      );
    });
  };

  const errorMessages = [
    ...Object.values(fieldErrors).filter(Boolean),
    ...(serverError ? [serverError] : []),
  ] as string[];
  const hasErrors = errorMessages.length > 0;

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Tambah perintah produksi"]} title="Tambah perintah produksi" variant="page" />
        <ErrorState judul="Data BOM tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Tambah perintah produksi"]} title="Tambah perintah produksi" variant="page" />
        <LoadingState judul="Memuat formulir..." variant="inline" />
      </div>
    );
  }

  if (!formSpkDapatDitampilkan(data.bomList)) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader
          breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Tambah perintah produksi"]}
          title="Tambah perintah produksi"
          variant="page"
        />
        <EmptyState
          judul="Belum ada versi BOM yang berlaku untuk dibuatkan perintah produksi."
          variant="inline"
        />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Tambah perintah produksi"]}
        title="Tambah perintah produksi"
        variant="page"
      />

      {stokError && (
        <ErrorState judul="Stok bahan tidak dapat dimuat." teks={stokError}
          onRetry={() => setStokRetry((value) => value + 1)} variant="compact" />
      )}

      {hasErrors && (
        <Notice className="mt-[var(--space-3)]" tone="error" variant="card">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[length:var(--font-size-caption)]">
            <p className="font-semibold">
              Perintah produksi belum bisa disimpan:
            </p>
            <p>{errorMessages.join(" • ")}</p>
          </div>
        </Notice>
      )}

      <Form className="mt-3" onSubmit={handleSimpan}>
        {/* One card: form fields, material preview, and actions. */}
        <div className="shadow-card overflow-hidden rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)]">
          <section className="px-5 py-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
                Data perintah produksi
              </h2>
              <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-danger-text)]">* Wajib diisi.</span>
            </div>

            <div className="mt-[var(--space-3)] grid grid-cols-1 gap-x-5 gap-y-[var(--space-3)] md:grid-cols-2">
              {/* Baris 1 Kiri: Produk * */}
              <FormField error={fieldErrors.produk} label="Produk" name="produk" required>
                <Select
                  items={produkOptions.map((label) => ({ id: label, label }))}
                  onSelectionChange={(key) => {
                    const nilai = key == null ? "" : String(key);
                    setSelectedProdukLabel(nilai);
                    setSelectedBomId(
                      data.bomList.find((bom) => labelProduk(bom) === nilai)?.id ?? "",
                    );
                    if (fieldErrors.produk) {
                      setFieldErrors((prev) => ({ ...prev, produk: undefined }));
                    }
                  }}
                  placeholder="Pilih produk..."
                  selectedKey={selectedProdukLabel || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>

              {/* Baris 1 Kanan: Jumlah * */}
              <FormField error={fieldErrors.jumlah} label="Jumlah" name="jumlah" required>
                <Input
                  inputMode="numeric"
                  onChange={(e) => {
                    setJumlahInput(e.target.value);
                    if (fieldErrors.jumlah) {
                      setFieldErrors((prev) => ({ ...prev, jumlah: undefined }));
                    }
                  }}
                  placeholder="Contoh: 120"
                  trailingAdornment={<span aria-hidden="true">lembar</span>}
                  type="text"
                  value={jumlahInput}
                />
              </FormField>

              {/* Baris 2 Kiri: Versi BOM * */}
              <FormField label="Versi BOM" name="versiBom" required>
                <Select
                  items={versiOptions.map((label) => ({ id: label, label }))}
                  onSelectionChange={(key) => {
                    const versiTerpilih = data.bomList.find(
                      (bom) =>
                        labelProduk(bom) === selectedProdukLabel &&
                        labelVersi(bom) === (key == null ? "" : String(key)),
                    );
                    if (versiTerpilih) setSelectedBomId(versiTerpilih.id);
                  }}
                  placeholder="Pilih versi BOM"
                  selectedKey={versiBomLabel || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>

              {/* Baris 2 Kanan: Gudang * */}
              <FormField error={fieldErrors.gudang} label="Gudang" name="gudang" required>
                <Select
                  items={data.gudangOptions.map((item) => ({ id: item.nama, label: item.nama }))}
                  onSelectionChange={(key) => {
                    const gudang = data.gudangOptions.find(
                      (item) => item.nama === (key == null ? "" : String(key)),
                    );
                    if (gudang) setSelectedGudang(gudang.id);
                    if (fieldErrors.gudang) {
                      setFieldErrors((prev) => ({ ...prev, gudang: undefined }));
                    }
                  }}
                  placeholder="Pilih gudang..."
                  selectedKey={data.gudangOptions.find((item) => item.id === selectedGudang)?.nama ?? null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>

              {/* Baris 3 Kiri: Mulai * */}
              <FormField error={fieldErrors.mulai} label="Mulai" name="mulai" required>
                <DatePickerField
                  onChange={(iso) => {
                    setMulaiISO(iso ?? "");
                    if (fieldErrors.mulai) {
                      setFieldErrors((prev) => ({ ...prev, mulai: undefined }));
                    }
                  }}
                  timeZone="Asia/Jakarta"
                  value={mulaiISO || null}
                />
              </FormField>

              {/* Baris 3 Kanan: Selesai * */}
              <FormField error={fieldErrors.selesai} label="Selesai" name="selesai" required>
                <DatePickerField
                  onChange={(iso) => {
                    setSelesaiISO(iso ?? "");
                    if (fieldErrors.selesai) {
                      setFieldErrors((prev) => ({ ...prev, selesai: undefined }));
                    }
                  }}
                  timeZone="Asia/Jakarta"
                  value={selesaiISO || null}
                />
              </FormField>
            </div>
          </section>

          {/* Action Buttons Row */}
          <div className="flex flex-wrap items-center gap-3 border-t border-[color:var(--border-subtle)] px-5 py-3">
            <Button type="submit" busy={pending}>
              Simpan
            </Button>

            <Link
              href="/produksi/perintah-produksi"
              className={buttonVariants({ variant: "outline" })}
            >
              Batal
            </Link>
          </div>

          {/* Material preview belongs to the same card, flush to its edges. */}
          <div className="border-t border-[color:var(--border-subtle)]">
            <TableCard.Root className="rounded-none shadow-none" size="sm">
              <TableCard.Header title="Kebutuhan bahan (otomatis)" />
              <Table
                aria-label={`Kebutuhan bahan otomatis untuk versi BOM ${versiBomLabel}`}
                size="sm"
                sortDescriptor={sortDescriptor}
                onSortChange={(next) =>
                  table.setSort({ columnId: String(next.column), direction: next.direction })
                }
              >
                <caption className="sr-only">
                  {`Kebutuhan bahan otomatis untuk versi BOM ${versiBomLabel}`}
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

        </div>
      </Form>
    </div>
  );
}
