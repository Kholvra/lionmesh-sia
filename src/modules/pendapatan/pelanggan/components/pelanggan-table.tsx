"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { LoadingState } from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
} from "@/components/ui/table";
import type { PelangganRingkas } from "@/core/pelanggan";
import { PATH_PELANGGAN } from "../constants";
import {
  formatRupiah,
  formatTermin,
  STATUS_PELANGGAN_OPTIONS,
} from "../format";

type PelangganTableProps = {
  items: PelangganRingkas[];
  total: number;
  halaman: number;
  terpilihId?: string;
  errorMessage?: string;
};

const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

function StatusLabel({ status }: { status: string }) {
  const option = STATUS_PELANGGAN_OPTIONS.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge className="font-semibold" color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

export function PelangganTable({
  items,
  total,
  halaman,
  terpilihId,
  errorMessage,
}: PelangganTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const queryCari = searchParams.get("q") ?? "";

  function handlePage(page: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("halaman", String(page));
    startTransition(() => {
      router.push(`${PATH_PELANGGAN}?${params.toString()}`);
    });
  }

  function handleSelect(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pelanggan", id);
    params.delete("mode");
    startTransition(() => {
      router.push(`${PATH_PELANGGAN}?${params.toString()}`);
    });
  }

  return (
    <TableCard.Root size="sm">
      <TableCard.Header
        badge={`${total} pelanggan`}
        description={`Total ${total} pelanggan terdaftar · Klik baris untuk melihat detail`}
        title="Daftar pelanggan"
      />

      {isPending ? (
        <LoadingState judul="Memuat data pelanggan..." variant="inline" />
      ) : null}

      <Table
        aria-label="Daftar pelanggan"
        selectedKeys={terpilihId ? [terpilihId] : []}
        selectionBehavior="replace"
        selectionMode="single"
      >
        <caption className="sr-only">Daftar pelanggan</caption>
        <Table.Header>
          <Table.Head id="pelanggan" label="Pelanggan" />
          <Table.Head id="termin" label="Termin" />
          <Table.Head id="batas" label="Batas kredit" />
          <Table.Head id="status" label="Status" />
        </Table.Header>
        <Table.Body>
          {errorMessage ? (
            <TableErrorState
              colSpan={4}
              message={errorMessage}
              onRetry={() => router.refresh()}
              retryLabel="Coba lagi"
            />
          ) : items.length === 0 ? (
            <TableEmptyState
              colSpan={4}
              message={
                queryCari
                  ? `Tidak ada pelanggan dengan nama "${queryCari}".`
                  : "Belum ada data pelanggan."
              }
            />
          ) : (
            items.map((pelanggan) => {
              const isSelected = pelanggan.id === terpilihId;
              return (
                <Table.Row
                  className={
                    isSelected
                      ? "cursor-pointer bg-[var(--bg-selected)] hover:bg-[var(--bg-selected)]"
                      : "cursor-pointer"
                  }
                  id={pelanggan.id}
                  key={pelanggan.id}
                  onClick={() => handleSelect(pelanggan.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleSelect(pelanggan.id);
                    }
                  }}
                  tabIndex={0}
                >
                  <Table.Cell>
                    <span className="grid gap-[var(--space-1)]">
                      <span className="font-medium text-[color:var(--text-primary)]">
                        {pelanggan.nama}
                      </span>
                      <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]">
                        {pelanggan.kodePelanggan}
                      </span>
                    </span>
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap tabular-nums">
                    {formatTermin(pelanggan.terminHari)}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap tabular-nums">
                    {formatRupiah(pelanggan.batasKredit)}
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap">
                    <StatusLabel status={pelanggan.status} />
                  </Table.Cell>
                </Table.Row>
              );
            })
          )}
        </Table.Body>
      </Table>
      {total > items.length && items.length > 0 ? (
        <TablePagination
          labels={PAGINASI}
          onPageChange={handlePage}
          page={halaman}
          pageSize={100}
          totalItems={total}
        />
      ) : null}
    </TableCard.Root>
  );
}
