"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FormField, Notice } from "@/components/ui";
import { Input, TextArea } from "@/components/ui/input";
import {
  batalkanReturAction,
  catatQcReturAction,
  setujuiReturAction,
  tolakReturAction,
} from "../actions";
import { PATH_RETUR } from "../constants";
import { formatAngka } from "../format";
import type { ReturItemRow } from "../types";

type ReturActionsProps = {
  returId: string;
  nomor: string;
  status: string;
  items: ReturItemRow[];
  isCreator: boolean;
  canApprove: boolean;
  canQc: boolean;
};

export function ReturActions({
  returId,
  nomor,
  status,
  items,
  isCreator,
  canApprove,
  canQc,
}: ReturActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [mode, setMode] = useState<"tolak" | "batal" | "qc" | null>(null);
  const [alasan, setAlasan] = useState("");
  const [qcCatatan, setQcCatatan] = useState("");
  const [qcQtyMap, setQcQtyMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((it) => [it.id, String(it.qtyRetur)])),
  );

  function handleSetujui() {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await setujuiReturAction(returId);
      setConfirmApproveOpen(false);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  function handleTolak(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await tolakReturAction(returId, alasan);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        setAlasan("");
        router.refresh();
      }
    });
  }

  function handleBatal(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await batalkanReturAction(returId, alasan);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        setAlasan("");
        router.refresh();
      }
    });
  }

  function handleQcSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const payloadItems = items.map((it) => ({
      itemId: it.id,
      qtyLulus: Number(qcQtyMap[it.id] ?? 0),
    }));

    startTransition(async () => {
      const res = await catatQcReturAction({
        returId,
        catatan: qcCatatan || null,
        items: payloadItems,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setMode(null);
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  const showApprove = canApprove && status === "DIAJUKAN" && !isCreator;
  const showSegregationNote = canApprove && status === "DIAJUKAN" && isCreator;
  const showQc = canQc && status === "DISETUJUI";
  const showBatal =
    isCreator && (status === "DIAJUKAN" || status === "DISETUJUI");

  return (
    <div>
      {errorMsg ? (
        <Notice className="mt-[var(--space-4)]" tone="danger">
          {errorMsg}
        </Notice>
      ) : null}

      {successMsg ? (
        <Notice className="mt-[var(--space-4)]" tone="success">
          {successMsg}
        </Notice>
      ) : null}

      {showSegregationNote ? (
        <Notice className="mt-[var(--space-4)]" tone="info" variant="bordered">
          Anda tercatat sebagai pengaju retur ini. Sesuai pemisahan tugas,
          persetujuan harus dilakukan oleh user Accounting lain.
        </Notice>
      ) : null}

      {mode === "tolak" || mode === "batal" ? (
        <form
          className="mt-[var(--space-4)] pt-[var(--space-4)] border-t border-[length:var(--border-width-default)] border-[var(--border-subtle)]"
          onSubmit={mode === "tolak" ? handleTolak : handleBatal}
        >
          <FormField
            id="alasan-retur-aksi"
            label={mode === "tolak" ? "Alasan Penolakan" : "Alasan Pembatalan"}
            name="alasan"
            required
          >
            <TextArea
              id="alasan-retur-aksi"
              name="alasan"
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Tuliskan alasan secara jelas"
              value={alasan}
            />
          </FormField>
          <div className="flex flex-wrap items-center gap-[var(--space-3)] mt-[var(--space-3)]">
            <Button loading={isPending} type="submit" variant="destructive-outline">
              {isPending
                ? "Memproses..."
                : mode === "tolak"
                  ? "Konfirmasi Tolak"
                  : "Konfirmasi Pembatalan"}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setMode(null);
                setErrorMsg(null);
              }}
              type="button"
              variant="outline"
            >
              Batal
            </Button>
          </div>
        </form>
      ) : null}

      {mode === "qc" ? (
        <form
          className="mt-[var(--space-4)] pt-[var(--space-4)] border-t border-[length:var(--border-width-default)] border-[var(--border-subtle)]"
          onSubmit={handleQcSubmit}
        >
          <h3 className="m-0 mb-[var(--space-3)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)]">
            Input Hasil Pemeriksaan QC
          </h3>
          <div className="grid gap-[var(--space-3)]">
            {items.map((it) => (
              <FormField
                id={`qc-qty-${it.id}`}
                key={it.id}
                label={`${it.produkNama} (Disetujui: ${formatAngka(it.qtyRetur)} ${it.satuanKode})`}
                name={`qc-qty-${it.id}`}
                required
              >
                <Input
                  id={`qc-qty-${it.id}`}
                  max={it.qtyRetur}
                  min={0}
                  name={`qc-qty-${it.id}`}
                  onChange={(e) =>
                    setQcQtyMap((prev) => ({
                      ...prev,
                      [it.id]: e.target.value,
                    }))
                  }
                  step="any"
                  type="number"
                  value={qcQtyMap[it.id] ?? "0"}
                />
              </FormField>
            ))}
          </div>
          <div className="mt-[var(--space-3)]">
            <FormField
              id="qc-catatan"
              label="Catatan QC (wajib jika qty lulus = 0 / ada selisih)"
              name="qc_catatan"
            >
              <TextArea
                id="qc-catatan"
                name="qc_catatan"
                onChange={(e) => setQcCatatan(e.target.value)}
                placeholder="Contoh: 3 unit layak jual kembali, 2 unit rusak berat"
                value={qcCatatan}
              />
            </FormField>
          </div>
          <div className="flex flex-wrap items-center gap-[var(--space-3)] mt-[var(--space-3)]">
            <Button loading={isPending} type="submit">
              {isPending ? "Memproses QC..." : "Simpan Hasil QC"}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setMode(null);
                setErrorMsg(null);
              }}
              type="button"
              variant="outline"
            >
              Batal
            </Button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-[var(--space-3)] mt-[var(--space-5)] pt-[var(--space-4)] border-t border-[length:var(--border-width-default)] border-[var(--border-subtle)]">
        {showApprove ? (
          <>
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setMode(null);
                setConfirmApproveOpen(true);
              }}
              type="button"
            >
              Setujui Retur
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setErrorMsg(null);
                setMode("tolak");
              }}
              type="button"
              variant="destructive-outline"
            >
              Tolak Retur
            </Button>
          </>
        ) : null}

        {showQc && mode !== "qc" ? (
          <Button
            disabled={isPending}
            onClick={() => {
              setErrorMsg(null);
              setMode("qc");
            }}
            type="button"
          >
            Catat Hasil QC
          </Button>
        ) : null}

        {showBatal && mode !== "batal" ? (
          <Button
            disabled={isPending}
            onClick={() => {
              setErrorMsg(null);
              setMode("batal");
            }}
            type="button"
            variant="destructive-outline"
          >
            Batalkan Pengajuan
          </Button>
        ) : null}

        <Link className={buttonVariants({ variant: "outline" })} href={PATH_RETUR}>
          Kembali ke Daftar
        </Link>
      </div>

      <ConfirmDialog
        confirmLabel="Ya, Setujui"
        description={`Setujui pengajuan retur ${nomor} agar dapat diperiksa oleh QC?`}
        onConfirm={handleSetujui}
        onOpenChange={setConfirmApproveOpen}
        open={confirmApproveOpen}
        pending={isPending}
        title="Konfirmasi Persetujuan Retur"
      />
    </div>
  );
}
