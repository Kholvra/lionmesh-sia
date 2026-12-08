"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { FormField, FormFooter } from "@/components/ui";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { PanelHeader } from "@/components/ui/panel-header";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableCard,
  TableEmptyState,
} from "@/components/ui/table";
import { createPesananAction, updatePesananAction } from "../actions";
import { tarifUntukTanggal, type VersiTarifPpn } from "@/core/pajak/calc";
import { hariIniJakarta } from "@/lib/format/date";
import { hitungBarisPesanan, hitungTotalPesanan } from "../calc";
import { PATH_PESANAN } from "../constants";
import { formatRupiah } from "../format";
import type { PelangganRef, PesananDetail, ProdukRef } from "../types";

type LineDraft = {
  key: string;
  produkId: string;
  qty: string;
  hargaSatuan: string;
  diskonPersen: string;
};

type PesananFormProps = {
  pelangganList: PelangganRef[];
  produkList: ProdukRef[];
  tarifPpnVersions: readonly VersiTarifPpn[];
  initialPesanan?: PesananDetail | null;
};

const PANEL =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

function BarisRingkasan({
  label,
  nilai,
  kuat = false,
}: {
  label: string;
  nilai: string;
  kuat?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-[var(--space-4)] py-[var(--space-1)]">
      <dt
        className={
          kuat
            ? "font-semibold text-[color:var(--text-primary)]"
            : "text-[color:var(--text-secondary)]"
        }
      >
        {label}
      </dt>
      <dd className="m-0 tabular-nums">{nilai}</dd>
    </div>
  );
}

