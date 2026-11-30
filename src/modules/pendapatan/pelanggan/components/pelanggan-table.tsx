"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { LoadingState } from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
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
  terpilihId?: string;
  canManage: boolean;
  errorMessage?: string;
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
    startTransition(() => {
      router.push(`${PATH_PELANGGAN}?${params.toString()}`);
    });
  }

  return (
    <TableCard.Root>
      <TableCard.Header
        badge={`${items.length} pelanggan`}
        contentTrailing={
          <div className="flex w-full flex-wrap items-center gap-[var(--space-3)] md:w-auto">
            <div className="w-full md:w-[var(--dialog-form-width)]">
              <Input
                aria-label="Cari pelanggan berdasarkan nama"
                defaultValue={queryCari}
                onChange={(event) => handleSearch(event.target.value)}
                placeholder="Cari pelanggan berdasarkan nama..."
                size="sm"
                type="search"
              />
            </div>
            {canManage ? (
              <Button
                render={<Link href={`${PATH_PELANGGAN}?mode=new`} />}
                size="sm"
                variant="default"
              >
                Tambah pelanggan
              </Button>
            ) : null}
          </div>
        }
        description={`Total ${items.length} pelanggan terdaftar`}
        title="Daftar pelanggan"
      />

      {isPending ? (
        <LoadingState judul="Mencari pelanggan..." variant="inline" />
      ) : null}

      <Table aria-label="Daftar pelanggan">
        <caption className="sr-only">Daftar pelanggan</caption>
        <Table.Header>
          <Table.Head id="kode" label="Kode" />
          <Table.Head id="nama" label="Nama pelanggan" />
          <Table.Head id="termin" label="Termin" />
          <Table.Head id="batas" label="Batas kredit" />
          <Table.Head id="status" label="Status" />
          <Table.Head id="aksi" label="Aksi" />
        </Table.Header>
        <Table.Body>
          {errorMessage ? (
            <TableErrorState
              colSpan={6}
              message={errorMessage}
              onRetry={() => router.refresh()}
              retryLabel="Coba lagi"
            />
          ) : items.length === 0 ? (
            <TableEmptyState
              colSpan={6}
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
                  className={isSelected ? "bg-[var(--bg-subtle)]" : undefined}
                  id={pelanggan.id}
                  key={pelanggan.id}
                >
                  <Table.Cell>
                    <span className="font-medium">{pelanggan.kodePelanggan}</span>
                  </Table.Cell>
                  <Table.Cell>{pelanggan.nama}</Table.Cell>
                  <Table.Cell>{formatTermin(pelanggan.terminHari)}</Table.Cell>
                  <Table.Cell>
                    <span className="tabular-nums">
                      {formatRupiah(pelanggan.batasKredit)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusLabel status={pelanggan.status} />
                  </Table.Cell>
                  <Table.Cell>
                    <Button
                      render={
                        <Link
                          href={`${PATH_PELANGGAN}?pelanggan=${pelanggan.id}${
                            queryCari ? `&q=${encodeURIComponent(queryCari)}` : ""
                          }`}
                        />
                      }
                      size="sm"
                      variant="link"
                    >
                      Pilih
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  </Table.Cell>
                </Table.Row>
              );
            })
          )}
        </Table.Body>
      </Table>
    </TableCard.Root>
  );
}
