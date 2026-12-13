"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Select, Table, TableCard } from "@/components/ui";
import { DatePickerField } from "@/components/ui/datepicker";
import { tarifUntukTanggal, type VersiTarifPpn } from "@/core/pajak/calc";
import { hariIniJakarta } from "@/lib/format/date";
import { ErrorToast } from "@/components/ui/error-toast";
import { createFakturAction } from "../actions";
import {
  hitungBarisFaktur,
  hitungJatuhTempo,
  hitungTotalFaktur,
} from "../calc";
import { PATH_FAKTUR } from "../constants";
import { formatAngka, formatRupiah, formatTanggal } from "../format";
import styles from "../faktur.module.css";
import type { PengirimanSiapFakturRef } from "../types";

type FakturFormProps = {
  pengirimanList: PengirimanSiapFakturRef[];
  tarifPpnVersions: readonly VersiTarifPpn[];
};

export function FakturForm({
  pengirimanList,
  tarifPpnVersions,
}: FakturFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const today = hariIniJakarta();
  const [pengirimanId, setPengirimanId] = useState("");
  const [tanggalFaktur, setTanggalFaktur] = useState(today);
  const [terminHari, setTerminHari] = useState("30");
  const [nomorFakturPajak, setNomorFakturPajak] = useState("");

  const tarifPpn = tarifUntukTanggal(tarifPpnVersions, tanggalFaktur);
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

  const totals =
    selectedSj && tarifPpn !== null
      ? hitungTotalFaktur(selectedSj.items, tarifPpn)
      : { dpp: 0, ppn: 0, total: 0 };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!pengirimanId) {
      setErrorMsg("Pengiriman (Surat Jalan) wajib dipilih.");
      return;
    }

    if (tarifPpn === null) {
      setErrorMsg(`Tarif PPN belum tersedia untuk tanggal ${tanggalFaktur}.`);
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
      {errorMsg ? <ErrorToast message={errorMsg} title="Faktur tidak dapat disimpan" /> : null}

      <div className={styles.grid12}>
        {/* Left: Form & Line Items (7 cols) */}
        <div className={styles.span7}>
          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>Informasi Faktur Penjualan</h2>
                <p className={styles.panelSubtitle}>
                  Pilih pengiriman berstatus Dikirim / Diterima yang belum difakturkan.
                </p>
              </div>
            </div>

            <div className={styles.fieldGrid2}>
              <div className={styles.fieldGroup} style={{ gridColumn: "span 2" }}>
                <label className={styles.fieldLabel} htmlFor="pengirimanId">
                  Surat Jalan / Pengiriman{" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <Select
                  id="pengirimanId"
                  isRequired
                  items={pengirimanList.map((sj) => ({
                    id: sj.id,
                    label: `${sj.nomor} — ${sj.pelangganNama} (SO: ${sj.pesananNomor})`,
                  }))}
                  onSelectionChange={(key) =>
                    handleSelectSj(key === null ? "" : String(key))
                  }
                  placeholder="-- Pilih Pengiriman Siap Faktur --"
                  selectedKey={pengirimanId || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="tanggalFaktur">
                  Tanggal Faktur{" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <DatePickerField
                  id="tanggalFaktur"
                  name="tanggalFaktur"
                  onChange={(value) => setTanggalFaktur(value ?? "")}
                  required
                  size="sm"
                  value={tanggalFaktur || null}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="terminHari">
                  Termin Pembayaran (Hari){" "}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <input
                  className={styles.inputControl}
                  id="terminHari"
                  min={0}
                  onChange={(e) => setTerminHari(e.target.value)}
                  required
                  type="number"
                  value={terminHari}
                />
              </div>

              <div className={styles.fieldGroup} style={{ gridColumn: "span 2" }}>
                <label className={styles.fieldLabel} htmlFor="nomorFakturPajak">
                  Nomor Faktur Pajak (Opsional saat Draf, Wajib saat Terbit)
                </label>
                <input
                  className={styles.inputControl}
                  id="nomorFakturPajak"
                  onChange={(e) => setNomorFakturPajak(e.target.value)}
                  placeholder="Input manual nomor seri faktur pajak"
                  type="text"
                  value={nomorFakturPajak}
                />
              </div>
            </div>

            <div className={styles.panelHeader} style={{ marginTop: "var(--space-4)" }}>
              <div>
                <h3 className={styles.panelTitle}>Rincian Barang (Sesuai Qty Kirim)</h3>
              </div>
            </div>

            {!selectedSj ? (
              <p className={styles.emptyState}>
                Pilih surat jalan di atas untuk memuat barang yang dikirim.
              </p>
            ) : (
              <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
                <Table aria-label="Rincian barang faktur" size="sm">
                  <Table.Header>
                    <Table.Head id="produk" label="Produk" />
                    <Table.Head id="qtyKirim" label="Qty Kirim" />
                    <Table.Head id="harga" label="Harga" />
                    <Table.Head id="diskon" label="Diskon" />
                    <Table.Head id="total" label="Total" />
                  </Table.Header>
                  <Table.Body>
                    {selectedSj.items.map((it) => {
                      const calc =
                        tarifPpn === null
                          ? null
                          : hitungBarisFaktur(
                              it.qty,
                              it.hargaSatuan,
                              it.diskonPersen,
                              tarifPpn,
                            );
                      return (
                        <Table.Row id={it.pengirimanItemId} key={it.pengirimanItemId}>
                          <Table.Cell>
                            <div style={{ fontWeight: 500 }}>{it.produkNama}</div>
                            <div
                              style={{
                                color: "var(--text-muted)",
                                fontSize: "var(--font-size-caption)",
                              }}
                            >
                              {it.produkKode} · {it.satuanKode}
                            </div>
                          </Table.Cell>
                          <Table.Cell className="whitespace-nowrap tabular-nums">
                            {formatAngka(it.qty)}
                          </Table.Cell>
                          <Table.Cell className="whitespace-nowrap tabular-nums">
                            {formatRupiah(it.hargaSatuan)}
                          </Table.Cell>
                          <Table.Cell className="whitespace-nowrap tabular-nums">
                            {formatAngka(it.diskonPersen)}%
                          </Table.Cell>
                          <Table.Cell className="whitespace-nowrap tabular-nums">
                            {calc ? formatRupiah(calc.total) : "-"}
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
                <h2 className={styles.panelTitle}>Ringkasan Tagihan</h2>
                <p className={styles.panelSubtitle}>
                  Jatuh tempo: {jatuhTempo !== "-" ? formatTanggal(jatuhTempo) : "-"}
                </p>
              </div>
            </div>

            <div style={{ marginBottom: "var(--space-5)" }}>
              <p className={styles.statLabel}>Total Faktur</p>
              <p className={styles.statKpi}>{formatRupiah(totals.total)}</p>
            </div>

            <dl className={styles.totalsList}>
              <div className={styles.totalRow}>
                <dt>Pelanggan</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>
                  {selectedSj ? selectedSj.pelangganNama : "-"}
                </dd>
              </div>
              <div className={styles.totalRow}>
                <dt>DPP</dt>
                <dd className={styles.numeric}>{formatRupiah(totals.dpp)}</dd>
              </div>
              <div className={styles.totalRow}>
                <dt>
                  {tarifPpn === null
                    ? "PPN (tarif belum tersedia)"
                    : `PPN (${(tarifPpn * 100).toFixed(0)}%)`}
                </dt>
                <dd className={styles.numeric}>{formatRupiah(totals.ppn)}</dd>
              </div>
              <div className={styles.totalRowStrong}>
                <dt>Total Piutang</dt>
                <dd className={styles.numeric}>{formatRupiah(totals.total)}</dd>
              </div>
            </dl>

            <div className={styles.panelActions}>
              <Link className={styles.secondaryButton} href={PATH_FAKTUR}>
                Batal
              </Link>
              <button
                className={styles.primaryButton}
                disabled={isPending || !selectedSj}
                type="submit"
              >
                {isPending ? "Menyimpan..." : "Simpan Draf Faktur"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
