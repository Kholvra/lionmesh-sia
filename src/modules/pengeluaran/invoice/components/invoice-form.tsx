"use client";

import { useActionState, useMemo, useState } from "react";

import {
  ActionStateNotice,
  DataTable,
  Form,
  FormField,
  Input,
  SubmitButton,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { catatInvoiceAction } from "../actions";
import { INITIAL_INVOICE_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";

type Baris = {
  penerimaanItemId: string;
  label: string;
  qtyLulus: string;
  hargaPo: string;
};
type BarisTabel = { item: Baris; index: number };
type Props = {
  penerimaanId: string;
  penerimaanNomor: string;
  baris: readonly Baris[];
  tarifPpn: string | null;
  hariIni: string;
};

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
  const [state, action, pending] = useActionState(
    catatInvoiceAction,
    INITIAL_INVOICE_ACTION_STATE,
  );
  const [qty, setQty] = useState<string[]>(() => baris.map((item) => item.qtyLulus));
  const [harga, setHarga] = useState<string[]>(() => baris.map((item) => item.hargaPo));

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
        align: "right",
        render: (row) => row.item.qtyLulus,
      },
      {
        id: "hargaPo",
        header: "Harga PO",
        align: "right",
        render: (row) => formatRupiah(rupiahKeCents(row.item.hargaPo)),
      },
      {
        id: "qty",
        header: "Qty tagih",
        render: (row) => (
          <input
            aria-label={`Qty tagih ${row.item.label}`}
            className="w-[10ch] h-[var(--control-height)] px-[var(--space-2)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] tabular-nums"
            defaultValue={row.item.qtyLulus}
            inputMode="decimal"
            name="qty"
            onChange={(event) => {
              const next = [...qty];
              next[row.index] = event.target.value;
              setQty(next);
            }}
          />
        ),
      },
      {
        id: "hargaDpp",
        header: "Harga DPP",
        render: (row) => (
          <input
            aria-label={`Harga DPP ${row.item.label}`}
            className="w-[10ch] h-[var(--control-height)] px-[var(--space-2)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] tabular-nums"
            defaultValue={row.item.hargaPo}
            inputMode="decimal"
            name="harga_satuan_dpp"
            onChange={(event) => {
              const next = [...harga];
              next[row.index] = event.target.value;
              setHarga(next);
            }}
          />
        ),
      },
    ],
    [harga, qty],
  );
  const tabel = useTableState(barisTabel, {
    columns,
    emptyMessage: "Belum ada barang untuk dicatat.",
  });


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
        <p className={common.messageError} role="alert">
          Tarif PPN untuk tanggal ini belum tersedia. Invoice tidak bisa dicatat.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField id="invoice-nomor" label="Nomor invoice" name="nomor_invoice" required>
          <Input id="invoice-nomor" name="nomor_invoice" placeholder="INV/2026/001" />
        </FormField>
        <FormField id="invoice-tanggal" label="Tanggal invoice" name="tanggal" required>
          <Input defaultValue={hariIni} id="invoice-tanggal" name="tanggal" type="date" />
        </FormField>
        <FormField
          helpText="Wajib; jatuh tempo = tanggal invoice + termin."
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

      <DataTable
        caption="Qty tagih tidak boleh melebihi qty lulus. Harga DPP dibandingkan dengan harga PO."
        columns={columns}
        emptyMessage={tabel.emptyMessage}
        onPageChange={tabel.onPageChange}
        onSortChange={tabel.onSortChange}
        page={tabel.page}
        rowKey={(row) => row.item.penerimaanItemId}
        rows={tabel.visibleRows}
        sort={tabel.sort}
        totalItems={tabel.totalItems}
        variant="compact"
      />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField
          helpText="Dihitung otomatis dari DPP × tarif PPN, dibulatkan ke rupiah terdekat."
          id="invoice-ppn"
          label="PPN invoice"
          name="ppn_nilai"
          required
        >
          <Input
            id="invoice-ppn"
            inputMode="numeric"
            name="ppn_nilai"
            readOnly
            value={ppn.toString()}
          />
        </FormField>
        <div className="min-w-0">
          <p className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Total DPP (qty tagih × harga DPP)</p>
          <p className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
            {formatRupiah(rupiahKeCents(dpp.toString()))}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Total PPN (tarif × DPP)</p>
          <p className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
            {formatRupiah(rupiahKeCents(ppn.toString()))}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Total invoice (DPP + PPN)</p>
          <p className="mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
            {formatRupiah(rupiahKeCents(total.toString()))}
          </p>
        </div>
      </div>

      <div className={common.formActions}>
        <SubmitButton
          busy={pending}
          disabled={tarifPpn === null}
          size="lg"
          variant="primary"
        >
          Catat invoice
        </SubmitButton>
      </div>
    </Form>
  );
}
