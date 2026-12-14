"use client";

import {
  Fragment,
  useActionState,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  ActionStateNotice,
  Notice,
} from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { Form, FormField, useTableState } from "@/components/ui";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { ambilTarifPpnAction, terbitkanPoAction } from "../actions";
import { hitungTotalPo } from "../baris";
import { INITIAL_PO_ACTION_STATE } from "../form-state";
import { common } from "@/modules/pengeluaran/ui/kelas";
import { PATH_PEMILIHAN } from "../../pemilihan/constants";

export type BarisForm = {
  itemId: string;
  label: string;
  satuan: string;
  qty: string;
  harga: string;
};

type Props = {
  permintaanId: string;
  nomorPermintaan: string;
  pemasokNama: string;
  versi: number;
  tanggal: string;
  ppnPersen: string | null;
  baris: readonly BarisForm[];
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: BarisForm) => string | number;
  render: (row: BarisForm) => ReactNode;
};

const CAPTION = "Qty boleh disesuaikan; harga satuan mengikuti harga pembanding";
const EMPTY_MESSAGE = "Tidak ada harga pembanding lengkap untuk pemasok ini.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function PoForm({
  baris,
  nomorPermintaan,
  pemasokNama,
  permintaanId,
  ppnPersen,
  tanggal,
  versi,
}: Props) {
  const [state, action, pending] = useActionState(
    terbitkanPoAction,
    INITIAL_PO_ACTION_STATE,
  );
  const [qty, setQty] = useState<string[]>(() => baris.map((item) => item.qty));
  // The price list and the tax rate both follow the PO date, so the form owns
  // the date and re-reads the versioned rate whenever it changes.
  const [tanggalPo, setTanggalPo] = useState(tanggal);
  const [tarifPpn, setTarifPpn] = useState(ppnPersen);
  const [memuatTarif, setMemuatTarif] = useState(false);
  const [pesanTarif, setPesanTarif] = useState<string | null>(null);
  const permintaanTarif = useRef(0);

  function pilihTanggal(iso: string | null) {
    const next = iso ?? "";
    setTanggalPo(next);
    setPesanTarif(null);
    const urutan = permintaanTarif.current + 1;
    permintaanTarif.current = urutan;
    if (!next) {
      setTarifPpn(null);
      setMemuatTarif(false);
      return;
    }
    setMemuatTarif(true);
    void ambilTarifPpnAction(next).then(
      (hasil) => {
        // A slower answer for an older date must not overwrite the current one.
        if (permintaanTarif.current !== urutan) return;
        setMemuatTarif(false);
        if (!hasil.ok) {
          setTarifPpn(null);
          setPesanTarif(hasil.message);
          return;
        }
        setTarifPpn(hasil.data);
      },
      () => {
        if (permintaanTarif.current !== urutan) return;
        setMemuatTarif(false);
        setTarifPpn(null);
        setPesanTarif("Tarif PPN gagal dimuat. Pilih ulang tanggal PO.");
      },
    );
  }

  const total = hitungTotalPo(
    baris.map((item, index) => ({ qty: qty[index] ?? item.qty, harga: item.harga })),
    tarifPpn ?? "0",
  );

  const kosong = baris.length === 0;

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.label,
        render: (row) => row.label,
      },
      {
        id: "qty",
        header: "Qty",
        render: (row) => {
          const index = baris.findIndex((item) => item.itemId === row.itemId);
          return (
            <>
              <input name="item_id" type="hidden" value={row.itemId} />
              <Input
                aria-label={`Qty ${row.label}`}
                className="w-[8ch]! px-[var(--space-2)]! tabular-nums!"
                defaultValue={row.qty}
                inputMode="decimal"
                name="qty"
                onChange={(event) => {
                  const next = [...qty];
                  next[index] = event.target.value;
                  setQty(next);
                }}
              />
              <span className="ml-[var(--space-2)] text-[color:var(--text-muted)] text-[length:var(--font-size-label)]">{row.satuan}</span>
            </>
          );
        },
      },
      {
        id: "harga",
        header: "Harga net",
        sortValue: (row) => Number(row.harga),
        render: (row) => formatRupiah(rupiahKeCents(row.harga)),
      },
      {
        id: "jumlah",
        header: "Jumlah",
        render: (row) => {
          const index = baris.findIndex((item) => item.itemId === row.itemId);
          return formatRupiah(
            rupiahKeCents(
              hitungTotalPo(
                [{ qty: qty[index] ?? row.qty, harga: row.harga }],
                "0",
              ).total,
            ),
          );
        },
      },
    ],
    [baris, qty],
  );
  const table = useTableState(baris, {
    columns });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;
  const tersembunyi = baris
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !table.visibleRows.some((row) => row.itemId === item.itemId));

  // No complete price lines means the form can only produce a disabled button.
  // Point the user back to the source of the prices instead of an empty table.
  if (kosong) {
    return (
      <EmptyState
        actionHref={`${PATH_PEMILIHAN}?permintaan=${permintaanId}`}
        actionLabel="Lihat Pemilihan pemasok"
        message="Harga pembanding untuk pemasok ini belum lengkap untuk semua barang. Periksa Pemilihan pemasok atau hubungi tech lead sebelum menerbitkan PO."
        title="Terbitkan PO belum bisa"
        variant="compact"
      />
    );
  }

  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="permintaan_id" type="hidden" value={permintaanId} />
      <input name="versi" type="hidden" value={versi} />

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      {memuatTarif ? (
        <Notice tone="info">Menghitung tarif PPN untuk tanggal PO yang dipilih…</Notice>
      ) : tarifPpn === null ? (
        <Notice tone="warning">
          {pesanTarif ??
            "Tarif PPN untuk tanggal ini belum tersedia. Penerbitan PO ditolak sampai konfigurasi pajak diisi."}
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField id="po-tanggal" label="Tanggal PO" name="tanggal" required>
          <DatePickerField
            id="po-tanggal"
            name="tanggal"
            onChange={pilihTanggal}
            required
            value={tanggalPo || null}
          />
        </FormField>
        <div className="grid gap-[var(--space-1)]">
          <p className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)]">
            Pemasok
          </p>
          <p className="text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)]">
            {pemasokNama}
          </p>
        </div>
      </div>

      <p className={common.panelMeta}>
        Permintaan {nomorPermintaan} · harga net dari harga pembanding pemasok
        terpilih, PPN {tarifPpn ?? "—"}%.
      </p>

      <TableCard.Root size="sm">
        <Table
          aria-label={CAPTION}
          onSortChange={(next) =>
            table.setSort({
              columnId: String(next.column),
              direction: next.direction,
            })
          }
          sortDescriptor={sortDescriptor}
        >
          <caption className="sr-only">{CAPTION}</caption>
          <Table.Header>
            {columns.map((column) => (
              <Table.Head
                align={column.align}
                allowsSorting={Boolean(column.sortValue)}
                id={column.id}
                key={column.id}
                label={column.header}
                sortLabel={
                  column.sortValue
                    ? `Urutkan ${column.header} ${
                        sortDescriptor?.column === column.id &&
                        sortDescriptor.direction === "ascending"
                          ? "menurun"
                          : "menaik"
                      }`
                    : undefined
                }
              />
            ))}
          </Table.Header>
          <Table.Body>
            {showStateRow ? (
              <TableEmptyState colSpan={columns.length} message={EMPTY_MESSAGE} />
            ) : (
              table.visibleRows.map((row) => (
                <Table.Row id={row.itemId} key={row.itemId}>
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
        {!showStateRow && table.totalItems > 0 ? (
          <TablePagination
            labels={PAGINASI}
            onPageChange={table.setPage}
            page={table.page}
            pageSize={table.pageSize}
            totalItems={table.totalItems}
          />
        ) : null}
      </TableCard.Root>

      {tersembunyi.length > 0 ? (
        <div hidden>
          {tersembunyi.map(({ item, index }) => (
            <Fragment key={item.itemId}>
              <input name="item_id" type="hidden" value={item.itemId} />
              <input name="qty" type="hidden" value={qty[index] ?? item.qty} />
            </Fragment>
          ))}
        </div>
      ) : null}

      <TableCard.Root size="sm">
        <Table aria-label="Ringkasan nilai purchase order">
          <caption className="sr-only">Ringkasan nilai purchase order</caption>
          <Table.Header>
            <Table.Head id="komponen" label="Komponen" />
            <Table.Head align="right" id="nilai" label="Nilai" />
          </Table.Header>
          <Table.Body>
            <Table.Row id="net">
              <Table.Cell>Net</Table.Cell>
              <Table.Cell align="right">
                {formatRupiah(rupiahKeCents(total.net))}
              </Table.Cell>
            </Table.Row>
            <Table.Row id="ppn">
              <Table.Cell>PPN</Table.Cell>
              <Table.Cell align="right">
                {formatRupiah(rupiahKeCents(total.ppn))}
              </Table.Cell>
            </Table.Row>
            <Table.Row id="total">
              <Table.Cell>
                <span className="font-semibold">Total</span>
              </Table.Cell>
              <Table.Cell align="right">
                <span className="font-semibold">
                  {formatRupiah(rupiahKeCents(total.total))}
                </span>
              </Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
      </TableCard.Root>

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className={common.formActions}>
        <Button
          busy={pending}
          disabled={kosong || memuatTarif || tarifPpn === null}
          size="lg"
          type="submit"
          variant="default"
        >
          Terbitkan PO
        </Button>
      </div>
    </Form>
  );
}
