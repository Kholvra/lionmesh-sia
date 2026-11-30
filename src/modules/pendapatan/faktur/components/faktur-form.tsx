"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { EmptyState, FormField, FormFooter, PanelHeader } from "@/components/ui";
import { Notice } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createFakturAction } from "../actions";
import {
  hitungBarisFaktur,
  hitungJatuhTempo,
  hitungTotalFaktur,
} from "../calc";
import { PATH_FAKTUR } from "../constants";
import { formatAngka, formatRupiah, formatTanggal, hariIniJakarta } from "../format";
import type { PengirimanSiapFakturRef } from "../types";
import {
  ACTION_BAR_CLASS,
  FIELD_GRID_CLASS,
  GRID_12_CLASS,
  META_CLASS,
  NUMERIC_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  SPAN_5_CLASS,
  SPAN_7_CLASS,
  STAT_KPI_CLASS,
  STAT_LABEL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
  TOTAL_ROW_CLASS,
  TOTAL_ROW_STRONG_CLASS,
  TOTALS_CLASS,
} from "../ui";

type FakturFormProps = {
  pengirimanList: PengirimanSiapFakturRef[];
  tarifPpnDefault: number;
};

export function FakturForm({
  pengirimanList,
  tarifPpnDefault,
}: FakturFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pengirimanId, setPengirimanId] = useState("");
  const [tanggalFaktur, setTanggalFaktur] = useState(() => hariIniJakarta());
  const [terminHari, setTerminHari] = useState("30");
  const [nomorFakturPajak, setNomorFakturPajak] = useState("");

  const selectedSj =
    pengirimanList.find((sj) => sj.id === pengirimanId) ?? null;

  function handleSelectSj(nextId: string) {
    setPengirimanId(nextId);
    const found = pengirimanList.find((sj) => sj.id === nextId);
    if (found) {
      setTerminHari(String(found.terminHari));
    }
  }

  const parsedTermin = Number(terminHari || 0);
  const jatuhTempo =
    tanggalFaktur && !Number.isNaN(parsedTermin)
      ? hitungJatuhTempo(tanggalFaktur, parsedTermin)
      : "-";

  const totals = selectedSj
    ? hitungTotalFaktur(selectedSj.items, tarifPpnDefault)
    : { dpp: 0, ppn: 0, total: 0 };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!pengirimanId) {
      setErrorMsg("Pengiriman (Surat Jalan) wajib dipilih.");
      return;
    }

    startTransition(async () => {
      const res = await createFakturAction({
        pengirimanId,
        tanggalFaktur,
        terminHari: Number(terminHari),
        nomorFakturPajak: nomorFakturPajak || null,
      });

      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        router.push(`${PATH_FAKTUR}/${encodeURIComponent(res.data.nomor)}`);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      {errorMsg ? <Notice tone="error">{errorMsg}</Notice> : null}

      <div className={GRID_12_CLASS}>
        <div className={SPAN_7_CLASS}>
          <section aria-labelledby="informasi-faktur" className={PANEL_CLASS}>
            <PanelHeader
              id="informasi-faktur"
              meta="Pilih pengiriman berstatus Dikirim / Diterima yang belum difakturkan."
              title="Informasi Faktur Penjualan"
            />

            <div className={FIELD_GRID_CLASS}>
              <div className="col-span-2 min-w-0">
                <FormField
                  label="Surat Jalan / Pengiriman"
                  name="pengirimanId"
                  required
                >
                  {pengirimanList.length === 0 ? (
                    <EmptyState
                      judul="Belum ada pengiriman siap difakturkan"
                      variant="inline"
                    />
                  ) : (
                    <Select
                      items={pengirimanList.map((sj) => ({
                        id: sj.id,
                        label: `${sj.nomor} — ${sj.pelangganNama} (Pesanan: ${sj.pesananNomor})`,
                      }))}
                      onSelectionChange={(key) => handleSelectSj(String(key ?? ""))}
                      placeholder="Pilih pengiriman siap faktur"
                      selectedKey={pengirimanId || null}
                    >
                      {(item) => <Select.Item {...item} />}
                    </Select>
                  )}
                </FormField>
              </div>

              <FormField label="Tanggal Faktur" name="tanggalFaktur" required>
                <Input
                  onChange={(e) => setTanggalFaktur(e.target.value)}
                  type="date"
                  value={tanggalFaktur}
                />
              </FormField>

              <FormField label="Termin Pembayaran (Hari)" name="terminHari" required>
                <Input
                  min={0}
                  onChange={(e) => setTerminHari(e.target.value)}
                  type="number"
                  value={terminHari}
                />
              </FormField>

              <div className="col-span-2 min-w-0">
                <FormField
                  label="Nomor Faktur Pajak (Opsional saat Draf, Wajib saat Terbit)"
                  name="nomorFakturPajak"
                >
                  <Input
                    onChange={(e) => setNomorFakturPajak(e.target.value)}
                    placeholder="Input manual nomor seri faktur pajak"
                    type="text"
                    value={nomorFakturPajak}
                  />
                </FormField>
              </div>
            </div>

            <PanelHeader
              className="mt-[var(--space-4)]"
              title="Rincian Barang (Sesuai Jumlah Kirim)"
            />

            {!selectedSj ? (
              <EmptyState
                judul="Pilih surat jalan di atas untuk memuat barang yang dikirim."
                variant="inline"
              />
            ) : selectedSj.items.length === 0 ? (
              <EmptyState
                judul="Belum ada barang pada pengiriman ini."
                variant="inline"
              />
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEAD_CLASS}>Produk</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Jumlah Kirim</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Harga</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Diskon</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSj.items.map((it) => {
                      const calc = hitungBarisFaktur(
                        it.qty,
                        it.hargaSatuan,
                        it.diskonPersen,
                        tarifPpnDefault,
                      );
                      return (
                        <tr key={it.pengirimanItemId}>
                          <td className={TABLE_CELL_CLASS}>
                            <div className="font-medium">{it.produkNama}</div>
                            <div className={META_CLASS}>
                              {it.produkKode} · {it.satuanKode}
                            </div>
                          </td>
                          <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                            {formatAngka(it.qty)}
                          </td>
                          <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                            {formatRupiah(it.hargaSatuan)}
                          </td>
                          <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                            {formatAngka(it.diskonPersen)}%
                          </td>
                          <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                            {formatRupiah(calc.total)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className={SPAN_5_CLASS}>
          <section aria-labelledby="ringkasan-tagihan" className={PANEL_CLASS}>
            <PanelHeader
              id="ringkasan-tagihan"
              meta={
                jatuhTempo !== "-" ? `Jatuh tempo: ${formatTanggal(jatuhTempo)}` : "-"
              }
              title="Ringkasan Tagihan"
            />

            <div className="mb-[var(--space-5)]">
              <p className={STAT_LABEL_CLASS}>Total Faktur</p>
              <p className={STAT_KPI_CLASS}>{formatRupiah(totals.total)}</p>
            </div>

            <dl className={TOTALS_CLASS}>
              <div className={TOTAL_ROW_CLASS}>
                <dt>Pelanggan</dt>
                <dd className="m-0 font-semibold">
                  {selectedSj ? selectedSj.pelangganNama : "-"}
                </dd>
              </div>
              <div className={TOTAL_ROW_CLASS}>
                <dt>DPP</dt>
                <dd className={NUMERIC_CLASS}>{formatRupiah(totals.dpp)}</dd>
              </div>
              <div className={TOTAL_ROW_CLASS}>
                <dt>PPN ({(tarifPpnDefault * 100).toFixed(0)}%)</dt>
                <dd className={NUMERIC_CLASS}>{formatRupiah(totals.ppn)}</dd>
              </div>
              <div className={TOTAL_ROW_STRONG_CLASS}>
                <dt>Total Piutang</dt>
                <dd className={NUMERIC_CLASS}>{formatRupiah(totals.total)}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <div className={ACTION_BAR_CLASS}>
        <FormFooter
          busy={isPending}
          busyLabel="Menyimpan…"
          cancelHref={PATH_FAKTUR}
          cancelLabel="Batal"
          className="w-full justify-between"
          submitDisabled={!selectedSj}
          submitLabel="Simpan Draf Faktur"
        >
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={PATH_FAKTUR}
          >
            ← Daftar Faktur
          </Link>
        </FormFooter>
      </div>
    </form>
  );
}
