"use client";

import { FormField } from "@/components/ui";
import { Input } from "@/components/ui/input";
import { DocumentActionForm } from "@/components/ui/document-action-form";
import type { PermintaanPembelianView } from "@/core/pengadaan";
import {
  ajukanUlangPermintaanAction,
  batalkanPermintaanAction,
  kembalikanPermintaanAction,
  periksaPermintaanAction,
  setujuiPermintaanAction,
  tolakPermintaanAction,
} from "../actions";
import type { PermintaanTransisi } from "../queries";

type Props = {
  permintaan: PermintaanPembelianView;
  actorId: string;
  canPeriksa: boolean;
  canAjukan: boolean;
  canSetujui: boolean;
  /** Allowed by `transisi_dokumen_sah` for the document's current status. */
  transisi: PermintaanTransisi;
};

export function PermintaanActions({
  actorId,
  canAjukan,
  canPeriksa,
  canSetujui,
  permintaan,
  transisi,
}: Props) {
  const pemohon = actorId === permintaan.pemohonId;
  // No status list in the client: every button follows a server-side transition.
  const periksa =
    canPeriksa && permintaan.status === "DIAJUKAN" && transisi.PERIKSA;
  const kembalikan = canPeriksa && transisi.REVISI;
  const setujui =
    canSetujui &&
    permintaan.status === "MENUNGGU_PERSETUJUAN" &&
    transisi.SETUJUI;
  const tolak =
    canSetujui &&
    permintaan.status === "MENUNGGU_PERSETUJUAN" &&
    transisi.TOLAK;
  const ajukanUlang = canAjukan && pemohon && transisi.AJUKAN;
  const batalkan = canAjukan && pemohon && transisi.BATAL;

  if (!periksa && !kembalikan && !setujui && !tolak && !ajukanUlang && !batalkan) {
    return null;
  }

  return (
    <div>
      {periksa || kembalikan ? (
        <div className="flex flex-wrap gap-[var(--space-3)] mt-[var(--space-4)]">
          {periksa ? (
            <DocumentActionForm
              action={periksaPermintaanAction}
              className="grid gap-[var(--space-2)] mt-[var(--space-3)]"
              documentId={permintaan.dokumenId}
              feedback="toast"
              label="Periksa dan teruskan"
              variant="plain"
              version={permintaan.versi}
            >
              <FormField
                helpText="Isi estimasi nilai dalam rupiah."
                id="estimasi-nilai"
                label="Estimasi nilai (IDR)"
                name="nilai"
              >
                <Input
                  defaultValue={permintaan.nominal ?? "0"}
                  inputMode="decimal"
                  placeholder="0"
                />
              </FormField>
            </DocumentActionForm>
          ) : null}
          {kembalikan ? (
            <DocumentActionForm
              action={kembalikanPermintaanAction}
              buttonVariant="secondary"
              className="grid gap-[var(--space-2)] mt-[var(--space-3)]"
              documentId={permintaan.dokumenId}
              feedback="toast"
              label="Kembalikan untuk revisi"
              reasonHelpText="Alasan akan tercatat pada riwayat permintaan."
              reasonLabel="Alasan pengembalian"
              reasonPlaceholder="Contoh: qty belum sesuai kebutuhan"
              variant="reason-required"
              version={permintaan.versi}
            />
          ) : null}
        </div>
      ) : null}

      {setujui || tolak ? (
        <div className="flex flex-wrap gap-[var(--space-3)] mt-[var(--space-4)]">
          {setujui ? (
            <DocumentActionForm
              action={setujuiPermintaanAction}
              className="grid gap-[var(--space-2)] mt-[var(--space-3)]"
              documentId={permintaan.dokumenId}
              feedback="toast"
              label="Setujui jenjang ini"
              variant="plain"
              version={permintaan.versi}
            />
          ) : null}
          {tolak ? (
            <DocumentActionForm
              action={tolakPermintaanAction}
              buttonVariant="danger"
              className="grid gap-[var(--space-2)] mt-[var(--space-3)]"
              documentId={permintaan.dokumenId}
              feedback="toast"
              label="Tolak permintaan"
              reasonHelpText="Alasan akan tercatat pada riwayat permintaan."
              reasonLabel="Alasan penolakan"
              reasonPlaceholder="Contoh: anggaran tidak tersedia"
              variant="reason-required"
              version={permintaan.versi}
            />
          ) : null}
        </div>
      ) : null}

      {ajukanUlang ? (
        <DocumentActionForm
          action={ajukanUlangPermintaanAction}
          className="grid gap-[var(--space-2)] mt-[var(--space-3)]"
          documentId={permintaan.dokumenId}
          feedback="toast"
          label="Ajukan ulang"
          variant="plain"
          version={permintaan.versi}
        />
      ) : null}

      {batalkan ? (
        <DocumentActionForm
          action={batalkanPermintaanAction}
          buttonVariant="danger"
          className="grid gap-[var(--space-2)] mt-[var(--space-3)]"
          documentId={permintaan.dokumenId}
          feedback="toast"
          label="Batalkan permintaan"
          reasonHelpText="Alasan akan tercatat pada riwayat permintaan."
          reasonLabel="Alasan pembatalan"
          reasonPlaceholder="Contoh: salah input"
          variant="reason-required"
          version={permintaan.versi}
        />
      ) : null}
    </div>
  );
}