export function PesananForm({
  pelangganList,
  produkList,
  tarifPpnVersions,
  initialPesanan,
}: PesananFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isEdit = Boolean(initialPesanan);
  const today = hariIniJakarta();

  const [pelangganId, setPelangganId] = useState(
    initialPesanan?.pelangganId ?? "",
  );
  const [tanggal, setTanggal] = useState(
    initialPesanan?.tanggal ?? today,
  );
  const [terminHari, setTerminHari] = useState(
    String(initialPesanan?.terminHari ?? 30),
  );
  const tarifPpn = tarifUntukTanggal(tarifPpnVersions, tanggal);

  const [lines, setLines] = useState<LineDraft[]>(() => {
    if (initialPesanan && initialPesanan.items.length > 0) {
      return initialPesanan.items.map((it, idx) => ({
        key: `${it.id}-${idx}`,
        produkId: it.produkId,
        qty: String(it.qty),
        hargaSatuan: String(it.hargaSatuan),
        diskonPersen: String(it.diskonPersen),
      }));
    }
    return [
      {
        key: "line-1",
        produkId: "",
        qty: "1",
        hargaSatuan: "0",
        diskonPersen: "0",
      },
    ];
  });

  function handlePelangganChange(nextPelId: string) {
    setPelangganId(nextPelId);
    const found = pelangganList.find((p) => p.id === nextPelId);
    if (found) {
      setTerminHari(String(found.terminHari));
    }
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length}`,
        produkId: "",
        qty: "1",
        hargaSatuan: "0",
        diskonPersen: "0",
      },
    ]);
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLine(index: number, patch: Partial<LineDraft>) {
    setLines((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  const parsedLines = lines
    .filter((l) => l.produkId !== "")
    .map((l) => ({
      produkId: l.produkId,
      qty: Number(l.qty || 0),
      hargaSatuan: Number(l.hargaSatuan || 0),
      diskonPersen: Number(l.diskonPersen || 0),
    }));

  const totals =
    tarifPpn === null
      ? { nilaiKotor: 0, diskonTotal: 0, dpp: 0, ppn: 0, total: 0 }
      : hitungTotalPesanan(parsedLines, tarifPpn);

  const hasPelanggan = Boolean(pelangganId);
  const hasLines = parsedLines.length > 0;
  const allQtyPositive =
    parsedLines.length > 0 && parsedLines.every((l) => l.qty > 0);
  const validTermin = /^\d+$/.test(terminHari.trim());

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!pelangganId) {
      setErrorMsg("Pelanggan wajib dipilih.");
      return;
    }

    if (!validTermin) {
      setErrorMsg("Termin pembayaran harus berupa jumlah hari, minimal 0.");
      return;
    }

    if (tarifPpn === null) {
      setErrorMsg(`Tarif PPN belum tersedia untuk tanggal ${tanggal}.`);
      return;
    }

    const itemsPayload = lines.map((l) => ({
      produkId: l.produkId,
      qty: Number(l.qty),
      hargaSatuan: Number(l.hargaSatuan),
      diskonPersen: Number(l.diskonPersen || 0),
    }));

    startTransition(async () => {
      if (isEdit && initialPesanan) {
        const res = await updatePesananAction(initialPesanan.id, {
          pelangganId,
          tanggal,
          terminHari: Number(terminHari),
          items: itemsPayload,
        });
        if (!res.ok) {
          setErrorMsg(res.message);
        } else {
          router.push(`${PATH_PESANAN}/${initialPesanan.id}`);
          router.refresh();
        }
      } else {
        const res = await createPesananAction({
          pelangganId,
          tanggal,
          terminHari: Number(terminHari),
          items: itemsPayload,
        });
        if (!res.ok) {
          setErrorMsg(res.message);
        } else {
          router.push(`${PATH_PESANAN}/${res.data.id}`);
          router.refresh();
        }
      }
    });
  }

  const detailHref = initialPesanan
    ? `${PATH_PESANAN}/${initialPesanan.id}`
    : PATH_PESANAN;

  return (
    <form className="grid gap-[var(--space-5)]" onSubmit={handleSubmit}>
      {errorMsg ? (
        <Notice title="Periksa kembali pesanan" tone="danger">
          {errorMsg}
        </Notice>
      ) : null}

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <div className="col-span-7 min-w-0">
          <div className={PANEL}>
            <PanelHeader
              meta="Pilih pelanggan aktif dan tentukan termin serta barang pesanan."
              title="Informasi pesanan"
            />

            <div className="grid grid-cols-2 gap-[var(--space-4)]">
              <div className="col-span-full">
                <FormField label="Pelanggan" name="pelangganId" required>
                  <Select
                    items={pelangganList.map((p) => ({
                      id: p.id,
                      label: `${p.kodePelanggan} — ${p.nama}`,
                      supportingText: `Termin: ${p.terminHari} hari`,
                    }))}
                    name="pelangganId"
                    onSelectionChange={(key) =>
                      handlePelangganChange(key === null ? "" : String(key))
                    }
                    placeholder="Pilih pelanggan aktif"
                    selectedKey={pelangganId || null}
                  >
                    {(item) => <Select.Item {...item} />}
                  </Select>
                </FormField>
              </div>

              <FormField label="Tanggal pesanan" name="tanggal" required>
                <DatePickerField
                  name="tanggal"
                  onChange={(value) => setTanggal(value ?? "")}
                  required
                  value={tanggal || null}
                />
              </FormField>

              <FormField
                helpText="Otomatis dari master pelanggan; dapat disesuaikan per pesanan."
                label="Termin pembayaran (hari)"
                name="terminHari"
                required
              >
                <Input
                  min={0}
                  name="terminHari"
                  onChange={(event) => setTerminHari(event.target.value)}
                  type="number"
                  value={terminHari}
                />
              </FormField>
            </div>

            <div className="mt-[var(--space-6)]">
              <PanelHeader
                action={
                  <Button onClick={addLine} size="sm" type="button" variant="outline">
                    Tambah baris
                  </Button>
                }
                title="Rincian barang"
              />

              <TableCard.Root>
                <Table aria-label="Rincian barang pesanan">
                  <caption className="sr-only">Rincian barang pesanan</caption>
                  <Table.Header>
                    <Table.Head id="produk" label="Produk" />
                    <Table.Head id="qty" label="Qty" />
                    <Table.Head id="harga" label="Harga (Rp)" />
                    <Table.Head id="diskon" label="Diskon (%)" />
                    <Table.Head id="total" label="Total baris" />
                    <Table.Head id="hapus" label="Aksi" />
                  </Table.Header>
                  <Table.Body>
                    {lines.length === 0 ? (
                      <TableEmptyState
                        colSpan={6}
                        message='Belum ada baris produk. Klik "Tambah baris".'
                      />
                    ) : (
                      lines.map((line, index) => {
                        const calc =
                          tarifPpn === null
                            ? null
                            : hitungBarisPesanan(
                                Number(line.qty || 0),
                                Number(line.hargaSatuan || 0),
                                Number(line.diskonPersen || 0),
                                tarifPpn,
                              );
                        return (
                          <Table.Row id={line.key} key={line.key}>
                            <Table.Cell>
                              <FormField
                                id={`produk-${line.key}`}
                                label={`Produk baris ${index + 1}`}
                                name={`produk-${line.key}`}
                              >
                                <Select
                                  items={produkList.map((prod) => ({
                                    id: prod.id,
                                    label: `${prod.kode} — ${prod.nama}`,
                                    supportingText: prod.satuanKode,
                                  }))}
                                  name={`produk-${line.key}`}
                                  onSelectionChange={(key) =>
                                    updateLine(index, {
                                      produkId: key === null ? "" : String(key),
                                    })
                                  }
                                  placeholder="Pilih produk"
                                  selectedKey={line.produkId || null}
                                  size="sm"
                                >
                                  {(item) => <Select.Item {...item} />}
                                </Select>
                              </FormField>
                            </Table.Cell>
                            <Table.Cell>
                              <div className="min-w-[calc(var(--space-16)+var(--space-8))]">
                                <FormField
                                  id={`qty-${line.key}`}
                                  label={`Qty baris ${index + 1}`}
                                  name={`qty-${line.key}`}
                                >
                                  <Input
                                    min="0.01"
                                    name={`qty-${line.key}`}
                                    onChange={(event) =>
                                      updateLine(index, { qty: event.target.value })
                                    }
                                    step="any"
                                    type="number"
                                    value={line.qty}
                                  />
                                </FormField>
                              </div>
                            </Table.Cell>
                            <Table.Cell>
                              <FormField
                                id={`harga-${line.key}`}
                                label={`Harga baris ${index + 1}`}
                                name={`harga-${line.key}`}
                              >
                                <Input
                                  min="0"
                                  name={`harga-${line.key}`}
                                  onChange={(event) =>
                                    updateLine(index, {
                                      hargaSatuan: event.target.value,
                                    })
                                  }
                                  step="any"
                                  type="number"
                                  value={line.hargaSatuan}
                                />
                              </FormField>
                            </Table.Cell>
                            <Table.Cell>
                              <FormField
                                id={`diskon-${line.key}`}
                                label={`Diskon baris ${index + 1}`}
                                name={`diskon-${line.key}`}
                              >
                                <Input
                                  max="100"
                                  min="0"
                                  name={`diskon-${line.key}`}
                                  onChange={(event) =>
                                    updateLine(index, {
                                      diskonPersen: event.target.value,
                                    })
                                  }
                                  step="any"
                                  type="number"
                                  value={line.diskonPersen}
                                />
                              </FormField>
                            </Table.Cell>
                            <Table.Cell>
                              <span className="whitespace-nowrap tabular-nums">
                                {calc ? formatRupiah(calc.total) : "-"}
                              </span>
                            </Table.Cell>
                            <Table.Cell>
                              <Button
                                aria-label={`Hapus baris ${index + 1}`}
                                onClick={() => removeLine(index)}
                                size="sm"
                                type="button"
                                variant="destructive-outline"
                              >
                                Hapus
                              </Button>
                            </Table.Cell>
                          </Table.Row>
                        );
                      })
                    )}
                  </Table.Body>
                </Table>
              </TableCard.Root>
            </div>
          </div>
        </div>

        <div className="col-span-5 min-w-0">
          <div className={PANEL}>
            <PanelHeader
              meta={
                tarifPpn === null
                  ? "Tarif PPN untuk tanggal ini belum tersedia"
                  : `Perhitungan otomatis (tarif PPN ${(tarifPpn * 100).toFixed(0)}%)`
              }
              title="Ringkasan nilai"
            />

            <div className="mb-[var(--space-5)]">
              <p className="m-0 text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]">
                Estimasi total pesanan
              </p>
              <p className="m-0 mt-[var(--space-1)] text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)] tabular-nums text-[color:var(--text-primary)]">
                {formatRupiah(totals.total)}
              </p>
            </div>

            <dl>
              <BarisRingkasan
                label="Subtotal (nilai kotor)"
                nilai={formatRupiah(totals.nilaiKotor)}
              />
              <BarisRingkasan
                label="Total diskon"
                nilai={`- ${formatRupiah(totals.diskonTotal)}`}
              />
              <BarisRingkasan label="DPP" nilai={formatRupiah(totals.dpp)} />
              <BarisRingkasan
                label={
                  tarifPpn === null
                    ? "PPN (tarif belum tersedia)"
                    : `PPN (${(tarifPpn * 100).toFixed(0)}%)`
                }
                nilai={formatRupiah(totals.ppn)}
              />
              <BarisRingkasan kuat label="Total" nilai={formatRupiah(totals.total)} />
            </dl>

            <ul className="grid gap-[var(--space-2)] mt-[var(--space-5)] p-0 list-none">
              {[
                {
                  lolos: hasPelanggan,
                  teks: hasPelanggan
                    ? "Pelanggan aktif dipilih"
                    : "Pilih pelanggan aktif",
                },
                {
                  lolos: hasLines,
                  teks: hasLines
                    ? `${parsedLines.length} baris barang terisi`
                    : "Minimal satu baris barang untuk verifikasi",
                },
                {
                  lolos: allQtyPositive,
                  teks: allQtyPositive
                    ? "Kuantitas seluruh baris valid (lebih dari nol)"
                    : "Kuantitas harus lebih dari nol",
                },
                {
                  lolos: validTermin,
                  teks: validTermin
                    ? "Termin pembayaran valid"
                    : "Termin tidak valid",
                },
              ].map((check) => (
                <li
                  className={
                    check.lolos
                      ? "text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--status-success-text)]"
                      : "text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--status-warning-text)]"
                  }
                  key={check.teks}
                >
                  {check.lolos ? "Lolos" : "Perlu diperbaiki"}: {check.teks}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <Button render={<Link href={detailHref} />} size="sm" variant="link">
          {initialPesanan ? "Kembali ke detail" : "Daftar pesanan"}
        </Button>
        <FormFooter
          busy={isPending}
          busyLabel="Menyimpan..."
          cancelHref={detailHref}
          size="lg"
          submitLabel={isEdit ? "Simpan perubahan" : "Simpan draf pesanan"}
        />
      </div>
    </form>
  );
}
