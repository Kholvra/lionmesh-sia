"use client";

import { Fragment, useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  Form,
  FormField,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { ErrorToast } from "@/components/ui/error-toast";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { formatDesimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { catatInvoiceAction } from "../actions";
import { PATH_INVOICE } from "../constants";
import { INITIAL_INVOICE_ACTION_STATE, type InvoiceActionState } from "../form-state";
import { common } from "@/modules/pengeluaran/ui/kelas";

type Baris = {
  penerimaanItemId: string;
  label: string;
  qtyLulus: string;
  hargaPo: string;
  satuan: string;
};
type BarisTabel = { item: Baris; index: number };
type Props = {
  penerimaanId: string;
  penerimaanNomor: string;
  baris: readonly Baris[];
  tarifPpn: string | null;
  hariIni: string;
};

/** Editable quantity: comma decimals, no thousand grouping, no trailing zeros. */
function qtyInput(raw: string): string {
  const [bulat = "", pecahan = ""] = raw.split(".");
  const frac = pecahan.replace(/0+$/, "");
  return frac ? `${bulat},${frac}` : bulat;
}

const SEN = BigInt(100);

function keSkala(nilai: string, skala: number): bigint {
  const cocok = /^(-?)(\d+)(?:\.(\d+))?$/.exec(nilai.trim().replace(",", "."));
  if (!cocok) return BigInt(0);
  const tanda = cocok[1] === "-" ? BigInt(-1) : BigInt(1);
  const bulat = BigInt(cocok[2] ?? "0");
  const pecahan = BigInt(
    (cocok[3] ?? "").padEnd(skala, "0").slice(0, skala) || "0",
  );
  return tanda * (bulat * BigInt(10 ** skala) + pecahan);
}

/** Non-obvious half-up formula: PostgreSQL round(numeric, 0) for positive values. */
function bulatKeAtas(nilai: bigint, pembagi: bigint): bigint {
  return (nilai + pembagi / BigInt(2)) / pembagi;
}

/**
 * Invoice totals. DPP is rounded per line and PPN once per document, matching
 * invoice_hitung_cocok in 0028_pg008_invoice_pemasok.sql. Every result is a
 * whole rupiah so the submitted PPN is exactly the displayed PPN (F4).
 */
function hitungTotal(
  baris: readonly Baris[],
  qty: readonly string[],
  harga: readonly string[],
  tarifPpn: string | null,
): { dpp: bigint; ppn: bigint; total: bigint } {
  let dppSen = BigInt(0);
  baris.forEach((_item, index) => {
    const qtySkala = keSkala(qty[index] ?? "", 4);
    const hargaSkala = keSkala(harga[index] ?? "", 4);
    // qty(1e-4) × harga(1e-4) → sen(1e-2): divide by 1e6, half-up.
    dppSen += bulatKeAtas(qtySkala * hargaSkala, BigInt(1_000_000));
  });
  const dpp = bulatKeAtas(dppSen, SEN);
  if (tarifPpn === null) return { dpp, ppn: BigInt(0), total: dpp };
  // dppSen(1e-2 rupiah) × tarif(1e-2 persen) → rupiah: divide by 1e6, half-up.
  const ppn = bulatKeAtas(dppSen * keSkala(tarifPpn, 2), BigInt(1_000_000));
  return { dpp, ppn, total: dpp + ppn };
}

export function InvoiceForm({
  baris,
  hariIni,
  penerimaanId,
  penerimaanNomor,
  tarifPpn,
}: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState<InvoiceActionState, FormData>(
    async (_previous, formData) => {
      const result = await catatInvoiceAction(formData);
      if (result.status === "success") {
        // Revalidation removes the billed receipt and can unmount this form.
        toast.success(result.message);
        router.replace(`${PATH_INVOICE}?invoice=${result.invoiceId}`);
      }
      return result;
    },
    INITIAL_INVOICE_ACTION_STATE,
  );
  const [qty, setQty] = useState<string[]>(() => baris.map((item) => item.qtyLulus));
  const [harga, setHarga] = useState<string[]>(() => baris.map((item) => item.hargaPo));
  // Keep the picked ISO date in form state; the picker only reports on "Terapkan".
  const [tanggal, setTanggal] = useState(hariIni);

  const { dpp, ppn, total } = useMemo(
    () => hitungTotal(baris, qty, harga, tarifPpn),
    [baris, harga, qty, tarifPpn],
  );
  const barisTabel = useMemo(
    () => baris.map((item, index) => ({ item, index })),
    [baris],
  );
  const columns = useMemo<DataTableColumn<BarisTabel>[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        render: (row) => (
          <>
            {row.item.label}
            <input
              name="penerimaan_item_id"
              type="hidden"
              value={row.item.penerimaanItemId}
            />
          </>
        ),
      },
      {
        id: "qtyLulus",
        header: "Qty lulus",
        render: (row) => `${formatDesimal(row.item.qtyLulus)} ${row.item.satuan}`.trim(),
      },
      {
        id: "hargaPo",
        header: "Harga PO / satuan",
        render: (row) => formatRupiah(rupiahKeCents(row.item.hargaPo)),
      },
      {
        id: "qty",
        header: "Qty tagih",
        render: (row) => (
          <Input
            aria-label={`Qty tagih ${row.item.label}`}
            className="w-[10ch]! px-[var(--space-2)]! tabular-nums!"
            inputMode="decimal"
            name="qty"
            onChange={(event) => {
              const next = [...qty];
              next[row.index] = event.target.value;
              setQty(next);
            }}
            trailingAdornment={
              row.item.satuan ? (
                <span aria-hidden="true">{row.item.satuan}</span>
              ) : undefined
            }
            value={qty[row.index] ?? qtyInput(row.item.qtyLulus)}
          />
        ),
      },
      {
        id: "hargaDpp",
        header: "Harga DPP / satuan",
        render: (row) => (
          <Input
            aria-label={`Harga DPP ${row.item.label}`}
            className="w-[10ch]! px-[var(--space-2)]! tabular-nums!"
            inputMode="decimal"
            name="harga_satuan_dpp"
            onChange={(event) => {
              const next = [...harga];
              next[row.index] = event.target.value;
              setHarga(next);
            }}
            value={harga[row.index] ?? row.item.hargaPo}
          />
        ),
      },
    ],
    [harga, qty],
  );
  const tabel = useTableState(barisTabel, {
    columns,
    emptyMessage: "Belum ada barang untuk dicatat.",
    // Every editable row must submit: pagination would unmount inputs with edits.
    pageSize: Math.max(barisTabel.length, 1),
  });
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;
  const tersembunyi = baris.filter(
    (item) =>
      !tabel.visibleRows.some(
        (row) => row.item.penerimaanItemId === item.penerimaanItemId,
      ),
  );


  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="penerimaan_id" type="hidden" value={penerimaanId} />

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />

      {tarifPpn === null ? (
        <ErrorToast message="Tarif PPN untuk tanggal ini belum tersedia. Invoice tidak bisa dicatat." title="Invoice tidak dapat disimpan" />
      ) : null}

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField id="invoice-nomor" label="Nomor invoice" name="nomor_invoice" required>
          <Input id="invoice-nomor" name="nomor_invoice" placeholder="INV/2026/001" />
        </FormField>
        <FormField id="invoice-tanggal" label="Tanggal invoice" name="tanggal" required>
          <DatePickerField
            id="invoice-tanggal"
            name="tanggal"
            onChange={(value) => setTanggal(value ?? "")}
            required
            value={tanggal || null}
          />
        </FormField>
        <FormField
          id="invoice-termin"
          label="Termin (hari)"
          name="termin_hari"
          required
        >
          <Input id="invoice-termin" inputMode="numeric" name="termin_hari" placeholder="30" />
        </FormField>
        <FormField id="invoice-faktur-pajak" label="Nomor faktur pajak" name="nomor_faktur_pajak">
          <Input id="invoice-faktur-pajak" name="nomor_faktur_pajak" placeholder="Opsional" />
        </FormField>
      </div>

      <p className={common.panelMeta}>
        Penerimaan {penerimaanNomor} · tarif PPN {tarifPpn ?? "—"}% · qty awal mengikuti qty
        lulus QC.
      </p>

      <TableCard.Root className="min-w-0 max-w-full" size="sm">
        <Table
          aria-label="Barang invoice"
          onSortChange={(next) =>
            tabel.setSort({
              columnId: String(next.column),
              direction: next.direction,
            })
          }
          sortDescriptor={sortDescriptor}
        >
          <caption className="sr-only">
            Qty tagih tidak boleh melebihi qty lulus. Harga DPP dibandingkan dengan
            harga PO.
          </caption>
          <Table.Header>
            {columns.map((column) => (
              <Table.Head
                align={column.align}
                id={column.id}
                key={column.id}
                label={column.header}
              />
            ))}
          </Table.Header>
          <Table.Body>
            {tabel.visibleRows.length === 0 ? (
              <TableEmptyState
                colSpan={columns.length}
                message={tabel.emptyMessage}
              />
            ) : (
              tabel.visibleRows.map((row) => (
                <Table.Row
                  id={row.item.penerimaanItemId}
                  key={row.item.penerimaanItemId}
                >
                  {columns.map((column) => (
                    <Table.Cell align={column.align} key={column.id}>
                      {column.render(row)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
        {tabel.visibleRows.length > 0 && tabel.totalPages > 1 ? (
          <TablePagination
            labels={{
              showing: (start, end, total) =>
                `Menampilkan ${start}–${end} dari ${total}`,
              previous: "Sebelumnya",
              next: "Berikutnya",
              previousAriaLabel: "Halaman sebelumnya",
              nextAriaLabel: "Halaman berikutnya",
              navAriaLabel: "Navigasi halaman",
            }}
            onPageChange={tabel.onPageChange}
            page={tabel.page}
            pageSize={tabel.pageSize}
            totalItems={tabel.totalItems}
            totalPages={tabel.totalPages}
          />
        ) : null}
      </TableCard.Root>

      {tersembunyi.length > 0 ? (
        <div hidden>
          {tersembunyi.map((item) => {
            const index = baris.findIndex(
              (row) => row.penerimaanItemId === item.penerimaanItemId,
            );
            return (
              <Fragment key={item.penerimaanItemId}>
                <input
                  name="penerimaan_item_id"
                  type="hidden"
                  value={item.penerimaanItemId}
                />
                <input name="qty" type="hidden" value={qty[index] ?? item.qtyLulus} />
                <input
                  name="harga_satuan_dpp"
                  type="hidden"
                  value={harga[index] ?? item.hargaPo}
                />
              </Fragment>
            );
          })}
        </div>
      ) : null}

      <div className="grid gap-[var(--space-2)] self-start">
        <p className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)]">PPN invoice</p>
        <p className="tabular-nums text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)]">
          {formatRupiah(rupiahKeCents(ppn.toString()))}
        </p>
        <input name="ppn_nilai" type="hidden" value={ppn.toString()} />
      </div>

      <TableCard.Root size="sm">
        <Table aria-label="Ringkasan nilai invoice">
          <caption className="sr-only">Ringkasan nilai invoice</caption>
          <Table.Header>
            <Table.Head id="komponen" label="Komponen" />
            <Table.Head align="right" id="nilai" label="Nilai" />
          </Table.Header>
          <Table.Body>
            <Table.Row id="dpp">
              <Table.Cell>DPP</Table.Cell>
              <Table.Cell align="right">
                {formatRupiah(rupiahKeCents(dpp.toString()))}
              </Table.Cell>
            </Table.Row>
            <Table.Row id="ppn">
              <Table.Cell>PPN</Table.Cell>
              <Table.Cell align="right">
                {formatRupiah(rupiahKeCents(ppn.toString()))}
              </Table.Cell>
            </Table.Row>
            <Table.Row id="total">
              <Table.Cell>
                <span className="font-semibold">Total invoice</span>
              </Table.Cell>
              <Table.Cell align="right">
                <span className="font-semibold">
                  {formatRupiah(rupiahKeCents(total.toString()))}
                </span>
              </Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
      </TableCard.Root>
      <div className={common.formActions}>
        <Button
          busy={pending}
          disabled={tarifPpn === null}
          size="lg"
          type="submit"
          variant="default"
        >
          Catat invoice
        </Button>
      </div>
    </Form>
  );
}
