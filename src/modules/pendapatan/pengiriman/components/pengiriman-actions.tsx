"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { FormField, FormFooter, PanelHeader } from "@/components/ui";
import { Notice } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input, TextArea } from "@/components/ui/input";
import {
  batalkanPengirimanAction,
  kirimPengirimanAction,
  terimaPengirimanAction,
} from "../actions";
import { PATH_PENGIRIMAN } from "../constants";
import { hariIniJakarta } from "../format";
import {
  ACTION_BAR_CLASS,
  ACTION_GROUP_CLASS,
  FIELD_GRID_CLASS,
  STACK_CLASS,
  SUBTLE_PANEL_CLASS,
} from "../ui";

type PengirimanActionsProps = {
  pengirimanId: string;
  nomor: string;
  status: string;
  canAct: boolean;
};

export function PengirimanActions({
  pengirimanId,
  nomor,
  status,
  canAct,
}: PengirimanActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [kirimDialogOpen, setKirimDialogOpen] = useState(false);
  const [mode, setMode] = useState<"batal" | "terima" | null>(null);
  const [alasanBatal, setAlasanBatal] = useState("");
  const [tanggalTerima, setTanggalTerima] = useState(() => hariIniJakarta());
  const [namaPenerima, setNamaPenerima] = useState("");

  function handleKirim() {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await kirimPengirimanAction(pengirimanId);
      setKirimDialogOpen(false);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  function handleBatal(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await batalkanPengirimanAction(pengirimanId, alasanBatal);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        setAlasanBatal("");
        router.refresh();
      }
    });
  }

  function handleTerima(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await terimaPengirimanAction(
        pengirimanId,
        tanggalTerima,
        namaPenerima,
      );
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        router.refresh();
      }
    });
  }

  const showKirim = canAct && status === "DRAFT";
  const showBatal = canAct && status === "DRAFT";
  const showTerima = canAct && status === "DIKIRIM";

  return (
    <div className="grid gap-[var(--space-4)]">
      {errorMsg ? <Notice tone="error">{errorMsg}</Notice> : null}

      {successMsg ? <Notice tone="success">{successMsg}</Notice> : null}

      {mode === "batal" ? (
        <div className={`${SUBTLE_PANEL_CLASS} mt-[var(--space-4)]`}>
          <form className={STACK_CLASS} onSubmit={handleBatal}>
            <PanelHeader
              meta="Pengiriman berstatus DRAFT dapat dibatalkan tanpa mengubah saldo stok."
              title={`Batalkan Pengiriman ${nomor}`}
            />
            <FormField label="Alasan pembatalan" name="alasanBatal" required>
              <TextArea
                name="alasanBatal"
                onChange={(event) => setAlasanBatal(event.target.value)}
                placeholder="Tuliskan alasan pembatalan..."
                required
                rows={3}
                value={alasanBatal}
              />
            </FormField>
            <FormFooter
              busy={isPending}
              cancelDisabled={isPending}
              onCancel={() => setMode(null)}
              submitLabel="Konfirmasi Pembatalan"
              variant="danger"
            />
          </form>
        </div>
      ) : null}

      {mode === "terima" ? (
        <div className={`${SUBTLE_PANEL_CLASS} mt-[var(--space-4)]`}>
          <form className={STACK_CLASS} onSubmit={handleTerima}>
            <PanelHeader
              meta="Masukkan tanggal diterima dan nama penerima di pihak pelanggan."
              title={`Catat Bukti Terima — ${nomor}`}
            />
            <div className={FIELD_GRID_CLASS}>
              <FormField label="Tanggal Terima" name="tanggalTerima" required>
                <Input
                  name="tanggalTerima"
                  onChange={(event) => setTanggalTerima(event.target.value)}
                  required
                  type="date"
                  value={tanggalTerima}
                />
              </FormField>
              <FormField label="Nama Penerima" name="namaPenerima" required>
                <Input
                  name="namaPenerima"
                  onChange={(event) => setNamaPenerima(event.target.value)}
                  placeholder="Nama penerima di lokasi tujuan"
                  required
                  type="text"
                  value={namaPenerima}
                />
              </FormField>
            </div>
            <FormFooter
              busy={isPending}
              cancelDisabled={isPending}
              onCancel={() => setMode(null)}
              submitLabel="Simpan Bukti Terima"
            />
          </form>
        </div>
      ) : null}

      <div className={ACTION_BAR_CLASS}>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={PATH_PENGIRIMAN}
        >
          ← Daftar Pengiriman
        </Link>

        <div className={ACTION_GROUP_CLASS}>
          {showBatal ? (
            <Button
              disabled={isPending}
              onClick={() => setMode("batal")}
              type="button"
              variant="destructive"
            >
              Batalkan Pengiriman
            </Button>
          ) : null}

          {showKirim ? (
            <Button
              disabled={isPending}
              onClick={() => setKirimDialogOpen(true)}
              type="button"
              variant="default"
            >
              Kirim & Terbitkan Surat Jalan
            </Button>
          ) : null}

          {showTerima ? (
            <Button
              disabled={isPending}
              onClick={() => setMode("terima")}
              type="button"
              variant="default"
            >
              Catat Bukti Terima
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        confirmLabel="Ya, Kirim Barang"
        description={`Konfirmasi pengiriman ${nomor}? Stok fisik gudang akan dikurangi permanen sebesar qty kirim, alokasi dilepas, dan surat jalan resmi diterbitkan.`}
        onConfirm={handleKirim}
        onOpenChange={setKirimDialogOpen}
        open={kirimDialogOpen}
        pending={isPending}
        title="Konfirmasi Pengiriman Barang?"
      />
    </div>
  );
}
