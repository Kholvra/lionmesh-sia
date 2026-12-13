"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Select, Table, TableCard } from "@/components/ui";
import { DatePickerField } from "@/components/ui/datepicker";
import { ErrorToast } from "@/components/ui/error-toast";
import { createPembayaranAction } from "../actions";
import { alokasiFifoPembayaran } from "../calc";
import { METODE_PEMBAYARAN, PATH_PEMBAYARAN } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import styles from "../pembayaran.module.css";
import type { PelangganTagihanRef } from "../types";

type PembayaranFormProps = {
  pelangganList: PelangganTagihanRef[];
};

export function PembayaranForm({ pelangganList }: PembayaranFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const today = new Date().toISOString().split("T")[0];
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
      {errorMsg ? <ErrorToast message={errorMsg} title="Pembayaran tidak dapat disimpan" /> : null}

      <div className={styles.grid12}>
        {/* Left: Form + Open Invoices Preview (7 cols) */}
        <div className={styles.span7}>
          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>Data Penerimaan Pembayaran</h2>
                <p className={styles.panelSubtitle}>
                  Hanya mendukung metode Transfer atau Giro (tanpa kelebihan bayar).
                </p>
              </div>
            </div>

            <div className={styles.fieldGrid2}>
              <div className={styles.fieldGroup} style={{ gridColumn: "span 2" }}>
                <label className={styles.fieldLabel} htmlFor="pelangganId">
                  Pelanggan{" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <Select
                  id="pelangganId"
                  isRequired
                  items={pelangganList.map((p) => ({
                    id: p.id,
                    label: `${p.kodePelanggan} — ${p.nama} (Tagihan: ${formatRupiah(p.totalTagihanTerbuka)})`,
                  }))}
                  onSelectionChange={(key) =>
                    setPelangganId(key === null ? "" : String(key))
                  }
                  placeholder="-- Pilih Pelanggan dengan Tagihan Terbuka --"
                  selectedKey={pelangganId || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="tanggal">
                  Tanggal Penerimaan{" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <DatePickerField
                  id="tanggal"
                  name="tanggal"
                  onChange={(value) => setTanggal(value ?? "")}
                  required
                  size="sm"
                  value={tanggal || null}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="metode">
                  Metode Pembayaran{" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <Select
                  id="metode"
                  isRequired
                  items={METODE_PEMBAYARAN.map((m) => ({ id: m, label: m }))}
                  onSelectionChange={(key) => {
                    if (key != null) setMetode(String(key));
                  }}
                  selectedKey={metode}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="nominalStr">
                  Nominal Pembayaran (Rp){" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <input
                  className={styles.inputControl}
                  id="nominalStr"
                  onChange={(e) => setNominalStr(e.target.value)}
                  placeholder="0.00"
                  required
                  type="text"
                  value={nominalStr}
                />
                <p className={styles.fieldHint}>Maksimal 2 angka desimal.</p>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="nomorReferensi">
                  Nomor Referensi / Giro
                </label>
                <input
                  className={styles.inputControl}
                  id="nomorReferensi"
                  onChange={(e) => setNomorReferensi(e.target.value)}
                  placeholder="No. referensi transfer / bilyet giro"
                  type="text"
                  value={nomorReferensi}
                />
              </div>
            </div>

            <div className={styles.panelHeader} style={{ marginTop: "var(--space-4)" }}>
              <div>
                <h3 className={styles.panelTitle}>
                  Simulasi Alokasi FIFO (Tertua Dulu)
                </h3>
              </div>
            </div>

            {!selectedPel ? (
              <p className={styles.emptyState}>
                Pilih pelanggan untuk melihat daftar faktur terbuka dan simulasi
                alokasi otomatis.
              </p>
            ) : (
              <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
                <Table aria-label="Simulasi alokasi FIFO faktur terbuka" size="sm">
                  <Table.Header>
                    <Table.Head id="nomor" label="No. Faktur" />
                    <Table.Head id="tanggal" label="Tanggal" />
                    <Table.Head id="sisaTagihan" label="Sisa Tagihan" />
                    <Table.Head id="estimasi" label="Estimasi Alokasi" />
                  </Table.Header>
                  <Table.Body>
                    {selectedPel.fakturTerbuka.map((f) => {
                      const est = allocMap.get(f.id) ?? 0;
                      return (
                        <Table.Row id={f.id} key={f.id}>
                          <Table.Cell className="font-medium">{f.nomor}</Table.Cell>
                          <Table.Cell>{formatTanggal(f.tanggalFaktur)}</Table.Cell>
                          <Table.Cell className="whitespace-nowrap tabular-nums">
                            {formatRupiah(f.sisaPiutang)}
                          </Table.Cell>
                          <Table.Cell
                            className="whitespace-nowrap tabular-nums"
                            style={{
                              fontWeight: est > 0 ? 700 : 400,
                              color:
                                est > 0
                                  ? "var(--status-success-text)"
                                  : "var(--text-muted)",
                            }}
                          >
                            {formatRupiah(est)}
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table>
              </TableCard.Root>
            )}
          </div>
        </div>

        {/* Right: Read-only Summary (5 cols) */}
        <div className={styles.span5}>
          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>Ringkasan Penerimaan</h2>
                <p className={styles.panelSubtitle}>
                  Draf belum mengubah piutang atau jurnal sampai diverifikasi
                  Accounting.
                </p>
              </div>
            </div>

            <div style={{ marginBottom: "var(--space-5)" }}>
              <p className={styles.statLabel}>Nominal Dicatat</p>
              <p className={styles.statKpi}>
                {formatRupiah(Number.isNaN(nominalNum) ? 0 : nominalNum)}
              </p>
            </div>

            <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <dt style={{ color: "var(--text-secondary)" }}>Total Tagihan Terbuka</dt>
                <dd className={styles.numeric} style={{ margin: 0, fontWeight: 600 }}>
                  {formatRupiah(selectedPel?.totalTagihanTerbuka ?? 0)}
                </dd>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <dt style={{ color: "var(--text-secondary)" }}>Estimasi Teralokasi</dt>
                <dd className={styles.numeric} style={{ margin: 0, fontWeight: 600 }}>
                  {formatRupiah(previewFifo.totalAllocated)}
                </dd>
              </div>
            </dl>

            <div className={styles.panelActions}>
              <Link className={styles.secondaryButton} href={PATH_PEMBAYARAN}>
                Batal
              </Link>
              <button
                className={styles.primaryButton}
                disabled={isPending || !selectedPel}
                type="submit"
              >
                {isPending ? "Menyimpan..." : "Catat Pembayaran"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
