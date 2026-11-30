"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PATH_PELANGGAN } from "../constants";

type PelangganToolbarProps = {
  canManage: boolean;
};

export function PelangganToolbar({ canManage }: PelangganToolbarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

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

  return (
    <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
      <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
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

      <div className="flex flex-wrap items-center gap-[var(--space-3)]">
        <Link
          className={buttonVariants({ variant: "outline" })}
          href="/pendapatan/pesanan"
        >
          Pesanan penjualan
        </Link>
        {canManage ? (
          <Link className={buttonVariants()} href={`${PATH_PELANGGAN}?mode=new`}>
            Tambah pelanggan
          </Link>
        ) : null}
      </div>
    </div>
  );
}
