"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { LoadingState } from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  canManage: boolean;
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
  canManage,
  errorMessage,
}: PelangganTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const queryCari = searchParams.get("q") ?? "";

  function handleSearch(term: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (term.trim()) {
      params.set("q", term.trim());
    } else {
      params.delete("q");
    }
    params.delete("halaman");
    startTransition(() => {
      const qs = params.toString();
      router.push(qs ? `${PATH_PELANGGAN}?${qs}` : PATH_PELANGGAN);
    });
  }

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
    <>
      <div className="flex flex-wrap items-end gap-[var(--space-4)]">
        <label className="grid min-w-60 flex-1 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
          Cari pelanggan
          <Input
            aria-label="Cari pelanggan berdasarkan nama"
            defaultValue={queryCari}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder="Cari pelanggan berdasarkan nama..."
            size="sm"
            type="search"
          />
        </label>
        {canManage ? (
          <div className="ml-auto">
            <Link className={buttonVariants()} href={`${PATH_PELANGGAN}?mode=new`}>
              Tambah pelanggan
            </Link>
          </div>
        ) : null}
      </div>

      <TableCard.Root className="mt-[var(--space-4)]" size="sm">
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
            <Table.Head align="right" id="termin" label="Termin" />
            <Table.Head align="right" id="batas" label="Batas kredit" />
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
                    <Table.Cell align="right" className="whitespace-nowrap tabular-nums">
                      {formatTermin(pelanggan.terminHari)}
                    </Table.Cell>
                    <Table.Cell align="right" className="whitespace-nowrap tabular-nums">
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
    </>
  );
}
