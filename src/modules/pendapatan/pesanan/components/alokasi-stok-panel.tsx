"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui";
import { Input } from "@/components/ui/input";
import { PanelHeader } from "@/components/ui/panel-header";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import {
  Table,
  TableCard,
} from "@/components/ui/table";
import { alokasiStokAction } from "../actions";
import { formatAngka } from "../format";
import type { KetersediaanPesananData } from "../types";

type AlokasiStokPanelProps = {
  pesananId: string;
  status: string;
  canAllocate: boolean;
  data: KetersediaanPesananData;
};

const PANEL =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

export function AlokasiStokPanel({
  pesananId,
  status,
  canAllocate,
  data,
}: AlokasiStokPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const singleGudang = data.gudangList.length === 1;
  const defaultGudangId = singleGudang ? data.gudangList[0].id : "";

  const [selectedGudang, setSelectedGudang] = useState<Record<string, string>>(
    () => {
      const init: Record<string, string> = {};
      for (const b of data.baris) {
        init[b.pesananItemId] = defaultGudangId;
      }
      return init;
    },
  );

  const [qtyInputs, setQtyInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const b of data.baris) {
      const tersedia = defaultGudangId
        ? (b.tersediaPerGudang[defaultGudangId]?.tersediaQty ?? 0)
        : 0;
      const suggested = Math.max(0, Math.min(b.qtySisaKebutuhan, tersedia));
      init[b.pesananItemId] = suggested > 0 ? String(suggested) : "0";
    }
    return init;
  });

  const canEditAlokasi =
    canAllocate && (status === "VERIFIED" || status === "MENUNGGU_STOK");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = data.baris
      .filter((b) => b.qtySisaKebutuhan > 0)
      .map((b) => ({
        pesananItemId: b.pesananItemId,
        produkId: b.produkId,
        gudangId: selectedGudang[b.pesananItemId] ?? defaultGudangId,
        qtyAlokasi: Number(qtyInputs[b.pesananItemId] ?? 0),
      }))
      .filter((r) => r.qtyAlokasi > 0);

    if (payload.length === 0) {
      setErrorMsg("Masukkan jumlah alokasi lebih dari nol.");
      return;
    }

    startTransition(async () => {
      const res = await alokasiStokAction(pesananId, payload);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setSuccessMsg(res.data.message);
        router.refresh();
      }
    });
  }

  return (
    <div className={PANEL}>
      <PanelHeader
        meta="Alokasi mengurangi stok tersedia tanpa mengubah saldo fisik hingga pengiriman dikonfirmasi."
        title="Cek & reservasi stok"
      />

      {errorMsg ? <Notice tone="danger">{errorMsg}</Notice> : null}
      {successMsg ? <Notice tone="success">{successMsg}</Notice> : null}

      {data.baris.length === 0 ? (
        <EmptyState
          judul="Belum ada baris untuk dialokasikan"
          teks="Alokasi stok tersedia setelah pesanan memiliki rincian barang."
          variant="inline"
        />
      ) : (
        <form onSubmit={handleSubmit}>
          <TableCard.Root>
            <Table aria-label="Cek dan reservasi stok">
              <caption className="sr-only">Cek dan reservasi stok</caption>
              <Table.Header>
                <Table.Head id="produk" label="Produk" />
                {!singleGudang && canEditAlokasi ? (
                  <Table.Head id="gudang" label="Gudang" />
                ) : null}
                <Table.Head align="right" id="diminta" label="Diminta" />
                <Table.Head align="right" id="tersedia" label="Tersedia" />
                <Table.Head align="right" id="teralokasi" label="Teralokasi" />
                {canEditAlokasi ? (
                  <Table.Head align="right" id="alokasi" label="Alokasi baru" />
                ) : null}
              </Table.Header>
              <Table.Body>
                {data.baris.map((b) => {
                  const activeGudang =
                    selectedGudang[b.pesananItemId] ?? defaultGudangId;
                  const tersedia = activeGudang
                    ? (b.tersediaPerGudang[activeGudang]?.tersediaQty ?? 0)
                    : Object.values(b.tersediaPerGudang).reduce(
                        (acc, v) => acc + v.tersediaQty,
                        0,
                      );

                  return (
                    <Table.Row id={b.pesananItemId} key={b.pesananItemId}>
                      <Table.Cell>
                        <span className="grid gap-[var(--space-1)]">
                          <span className="font-medium">{b.produkNama}</span>
                          <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]">
                            {b.produkKode} · {b.satuanKode}
                          </span>
                        </span>
                      </Table.Cell>

                      {!singleGudang && canEditAlokasi ? (
                        <Table.Cell>
                          <FormField
                            id={`gudang-${b.pesananItemId}`}
                            label="Gudang"
                            name={`gudang-${b.pesananItemId}`}
                          >
                            <Select
                              isDisabled={b.qtySisaKebutuhan <= 0}
                              items={data.gudangList.map((g) => ({
                                id: g.id,
                                label: `${g.kode} — ${g.nama}`,
                                supportingText: `Tersedia: ${formatAngka(
                                  b.tersediaPerGudang[g.id]?.tersediaQty ?? 0,
                                )}`,
                              }))}
                              name={`gudang-${b.pesananItemId}`}
                              onSelectionChange={(key) =>
                                setSelectedGudang((prev) => ({
                                  ...prev,
                                  [b.pesananItemId]: key === null ? "" : String(key),
                                }))
                              }
                              placeholder="Pilih gudang"
                              selectedKey={activeGudang || null}
                              size="sm"
                            >
                              {(item) => <Select.Item {...item} />}
                            </Select>
                          </FormField>
                        </Table.Cell>
                      ) : null}

                      <Table.Cell align="right" className="tabular-nums">
                        {formatAngka(b.qtyDiminta)}
                      </Table.Cell>
                      <Table.Cell align="right" className="tabular-nums">
                        {formatAngka(tersedia)}
                      </Table.Cell>
                      <Table.Cell align="right" className="tabular-nums">
                        {formatAngka(b.qtyTeralokasi)}
                      </Table.Cell>

                      {canEditAlokasi ? (
                        <Table.Cell align="right">
                          {b.qtySisaKebutuhan > 0 ? (
                            <FormField
                              id={`alokasi-${b.pesananItemId}`}
                              label="Alokasi baru"
                              name={`alokasi-${b.pesananItemId}`}
                            >
                              <Input
                                className="text-right"
                                min="0"
                                name={`alokasi-${b.pesananItemId}`}
                                onChange={(event) =>
                                  setQtyInputs((prev) => ({
                                    ...prev,
                                    [b.pesananItemId]: event.target.value,
                                  }))
                                }
                                step="any"
                                type="number"
                                value={qtyInputs[b.pesananItemId] ?? "0"}
                              />
                            </FormField>
                          ) : (
                            <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] font-semibold text-[color:var(--status-success-text)]">
                              Terpenuhi
                            </span>
                          )}
                        </Table.Cell>
                      ) : null}
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table>
          </TableCard.Root>

          {canEditAlokasi ? (
            <div className="flex justify-end mt-[var(--space-4)]">
              <Button loading={isPending} type="submit">
                {isPending ? "Menyimpan alokasi..." : "Simpan alokasi stok"}
              </Button>
            </div>
          ) : null}
        </form>
      )}
    </div>
  );
}
