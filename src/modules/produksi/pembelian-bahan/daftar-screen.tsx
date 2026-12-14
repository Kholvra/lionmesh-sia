"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { Notice } from "@/components/ui/alert/notice";
import { Badge } from "@/components/ui/badge/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { PAGE_CLASS } from "@/components/ui/page-classes";
import { STATUS_PERMINTAAN_BAHAN } from "@/modules/produksi/status";
import { muatPrList } from "@/modules/produksi/queries-pembelian-laporan";
import type { PrFilterTab, PurchaseRequestItem } from "./types";

type Kolom<Row> = {
  id: string;
  header: string;
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
};

const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};


function DaftarPermintaanBahanContent() {
  const searchParams = useSearchParams();
  const submittedNomor = searchParams.get("submitted");
  const tabParam = searchParams.get("tab") as PrFilterTab | null;

  const router = useRouter();
  const pathname = usePathname();
  const [prList, setPrList] = useState<PurchaseRequestItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let aktif = true;
    denganBatasMuat(muatPrList()).then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setPrList(hasil.data);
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
    setPrList(null);
    setRetryCount((count) => count + 1);
    router.refresh();
  };

  const [activeTab, setActiveTab] = useState<PrFilterTab>(
    tabParam &&
      ["diperiksa_purchasing", "menunggu_pembelian", "dikeluarkan"].includes(
        tabParam
      )
      ? tabParam
      : "diperiksa_purchasing"
  );

  const justSubmittedItem = useMemo(() => {
    if (!submittedNomor || activeTab !== "diperiksa_purchasing") return null;
    return (
      prList?.find(
        (item) => item.nomorPr.toLowerCase() === submittedNomor.toLowerCase(),
      ) ?? null
    );
  }, [prList, submittedNomor, activeTab]);

  const menungguPembelianItems = useMemo(
    () => (prList ?? []).filter((p) => p.status === "MENUNGGU_PEMBELIAN"),
    [prList],
  );

  useEffect(() => {
    if (!justSubmittedItem) return;
    toast.success(`${justSubmittedItem.nomorPr} diajukan ke Purchasing.`);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("submitted");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [justSubmittedItem, pathname, router, searchParams]);

  const counts = useMemo(() => {
    return {
      diperiksa_purchasing: (prList ?? []).filter(
        (p) => p.status === "DIPERIKSA_PURCHASING",
      ).length,
      menunggu_pembelian: menungguPembelianItems.length,
      dikeluarkan: (prList ?? []).filter((p) => p.status === "DIKELUARKAN").length,
    };
  }, [prList, menungguPembelianItems.length]);

  const filteredList = useMemo(() => {
    if (activeTab === "diperiksa_purchasing") {
      return (prList ?? []).filter((item) => item.status === "DIPERIKSA_PURCHASING");
    }
    if (activeTab === "menunggu_pembelian") {
      return menungguPembelianItems;
    }
    return (prList ?? []).filter((item) => item.status === "DIKELUARKAN");
  }, [prList, activeTab, menungguPembelianItems]);
  const columns = useMemo<Kolom<PurchaseRequestItem>[]>(
    () => [
      {
        id: "permintaan",
        header: "Permintaan",
        sortValue: (row) => row.nomorPr,
        render: (row) => (
          <>
            <p className="text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--ink-900)]">
              {row.nomorPr}
            </p>
            <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
              {row.createdAtShort}
            </p>
          </>
        ),
      },
      {
        id: "perintah",
        header: "Perintah",
        sortValue: (row) => row.nomorSpk ?? "",
        render: (row) => row.nomorSpk ?? "—",
      },
      {
        id: "bahan",
        header: "Bahan",
        sortValue: (row) => row.bahanNama,
        render: (row) => (
          <span className="tabular-nums">
            {row.bahanNama} ·{" "}
            {row.jumlahDimintaTon === null
              ? "Tidak dapat dihitung dalam ton"
              : `${row.jumlahDimintaTon.toLocaleString("id-ID", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })} ton`}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => {
          const option = STATUS_PERMINTAAN_BAHAN.find(
            (item) => item.value === row.status,
          );
          return option ? (
            <Badge color={option.tone} size="sm" type="color">
              {option.label}
            </Badge>
          ) : null;
        },
      },
      {
        id: "aksi",
        header: "Aksi",
        render: (row) => row.nomorSpk && (
          <Button
            className="px-0"
            render={
              <Link
                href={`/produksi/perintah-produksi/${row.nomorSpk.toLowerCase()}`}
              />
            }
            size="sm"
            variant="link"
          >
            <span>Lihat</span>
            <ArrowRight aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
          </Button>
        ),
      },
    ],
    [],
  );
  const tabel = useTableState(filteredList, {
    columns,
    emptyMessage: "Belum ada permintaan bahan pada kategori ini.",
  });
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;
  const showStateRow = tabel.visibleRows.length === 0;

  const menungguPembelianCount = menungguPembelianItems.length;
  const totalMenungguTon = menungguPembelianItems.reduce<number | null>(
    (total, item) =>
      total === null || item.jumlahDimintaTon === null
        ? null
        : total + item.jumlahDimintaTon,
    0,
  );

  const tabs: { key: PrFilterTab; label: string }[] = [
    {
      key: "diperiksa_purchasing",
      label: `Diperiksa Purchasing (${counts.diperiksa_purchasing})`,
    },
    {
      key: "menunggu_pembelian",
      label: `Menunggu pembelian (${counts.menunggu_pembelian})`,
    },
    {
      key: "dikeluarkan",
      label: `Dikeluarkan (${counts.dikeluarkan})`,
    },
  ];


  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <ErrorState
          judul="Daftar permintaan tidak dapat dimuat."
          teks={error}
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  if (!prList) {
    return (
      <div className={PAGE_CLASS}>
        <LoadingState judul="Memuat daftar permintaan..." variant="inline" />
      </div>
    );
  }
  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        description="Permintaan bahan per perintah produksi, dari pemeriksaan Purchasing sampai pengeluaran gudang."
        title="Permintaan bahan"
        variant="page"
      />

      {/* Banner & Stepper saat tab Menunggu pembelian aktif */}
      {activeTab === "menunggu_pembelian" && menungguPembelianCount > 0 && (
        <>
          <Notice
            title={`${menungguPembelianCount} permintaan menunggu pembelian`}
            tone="warning"
            variant="card"
          >
            <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
              {totalMenungguTon === null
                ? "Total ton tidak tersedia karena ada satuan yang tidak dapat dikonversi."
                : `Total ${totalMenungguTon.toLocaleString("id-ID", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })} ton dari ${menungguPembelianCount} permintaan menunggu proses pembelian.`}{" "}
              Gudang mengeluarkan bahan setelah wire rod diterima dan lolos QC;
              status SPK lalu menjadi Bahan siap.
            </p>
          </Notice>

          <SpkStepper activeStep={2} />
        </>
      )}

      {/* Card Permintaan Saya */}
      <TableCard.Root className="mt-4" size="sm">
        <TableCard.Header
          contentTrailing={
            <>
              {/* Segmented Filter Tabs */}
              <SegmentedTabs
                items={tabs}
                onValueChange={(key) => setActiveTab(key as PrFilterTab)}
                semantics="filter"
                value={activeTab}
              />
            </>
          }
          title="Daftar permintaan"
        />

          <Table
            aria-label="Permintaan bahan pada kategori terpilih"
            onSortChange={(next) =>
              tabel.setSort({
                columnId: String(next.column),
                direction: next.direction,
              })
            }
            size="sm"
            sortDescriptor={sortDescriptor}
          >
            <caption className="sr-only">
              Permintaan bahan pada kategori terpilih
            </caption>
            <Table.Header>
              {columns.map((column) => (
                <Table.Head
                  align={column.align}
                  allowsSorting={Boolean(column.sortValue)}
                  id={column.id}
                  key={column.id}
                  label={column.header}
                  sortLabel={`Urutkan ${column.header} ${
                    tabel.sort?.columnId === column.id &&
                    tabel.sort.direction === "ascending"
                      ? "menurun"
                      : "menaik"
                  }`}
                />
              ))}
            </Table.Header>
            <Table.Body>
              {showStateRow ? (
                <TableEmptyState
                  colSpan={columns.length}
                  message="Belum ada permintaan bahan pada kategori ini."
                />
              ) : (
                tabel.visibleRows.map((item) => (
                  <Table.Row id={item.id} key={item.id}>
                    {columns.map((column) => (
                      <Table.Cell align={column.align} key={column.id}>
                        {column.render(item)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
          {!showStateRow && tabel.totalItems > 0 ? (
            <TablePagination
              labels={PAGINATION_LABELS}
              onPageChange={tabel.onPageChange}
              page={tabel.page}
              pageSize={tabel.pageSize}
              totalItems={tabel.totalItems}
            />
          ) : null}
      </TableCard.Root>
    </div>
  );
}

export function DaftarPembelianBahanScreen() {
  return (
    <Suspense fallback={<LoadingState judul="Memuat daftar permintaan..." variant="inline" />}>
      <DaftarPermintaanBahanContent />
    </Suspense>
  );
}
