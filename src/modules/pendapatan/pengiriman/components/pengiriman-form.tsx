"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { EmptyState, FormField, FormFooter, PanelHeader } from "@/components/ui";
import { Notice } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createPengirimanAction } from "../actions";
import { PATH_PENGIRIMAN } from "../constants";
import { formatAngka, hariIniJakarta } from "../format";
import type { PesananSiapKirimRef } from "../types";
import {
  ACTION_BAR_CLASS,
  FIELD_GRID_CLASS,
  GRID_12_CLASS,
  NUMERIC_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  SPAN_5_CLASS,
  SPAN_7_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
  TOTAL_ROW_CLASS,
  TOTAL_ROW_STRONG_CLASS,
  TOTALS_CLASS,
} from "../ui";

type PengirimanFormProps = {
  pesananList: PesananSiapKirimRef[];
};

const PESANAN_ITEM_OPTIONS = (pesananList: PesananSiapKirimRef[]) =>
  pesananList.map((p) => ({
    id: p.id,
    label: `${p.nomor} — ${p.pelangganNama} (${p.status})`,
  }));

export function PengirimanForm({ pesananList }: PengirimanFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pesananId, setPesananId] = useState("");
  const [tanggalPengiriman, setTanggalPengiriman] = useState(() =>
    hariIniJakarta(),
  );
  const [keterangan, setKeterangan] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({});

  const selectedPesanan = pesananList.find((p) => p.id === pesananId) ?? null;

  function handleSelectPesanan(nextId: string) {
    setPesananId(nextId);
    const found = pesananList.find((p) => p.id === nextId);
    if (found) {
      const init: Record<string, string> = {};
      for (const it of found.items) {
        const key = `${it.pesananItemId}:${it.gudangId}`;
        const sisaPesanan = Math.max(0, it.qtyPesanan - it.qtyTerkirimSebelumnya);
        const maxKirim = Math.min(it.qtyAlokasiAktif, sisaPesanan);
        init[key] = maxKirim > 0 ? String(maxKirim) : "0";
      }
      setQtyMap(init);
    } else {
      setQtyMap({});
    }
  }

  const activeItems = selectedPesanan
    ? selectedPesanan.items
        .map((it) => {
          const key = `${it.pesananItemId}:${it.gudangId}`;
          const qty = Number(qtyMap[key] ?? 0);
          return { ...it, key, qty };
        })
        .filter((it) => it.qty > 0)
    : [];

  const totalQty = activeItems.reduce((acc, it) => acc + it.qty, 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!pesananId || !selectedPesanan) {
      setErrorMsg("Pilih pesanan yang siap dikirim.");
      return;
    }

    if (activeItems.length === 0) {
      setErrorMsg("Minimal satu barang harus memiliki jumlah kirim > 0.");
      return;
    }

    startTransition(async () => {
      const res = await createPengirimanAction({
        pesananId,
        tanggalPengiriman,
        keterangan: keterangan || null,
        items: activeItems.map((it) => ({
          pesananItemId: it.pesananItemId,
          produkId: it.produkId,
          gudangId: it.gudangId,
          qty: it.qty,
        })),
      });

      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        router.push(`${PATH_PENGIRIMAN}/${encodeURIComponent(res.data.nomor)}`);
        router.refresh();
      }
    });
  }

  return (
    <form className="grid gap-[var(--space-5)]" onSubmit={handleSubmit}>
      {errorMsg ? <Notice tone="error">{errorMsg}</Notice> : null}

      <div className={GRID_12_CLASS}>
        <div className={SPAN_7_CLASS}>
          <div className={PANEL_CLASS}>
            <PanelHeader
              id="data-pengiriman"
              meta="Pilih pesanan berstatus Siap Kirim atau Terkirim Sebagian."
              title="Data Pengiriman & Surat Jalan"
            />

            <div className={FIELD_GRID_CLASS}>
              <div className="col-span-2">
                <FormField
                  label="Pesanan Penjualan (SO)"
                  name="pesananId"
                  required
                >
                  <Select
                    items={PESANAN_ITEM_OPTIONS(pesananList)}
                    name="pesananId"
                    onSelectionChange={(key) =>
                      handleSelectPesanan(key == null ? "" : String(key))
                    }
                    placeholder="Pilih pesanan terverifikasi & teralokasi"
                    selectedKey={pesananId || null}
                  >
                    {(item) => <Select.Item {...item} />}
                  </Select>
                </FormField>
                {pesananList.length === 0 ? (
                  <div className="mt-[var(--space-2)]">
                    <EmptyState
                      judul="Belum ada pesanan siap dikirim"
                      teks="Pesanan yang terverifikasi dan teralokasi akan muncul di sini."
                      variant="compact"
                    />
                  </div>
                ) : null}
              </div>

              <FormField label="Tanggal Pengiriman" name="tanggalPengiriman" required>
                <Input
                  name="tanggalPengiriman"
                  onChange={(event) =>
                    setTanggalPengiriman(event.target.value)
                  }
                  required
                  type="date"
                  value={tanggalPengiriman}
                />
              </FormField>

              <FormField label="Catatan / Kendaraan / Sopir" name="keterangan">
                <Input
                  name="keterangan"
                  onChange={(event) => setKeterangan(event.target.value)}
                  placeholder="Contoh: Truk B 1234 ABC - Budi"
                  type="text"
                  value={keterangan}
                />
              </FormField>
            </div>

            <PanelHeader
              className="mt-[var(--space-4)]"
              title="Rincian Barang Dikirim"
            />

            {!selectedPesanan ? (
              <EmptyState
                judul="Pilih pesanan untuk memuat barang"
                teks="Barang yang telah dialokasikan akan ditampilkan setelah pesanan dipilih."
                variant="compact"
              />
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEAD_CLASS} scope="col">
                        Produk & Gudang
                      </th>
                      <th
                        className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}
                        scope="col"
                      >
                        Sisa Pesanan
                      </th>
                      <th
                        className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}
                        scope="col"
                      >
                        Alokasi Aktif
                      </th>
                      <th
                        className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS} min-w-[var(--space-16)]`}
                        scope="col"
                      >
                        Qty Kirim
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedPesanan.items.map((it) => {
                      const key = `${it.pesananItemId}:${it.gudangId}`;
                      const sisaPesanan = Math.max(
                        0,
                        it.qtyPesanan - it.qtyTerkirimSebelumnya,
                      );
                      return (
                        <tr key={key}>
                          <td className={TABLE_CELL_CLASS}>
                            <span className="font-medium">{it.produkNama}</span>
                            <span className="block text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]">
                              {it.produkKode} · Gudang: {it.gudangNama} (
                              {it.satuanKode})
                            </span>
                          </td>
                          <td
                            className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}
                          >
                            {formatAngka(sisaPesanan)}
                          </td>
                          <td
                            className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}
                          >
                            {formatAngka(it.qtyAlokasiAktif)}
                          </td>
                          <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS}`}>
                            <Input
                              aria-label={`Qty kirim ${it.produkNama}`}
                              className="w-full text-end"
                              min="0"
                              onChange={(event) =>
                                setQtyMap((prev) => ({
                                  ...prev,
                                  [key]: event.target.value,
                                }))
                              }
                              step="any"
                              type="number"
                              value={qtyMap[key] ?? "0"}
                              wrapperClassName="min-w-[var(--space-12)]"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className={SPAN_5_CLASS}>
          <div className={PANEL_CLASS}>
            <PanelHeader
              id="ringkasan-pengiriman"
              meta="Draf tidak mengubah saldo stok sampai dikonfirmasi Kirim."
              title="Ringkasan Pengiriman"
            />

            <dl className={TOTALS_CLASS}>
              <div className={TOTAL_ROW_CLASS}>
                <dt className="text-[color:var(--text-secondary)]">Pelanggan</dt>
                <dd className="m-0 font-semibold">
                  {selectedPesanan ? selectedPesanan.pelangganNama : "-"}
                </dd>
              </div>
              <div className={TOTAL_ROW_CLASS}>
                <dt className="text-[color:var(--text-secondary)]">
                  Jumlah Baris
                </dt>
                <dd className={`${NUMERIC_CLASS} m-0 font-semibold`}>
                  {activeItems.length} baris
                </dd>
              </div>
              <div className={TOTAL_ROW_STRONG_CLASS}>
                <dt className="text-[color:var(--text-secondary)]">
                  Total Kuantitas
                </dt>
                <dd className={`${NUMERIC_CLASS} m-0 font-bold`}>
                  {formatAngka(totalQty)} unit
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <div className={ACTION_BAR_CLASS}>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={PATH_PENGIRIMAN}
        >
          ← Daftar Pengiriman
        </Link>

        <FormFooter
          busy={isPending}
          cancelHref={PATH_PENGIRIMAN}
          submitDisabled={!selectedPesanan}
          submitLabel="Simpan Draf Pengiriman"
        />
      </div>
    </form>
  );
}
