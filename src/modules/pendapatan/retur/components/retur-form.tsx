"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  EmptyState,
  FormField,
  FormFooter,
  Notice,
  PanelHeader,
} from "@/components/ui";
import { Input, TextArea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { createReturAction } from "../actions";
import { hitungKreditMemoBaris, round2 } from "../calc";
import { PATH_RETUR } from "../constants";
import { formatAngka, formatRupiah, formatTanggal } from "../format";
import type { FakturReturRef } from "../types";

type ReturFormProps = {
  fakturList: FakturReturRef[];
};

const PANEL_CLASS =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

export function ReturForm({ fakturList }: ReturFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const today = new Date().toISOString().split("T")[0];
  const [fakturId, setFakturId] = useState("");
  const [tanggal, setTanggal] = useState(today);
  const [alasan, setAlasan] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({});

  const selectedFaktur = fakturList.find((f) => f.id === fakturId) ?? null;

  function handleFakturChange(nextId: string) {
    setFakturId(nextId);
    setQtyMap({});
    setErrorMsg(null);
  }

  let estDpp = 0;
  let estPpn = 0;
  let estTotal = 0;
  if (selectedFaktur) {
    for (const item of selectedFaktur.items) {
      const q = Number(qtyMap[item.id] ?? 0);
      if (q > 0) {
        const km = hitungKreditMemoBaris({
          qtyLulus: q,
          hargaSatuan: item.hargaSatuan,
          diskonPersen: item.diskonPersen,
          tarifPpn: selectedFaktur.tarifPpn,
        });
        estDpp = round2(estDpp + km.dpp);
        estPpn = round2(estPpn + km.ppn);
        estTotal = round2(estTotal + km.total);
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedFaktur) {
      setErrorMsg("Retur harus merujuk faktur penjualan.");
      return;
    }

    const itemsPayload = selectedFaktur.items
      .map((item) => ({
        fakturItemId: item.id,
        qtyRetur: Number(qtyMap[item.id] ?? 0),
      }))
      .filter((i) => !Number.isNaN(i.qtyRetur) && i.qtyRetur > 0);

    if (itemsPayload.length === 0) {
      setErrorMsg("Minimal satu barang harus memiliki jumlah retur lebih dari nol.");
      return;
    }

    startTransition(async () => {
      const res = await createReturAction({
        fakturId: selectedFaktur.id,
        tanggal,
        alasan,
        items: itemsPayload,
      });

      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        router.push(`${PATH_RETUR}/${encodeURIComponent(res.data.nomor)}`);
        router.refresh();
      }
    });
  }

  return (
    <form
      className="grid grid-cols-12 items-start gap-[var(--space-6)]"
      onSubmit={handleSubmit}
    >
      <div className="min-w-0 col-span-7">
        <div className={PANEL_CLASS}>
          <PanelHeader
            meta="Pilih faktur asal dan tentukan jumlah barang yang dikembalikan."
            title="Data Pengajuan Retur"
          />

          {errorMsg ? (
            <Notice className="mb-[var(--space-4)]" tone="danger">
              {errorMsg}
            </Notice>
          ) : null}

          {fakturList.length === 0 ? (
            <EmptyState
              judul="Belum ada faktur yang dapat diretur"
              teks="Tidak ada faktur dengan sisa barang yang boleh diretur. Silakan coba lagi setelah faktur tersedia."
              variant="compact"
            />
          ) : null}

          <div className="grid grid-cols-2 gap-[var(--space-4)]">
            <div className="col-span-full">
              <FormField
                id="faktur-id"
                label="Faktur Penjualan Asal"
                name="faktur_id"
                required
              >
                <Select
                  id="faktur-id"
                  items={[
                    { id: "", label: "-- Pilih Faktur Penjualan --" },
                    ...fakturList.map((f) => ({
                      id: f.id,
                      label: `${f.nomor} — ${f.pelangganNama} (Sisa: ${formatRupiah(f.sisaPiutang)})`,
                    })),
                  ]}
                  name="faktur_id"
                  onSelectionChange={(key) =>
                    handleFakturChange(key === null ? "" : String(key))
                  }
                  placeholder="Pilih faktur penjualan"
                  selectedKey={fakturId}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>
            </div>

            <FormField
              id="tanggal-retur"
              label="Tanggal Retur"
              name="tanggal"
              required
            >
              <Input
                id="tanggal-retur"
                name="tanggal"
                onChange={(e) => setTanggal(e.target.value)}
                type="date"
                value={tanggal}
              />
            </FormField>

            <div className="col-span-full">
              <FormField
                id="alasan-retur"
                label="Alasan Retur"
                name="alasan"
                required
              >
                <TextArea
                  id="alasan-retur"
                  name="alasan"
                  onChange={(e) => setAlasan(e.target.value)}
                  placeholder="Contoh: Barang mengalami kerusakan las saat pengiriman"
                  value={alasan}
                />
              </FormField>
            </div>
          </div>

          {selectedFaktur ? (
            <div className="mt-[var(--space-6)]">
              <h3 className="m-0 mb-[var(--space-3)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)]">
                Baris Barang Faktur ({selectedFaktur.nomor})
              </h3>
              <Table size="sm">
                <Table.Header>
                  <Table.Head isRowHeader label="Produk & Gudang" />
                  <Table.Head align="right" label="Dikirim" />
                  <Table.Head align="right" label="Sisa Boleh Retur" />
                  <Table.Head align="right" label="Qty Retur" />
                </Table.Header>
                <Table.Body>
                  {selectedFaktur.items.map((item) => (
                    <Table.Row id={item.id} key={item.id}>
                      <Table.Cell>
                        <div className="font-medium">{item.produkNama}</div>
                        <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)]">
                          {item.produkKode} · Gudang: {item.gudangNama}
                        </p>
                      </Table.Cell>
                      <Table.Cell align="right" className="tabular-nums">
                        {formatAngka(item.qtyDikirim)} {item.satuanKode}
                      </Table.Cell>
                      <Table.Cell align="right" className="tabular-nums">
                        {formatAngka(item.sisaBolehRetur)} {item.satuanKode}
                      </Table.Cell>
                      <Table.Cell align="right">
                        <Input
                          aria-label={`Qty retur ${item.produkNama}`}
                          inputClassName="text-end"
                          max={item.sisaBolehRetur}
                          min={0}
                          onChange={(e) =>
                            setQtyMap((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="0"
                          size="sm"
                          step="any"
                          type="number"
                          value={qtyMap[item.id] ?? ""}
                          wrapperClassName="min-w-[var(--space-16)]"
                        />
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          ) : null}

          <FormFooter
            busy={isPending}
            cancelHref={PATH_RETUR}
            className="mt-[var(--space-5)] pt-[var(--space-4)] border-t border-[length:var(--border-width-default)] border-[var(--border-subtle)]"
            submitDisabled={!selectedFaktur}
            submitLabel={isPending ? "Menyimpan..." : "Ajukan Retur"}
          />
        </div>
      </div>

      <div className="min-w-0 col-span-5">
        <div className={PANEL_CLASS}>
          <PanelHeader
            meta="Dihitung final saat QC mencatat qty lulus"
            title="Estimasi Kredit Memo"
          />

          {!selectedFaktur ? (
            <EmptyState
              judul="Pilih faktur asal untuk melihat ringkasan sisa piutang dan estimasi nilai kredit memo."
              variant="compact"
            />
          ) : (
            <>
              <dl className="grid gap-[var(--space-3)] m-0">
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt className="text-[color:var(--text-muted)]">Pelanggan</dt>
                  <dd className="m-0 font-medium">{selectedFaktur.pelangganNama}</dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt className="text-[color:var(--text-muted)]">Tanggal Faktur</dt>
                  <dd className="m-0 font-medium">
                    {formatTanggal(selectedFaktur.tanggalFaktur)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt className="text-[color:var(--text-muted)]">
                    Sisa Piutang Faktur
                  </dt>
                  <dd className="m-0 font-medium tabular-nums">
                    {formatRupiah(selectedFaktur.sisaPiutang)}
                  </dd>
                </div>
              </dl>

              <dl className="grid gap-[var(--space-2)] m-0 mt-[var(--space-5)]">
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt>Estimasi DPP Retur</dt>
                  <dd className="m-0 tabular-nums">
                    {formatRupiah(Math.round(estDpp))}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <dt>
                    Estimasi PPN ({(selectedFaktur.tarifPpn * 100).toFixed(0)}%)
                  </dt>
                  <dd className="m-0 tabular-nums">
                    {formatRupiah(Math.round(estPpn))}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-3)] pt-[var(--space-3)] mt-[var(--space-2)] border-t border-[length:var(--border-width-default)] border-[var(--border-input)] font-semibold text-[length:var(--font-size-section)]">
                  <dt>Estimasi Kredit Memo</dt>
                  <dd className="m-0 tabular-nums">
                    {formatRupiah(Math.round(estTotal))}
                  </dd>
                </div>
              </dl>
            </>
          )}
        </div>
      </div>
    </form>
  );
}
