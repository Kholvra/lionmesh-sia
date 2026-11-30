"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { PanelHeader } from "@/components/ui/panel-header";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { createPembayaranAction } from "../actions";
import { alokasiFifoPembayaran } from "../calc";
import { METODE_PEMBAYARAN, PATH_PEMBAYARAN } from "../constants";
import { formatRupiah, formatTanggal, hariIniJakarta } from "../format";
import type { PelangganTagihanRef } from "../types";
import {
  ACTION_BAR_CLASS,
  FIELD_CLASS,
  FIELD_GRID_CLASS,
  GRID_12_CLASS,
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
  TOTALS_CLASS,
} from "../ui";

type PembayaranFormProps = {
  pelangganList: PelangganTagihanRef[];
};

export function PembayaranForm({ pelangganList }: PembayaranFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const today = hariIniJakarta();
  const [pelangganId, setPelangganId] = useState("");
  const [tanggal, setTanggal] = useState(today);
  const [nominalStr, setNominalStr] = useState("");
  const [metode, setMetode] = useState<string>("Transfer");
  const [nomorReferensi, setNomorReferensi] = useState("");

  const selectedPel =
    pelangganList.find((p) => p.id === pelangganId) ?? null;

  const nominalNum = Number(nominalStr.replace(",", ".") || 0);
  const previewFifo =
    selectedPel && nominalNum > 0
      ? alokasiFifoPembayaran(nominalNum, selectedPel.fakturTerbuka)
      : { allocations: [], totalAllocated: 0 };

  const allocMap = new Map(
    previewFifo.allocations.map((a) => [a.fakturId, a.nominal]),
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!pelangganId) {
      setErrorMsg("Pelanggan wajib dipilih.");
      return;
    }

    startTransition(async () => {
      const res = await createPembayaranAction({
        pelangganId,
        tanggal,
        nominalStr,
        metode: metode as "Transfer" | "Giro",
        nomorReferensi: nomorReferensi || null,
      });

      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        router.push(`${PATH_PEMBAYARAN}/${encodeURIComponent(res.data.nomor)}`);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      {errorMsg ? (
        <Notice className="mb-[var(--space-4)]" tone="error">
          {errorMsg}
        </Notice>
      ) : null}

      {pelangganList.length === 0 ? (
        <EmptyState
          judul="Belum ada pelanggan dengan tagihan terbuka"
          teks="Penerimaan pembayaran baru dapat dicatat setelah ada faktur terbuka."
          variant="compact"
        />
      ) : null}

      <div className={GRID_12_CLASS}>
        <div className={SPAN_7_CLASS}>
          <div className={PANEL_CLASS}>
            <PanelHeader
              meta="Hanya mendukung metode Transfer atau Giro (tanpa kelebihan bayar)."
              title="Data Penerimaan Pembayaran"
            />

            <div className={FIELD_GRID_CLASS}>
              <div className="col-span-2">
                <FormField
                  id="pelangganId"
                  label="Pelanggan"
                  name="pelangganId"
                  required
                >
                  <Select
                    id="pelangganId"
                    isDisabled={pelangganList.length === 0}
                    items={[
                      { id: "", label: "-- Pilih Pelanggan dengan Tagihan Terbuka --" },
                      ...pelangganList.map((p) => ({
                        id: p.id,
                        label: `${p.kodePelanggan} — ${p.nama} (Tagihan: ${formatRupiah(p.totalTagihanTerbuka)})`,
                      })),
                    ]}
                    name="pelangganId"
                    onSelectionChange={(key) =>
                      setPelangganId(key === null ? "" : String(key))
                    }
                    placeholder="Pilih pelanggan dengan tagihan terbuka"
                    selectedKey={pelangganId}
                  >
                    {(item) => <Select.Item {...item} />}
                  </Select>
                </FormField>
              </div>

              <FormField
                id="tanggal"
                label="Tanggal Penerimaan"
                name="tanggal"
                required
              >
                <Input
                  id="tanggal"
                  name="tanggal"
                  onChange={(e) => setTanggal(e.target.value)}
                  required
                  type="date"
                  value={tanggal}
                />
              </FormField>

              <FormField id="metode" label="Metode Pembayaran" name="metode" required>
                <Select
                  id="metode"
                  items={METODE_PEMBAYARAN.map((m) => ({ id: m, label: m }))}
                  name="metode"
                  onSelectionChange={(key) => {
                    if (key !== null) setMetode(String(key));
                  }}
                  placeholder="Pilih metode pembayaran"
                  selectedKey={metode}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </FormField>

              <FormField
                helpText="Maksimal 2 angka desimal."
                id="nominalStr"
                label="Nominal Pembayaran (Rp)"
                name="nominalStr"
                required
              >
                <Input
                  id="nominalStr"
                  name="nominalStr"
                  onChange={(e) => setNominalStr(e.target.value)}
                  placeholder="0.00"
                  required
                  type="text"
                  value={nominalStr}
                />
              </FormField>

              <FormField
                id="nomorReferensi"
                label="Nomor Referensi / Giro"
                name="nomorReferensi"
              >
                <Input
                  id="nomorReferensi"
                  name="nomorReferensi"
                  onChange={(e) => setNomorReferensi(e.target.value)}
                  placeholder="No. referensi transfer / bilyet giro"
                  type="text"
                  value={nomorReferensi}
                />
              </FormField>
            </div>

            <PanelHeader
              className="mt-[var(--space-4)]"
              title="Simulasi Alokasi FIFO (Tertua Dulu)"
            />

            {!selectedPel ? (
              <EmptyState
                judul="Pilih pelanggan terlebih dahulu"
                teks="Daftar faktur terbuka dan simulasi alokasi otomatis akan ditampilkan di sini."
                variant="compact"
              />
            ) : selectedPel.fakturTerbuka.length === 0 ? (
              <EmptyState
                judul="Tidak ada faktur terbuka"
                teks="Pelanggan ini belum memiliki faktur dengan sisa tagihan."
                variant="compact"
              />
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEAD_CLASS}>No. Faktur</th>
                      <th className={TABLE_HEAD_CLASS}>Tanggal</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>
                        Sisa Tagihan
                      </th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>
                        Estimasi Alokasi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedPel.fakturTerbuka.map((f) => {
                      const est = allocMap.get(f.id) ?? 0;
                      return (
                        <tr key={f.id}>
                          <td className={`${TABLE_CELL_CLASS} font-medium`}>
                            {f.nomor}
                          </td>
                          <td className={TABLE_CELL_CLASS}>
                            {formatTanggal(f.tanggalFaktur)}
                          </td>
                          <td
                            className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}
                          >
                            {formatRupiah(f.sisaPiutang)}
                          </td>
                          <td
                            className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS} ${
                              est > 0
                                ? "font-bold text-[color:var(--status-success-text)]"
                                : "font-normal text-[color:var(--text-muted)]"
                            }`}
                          >
                            {formatRupiah(est)}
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
              meta="Status awal DICATAT (belum mengubah piutang/jurnal sebelum diverifikasi)."
              title="Ringkasan Penerimaan"
            />

            <div className={`${FIELD_CLASS} mb-[var(--space-5)]`}>
              <p className={STAT_LABEL_CLASS}>Nominal Dicatat</p>
              <p className={STAT_KPI_CLASS}>
                {formatRupiah(Number.isNaN(nominalNum) ? 0 : nominalNum)}
              </p>
            </div>

            <dl className={TOTALS_CLASS}>
              <div className={TOTAL_ROW_CLASS}>
                <dt className="text-[color:var(--text-secondary)]">
                  Total Tagihan Terbuka
                </dt>
                <dd className={`${NUMERIC_CLASS} m-0 font-semibold`}>
                  {formatRupiah(selectedPel?.totalTagihanTerbuka ?? 0)}
                </dd>
              </div>
              <div className={TOTAL_ROW_CLASS}>
                <dt className="text-[color:var(--text-secondary)]">
                  Estimasi Teralokasi
                </dt>
                <dd className={`${NUMERIC_CLASS} m-0 font-semibold`}>
                  {formatRupiah(previewFifo.totalAllocated)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <div className={ACTION_BAR_CLASS}>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={PATH_PEMBAYARAN}
        >
          ← Daftar Pembayaran
        </Link>

        <FormFooter
          busy={isPending}
          cancelHref={PATH_PEMBAYARAN}
          className="justify-end"
          submitDisabled={isPending || !selectedPel}
          submitLabel={isPending ? "Menyimpan..." : "Catat Pembayaran"}
        />
      </div>
    </form>
  );
}
