"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ErrorState, LoadingState } from "@/components/ui/states";
import {
  STATUS_PERMINTAAN_BAHAN,
  StatusBadge,
} from "@/components/ui/status-badge";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { TableActionLink } from "@/components/ui/table-action-link";
import { useTableState } from "@/components/ui/use-table-state";
import { muatPrList } from "@/modules/produksi/queries-pembelian-laporan";
import type { PrFilterTab, PurchaseRequestItem } from "./types";


function DaftarPermintaanBahanContent() {
  const searchParams = useSearchParams();
  const submittedNomor = searchParams.get("submitted");
  const tabParam = searchParams.get("tab") as PrFilterTab | null;

  const router = useRouter();
  const [prList, setPrList] = useState<PurchaseRequestItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let aktif = true;
    muatPrList().then((hasil) => {
      if (!aktif) return;
      if (hasil.ok) setPrList(hasil.data);
      else setError(hasil.message);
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
  const columns = useMemo<DataTableColumn<PurchaseRequestItem>[]>(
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
        sortValue: (row) => row.nomorSpk,
        render: (row) => row.nomorSpk,
      },
      {
        id: "bahan",
        header: "Bahan",
        sortValue: (row) => row.bahanNama,
        render: (row) => (
          <span className="tabular-nums">
            {row.bahanNama} ·{" "}
            {row.jumlahDimintaTon.toLocaleString("id-ID", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}{" "}
            ton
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
            statuses={STATUS_PERMINTAAN_BAHAN}
            variant="compact"
          />
        ),
      },
      {
        id: "aksi",
        header: "Aksi",
        align: "right",
        render: (row) => (
          <TableActionLink
            href={`/produksi/perintah-produksi/${row.nomorSpk.toLowerCase()}`}
          >
            Lihat
          </TableActionLink>
        ),
      },
    ],
    [],
  );
  const tabel = useTableState(filteredList, {
    columns,
    emptyMessage: "Belum ada permintaan bahan pada kategori ini.",
  });

  const menungguPembelianCount = menungguPembelianItems.length;
  const totalMenungguTon = menungguPembelianItems.reduce(
    (total, item) => total + item.jumlahDimintaTon,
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
      label:
        counts.dikeluarkan > 0
          ? `Dikeluarkan (${counts.dikeluarkan})`
          : "Dikeluarkan",
    },
  ];


  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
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
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat daftar permintaan..." variant="inline" />
      </div>
    );
  }
  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        title="Permintaan bahan"
        variant="cycle"
      />

      {justSubmittedItem && (
        <Notice
          title={`${justSubmittedItem.nomorPr} diajukan ke Purchasing`}
          tone="success"
          variant="card"
        >
          <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)]">
            Purchasing memeriksa, lalu Manajemen menyetujui. Jika ditolak,{" "}
            {justSubmittedItem.nomorSpk} dibatalkan dan perlu SPK baru.
          </p>
        </Notice>
      )}

      {/* Banner & Stepper saat tab Menunggu pembelian aktif */}
      {activeTab === "menunggu_pembelian" && menungguPembelianCount > 0 && (
        <>
          <Notice
            title={`${menungguPembelianCount} permintaan menunggu pembelian`}
            tone="warning"
            variant="card"
          >
            <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
              Total{" "}
              {totalMenungguTon.toLocaleString("id-ID", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{" "}
              ton dari {menungguPembelianCount} permintaan menunggu proses
              pembelian. Gudang mengeluarkan bahan setelah wire rod diterima
              dan lolos QC; status SPK lalu menjadi Bahan siap.
            </p>
          </Notice>

          <SpkStepper activeStep={2} />
        </>
      )}

      {/* Card Permintaan Saya */}
      <section className="shadow-card mt-4 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)] p-[var(--space-5)]">
        <h2 className="text-[length:var(--font-size-section)] leading-none font-semibold text-[color:var(--ink-900)]">
          Permintaan saya
        </h2>

        {/* Segmented Filter Tabs */}
        <SegmentedTabs
          items={tabs}
          onValueChange={(key) => setActiveTab(key as PrFilterTab)}
          semantics="filter"
          value={activeTab}
        />

        <DataTable
          caption="Permintaan bahan pada kategori terpilih"
          columns={columns}
          emptyMessage="Belum ada permintaan bahan pada kategori ini."
          onPageChange={tabel.onPageChange}
          onSortChange={tabel.onSortChange}
          page={tabel.page}
          rowKey={(item) => item.id}
          rows={tabel.visibleRows}
          sort={tabel.sort}
          totalItems={tabel.totalItems}
          variant="compact"
        />
      </section>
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
