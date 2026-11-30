"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { FormField, FormFooter, PanelHeader } from "@/components/ui";
import { Notice } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, TextArea } from "@/components/ui/input";
import { batalkanFakturAction, terbitkanFakturAction } from "../actions";
import { PATH_FAKTUR } from "../constants";
import {
  ACTION_BAR_CLASS,
  ACTION_GROUP_CLASS,
  SECTION_CLASS,
  SUBTLE_PANEL_CLASS,
} from "../ui";

type FakturActionsProps = {
  fakturId: string;
  nomor: string;
  status: string;
  initialNomorFakturPajak: string | null;
  canIssue: boolean;
};

export function FakturActions({
  fakturId,
  nomor,
  status,
  initialNomorFakturPajak,
  canIssue,
}: FakturActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [mode, setMode] = useState<"terbit" | "batal" | null>(null);
  const [nomorPajak, setNomorPajak] = useState(initialNomorFakturPajak ?? "");
  const [alasanBatal, setAlasanBatal] = useState("");

  function handleTerbitkan(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await terbitkanFakturAction(fakturId, nomorPajak);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  function handleBatal(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await batalkanFakturAction(fakturId, alasanBatal);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        setAlasanBatal("");
        router.refresh();
      }
    });
  }

  const showTerbit = canIssue && status === "DRAFT";
  const showBatal =
    canIssue &&
    (status === "DRAFT" ||
      status === "DITERBITKAN" ||
      status === "SEBAGIAN_LUNAS" ||
      status === "LUNAS");

  return (
    <div>
      {errorMsg ? (
        <Notice className="mt-[var(--space-4)]" tone="error">
          {errorMsg}
        </Notice>
      ) : null}

      {successMsg ? (
        <Notice className="mt-[var(--space-4)]" tone="success">
          {successMsg}
        </Notice>
      ) : null}

      {mode === "terbit" ? (
        <section
          aria-label={`Terbitkan faktur ${nomor}`}
          className={`${SUBTLE_PANEL_CLASS} mt-[var(--space-4)]`}
        >
          <PanelHeader
            meta="Nomor faktur pajak wajib diisi sebelum faktur diterbitkan dan diposting ke jurnal (Piutang Usaha Dr, Penjualan Cr, PPN Keluaran Cr)."
            title={`Terbitkan Faktur ${nomor}`}
          />
          <form className={SECTION_CLASS} onSubmit={handleTerbitkan}>
            <FormField label="Nomor Faktur Pajak" name="nomorPajakInput" required>
              <Input
                onChange={(e) => setNomorPajak(e.target.value)}
                placeholder="Masukkan nomor seri faktur pajak"
                required
                type="text"
                value={nomorPajak}
              />
            </FormField>
            <FormFooter
              busy={isPending}
              busyLabel="Menyimpan…"
              cancelLabel="Batal"
              onCancel={() => setMode(null)}
              submitLabel="Terbitkan & Posting Jurnal"
            />
          </form>
        </section>
      ) : null}

      {mode === "batal" ? (
        <section
          aria-label={`Batalkan faktur ${nomor}`}
          className={`${SUBTLE_PANEL_CLASS} mt-[var(--space-4)]`}
        >
          <PanelHeader
            meta={
              status === "DITERBITKAN"
                ? "Pembatalan faktur terbit akan membentuk jurnal pembalik dan melepas surat jalan agar dapat difakturkan ulang."
                : "Tuliskan alasan pembatalan faktur."
            }
            title={`Batalkan Faktur ${nomor}`}
          />
          <form className={SECTION_CLASS} onSubmit={handleBatal}>
            <FormField label="Alasan pembatalan" name="alasanBatal" required>
              <TextArea
                aria-label="Alasan pembatalan"
                onChange={(e) => setAlasanBatal(e.target.value)}
                placeholder="Tuliskan alasan pembatalan..."
                required
                rows={3}
                value={alasanBatal}
              />
            </FormField>
            <FormFooter
              busy={isPending}
              busyLabel="Menyimpan…"
              cancelLabel="Batal"
              onCancel={() => setMode(null)}
              submitLabel="Konfirmasi Pembatalan"
              variant="destructive"
            />
          </form>
        </section>
      ) : null}

      <div className={ACTION_BAR_CLASS}>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={PATH_FAKTUR}
        >
          ← Daftar Faktur
        </Link>

        <div className={ACTION_GROUP_CLASS}>
          {showBatal ? (
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setMode("batal");
              }}
              variant="destructive"
            >
              Batalkan Faktur
            </Button>
          ) : null}

          {showTerbit ? (
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setMode("terbit");
              }}
            >
              Terbitkan Faktur
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
