"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { ajukanBahan } from "@/modules/produksi/actions";
import { hitungKebutuhanBahan } from "@/modules/produksi/kebutuhan-bahan";
import { muatFormBahan } from "@/modules/produksi/queries-pembelian-laporan";
import type { PembelianFormData } from "./types";


const STATUS_PR_AKTIF = ["DIAJUKAN", "MENUNGGU_PERSETUJUAN", "REVISI", "DISETUJUI"];
const BULAN_LENGKAP_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatTanggalDeadline(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return `${isoDate} · 07.00`;
  return `${d} ${BULAN_LENGKAP_ID[m - 1]} ${y} · 07.00`;
}

function parseTonInput(val: string): number {
  const cleaned = val.replace(/ton/gi, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

interface FormErrors {
  jumlahBanner?: string;
  jumlahField?: string;
  deadlineBanner?: string;
  deadlineField?: string;
}

function AjukanPembelianBahanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const spkQuery = (searchParams.get("spk") ?? "").toLowerCase();
  const [data, setData] = useState<PembelianFormData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!spkQuery) return;
    let aktif = true;
    muatFormBahan(spkQuery).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) setError(hasil.message);
      else setData(hasil.data);
    });
    return () => {
      aktif = false;
    };
  }, [spkQuery]);

  const targetSpk = data?.spk ?? null;
  const relatedBom = data?.bom ?? null;
  const prList = data?.pr ?? [];

  const bahanSummary = useMemo(
    () =>
      targetSpk && relatedBom
        ? hitungKebutuhanBahan(targetSpk.jumlahLembar, relatedBom, data?.stokTon ?? null)
        : null,
    [targetSpk, relatedBom, data?.stokTon],
  );

  const [customJumlahDiminta, setCustomJumlahDiminta] = useState<string | null>(null);
  const jumlahDiminta = customJumlahDiminta ?? bahanSummary?.kekuranganText ?? "";
  const setJumlahDiminta = (val: string) => setCustomJumlahDiminta(val);

  const [customDeadline, setCustomDeadline] = useState<string | null>(null);
  const dibutuhkanPalingLambat =
    customDeadline ?? targetSpk?.tanggalSelesaiISO ?? "";
  const setDibutuhkanPalingLambat = (val: string) => setCustomDeadline(val);

  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});

  const STATUS_PR_AKTIF = ["DIAJUKAN", "MENUNGGU_PERSETUJUAN", "REVISI", "DISETUJUI"];
  const existingPrForSpk = useMemo(
    () =>
      prList.find(
        (pr) =>
          pr.nomorSpk.toLowerCase() === targetSpk?.nomorSpk.toLowerCase() &&
          STATUS_PR_AKTIF.includes(pr.statusDokumen),
      ) ?? null,
    [prList, targetSpk?.nomorSpk],
  );

  const formatTonDisplay = (val: number) =>
    `${val.toLocaleString("id-ID", {
      minimumFractionDigits: Number.isInteger(val) ? 0 : 1,
      maximumFractionDigits: 1,
    })} ton`;
  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <ErrorState judul="Data permintaan tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <LoadingState judul="Memuat formulir..." variant="inline" />
      </div>
    );
  }

  if (!targetSpk || !relatedBom || !bahanSummary) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Ajukan pembelian bahan" variant="cycle" />
        <EmptyState
          judul="Perintah produksi atau versi BOM terkait tidak ditemukan."
          variant="inline"
        />
      </div>
    );
  }

  const handleAjukan = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const nextErrors: FormErrors = {};
    const parsedTon = parseTonInput(jumlahDiminta);

    if (Number.isNaN(parsedTon) || parsedTon <= 0) {
      nextErrors.jumlahBanner = "Jumlah diminta harus lebih dari 0 ton.";
      nextErrors.jumlahField = "Jumlah diminta wajib lebih dari 0 ton.";
    } else if (parsedTon > bahanSummary.kekuranganTon + 0.001) {
      nextErrors.jumlahBanner = `Jumlah ${formatTonDisplay(parsedTon)} melebihi kekurangan ${targetSpk.nomorSpk} (${bahanSummary.kekuranganText}). Permintaan hanya untuk selisih kebutuhan dan stok tersedia.`;
      nextErrors.jumlahField = `Maksimal ${bahanSummary.kekuranganText} untuk SPK ini.`;
    }

    if (!dibutuhkanPalingLambat.trim()) {
      nextErrors.deadlineBanner = "Waktu dibutuhkan paling lambat wajib diisi.";
      nextErrors.deadlineField = "Wajib diisi.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    const formData = new FormData();
    formData.set("wo_id", targetSpk.woId);
    formData.set("gudang_id", targetSpk.gudangId);
    formData.set("tanggal_butuh", dibutuhkanPalingLambat.trim());
    formData.set("keterangan", targetSpk.nomorSpk);
    formData.set("produk_id", relatedBom.komponenProdukId);
    formData.set("satuan_id", relatedBom.satuanId);
    formData.set("qty", String(parsedTon));

    startTransition(async () => {
      const hasil = await ajukanBahan(formData);
      if (!hasil.ok) {
        setServerError(hasil.message);
        return;
      }
      router.push(
        `/produksi/pembelian-bahan/daftar?submitted=${encodeURIComponent(hasil.data.nomor)}`,
      );
    });
  };

  const bannerMessages = [
    fieldErrors.jumlahBanner,
    fieldErrors.deadlineBanner,
    serverError,
  ].filter(Boolean) as string[];
  const hasErrors = bannerMessages.length > 0;

  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        title="Ajukan pembelian bahan"
        variant="cycle"
      />

      {hasErrors && (
        <Notice
          title="Permintaan belum bisa diajukan"
          tone="error"
          variant="card"
        >
          <div className="mt-0.5 space-y-0.5 text-[12px]">
            {bannerMessages.map((msg, idx) => (
              <p key={idx}>{msg}</p>
            ))}
          </div>
        </Notice>
      )}

      {/* Form Card: Permintaan bahan */}
      <form onSubmit={handleAjukan}>
        <section className="shadow-card mt-4 rounded-[10px] border border-transparent bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[color:var(--ink-900)]">
            Permintaan bahan
          </h2>
          <p className="mt-1 text-xs text-[color:var(--text-muted)]">* Wajib diisi.</p>

          <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            {/* Kiri Atas: Perintah produksi (Read-only) */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Perintah produksi
              </label>
              <input
                type="text"
                readOnly
                value={`${targetSpk.nomorSpk} · ${targetSpk.produkNama} · ${targetSpk.jumlahLembar.toLocaleString("id-ID")} lembar`}
                className="mt-1.5 w-full cursor-default rounded-[8px] border border-[color:var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[color:var(--ink-900)] outline-none"
              />
            </div>

            {/* Kanan Atas: Bahan (Read-only) */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Bahan
              </label>
              <input
                type="text"
                readOnly
                value={`${relatedBom.komponenNama} · ${relatedBom.komponenKode}`}
                className="shadow-card mt-1.5 w-full cursor-default rounded-[8px] border border-transparent bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[color:var(--ink-900)] outline-none"
              />
            </div>

            {/* Kiri Bawah: Jumlah diminta * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Jumlah diminta *
              </label>
              <input
                type="text"
                value={jumlahDiminta}
                disabled={Boolean(existingPrForSpk)}
                onChange={(e) => {
                  setJumlahDiminta(e.target.value);
                  if (fieldErrors.jumlahBanner || fieldErrors.jumlahField) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      jumlahBanner: undefined,
                      jumlahField: undefined,
                    }));
                  }
                }}
                placeholder={`Contoh: ${bahanSummary.kekuranganText}`}
                className={`mt-1.5 w-full rounded-[8px] border px-3.5 py-2 text-[13px] text-[color:var(--ink-900)] transition outline-none ${
                  existingPrForSpk
                    ? "cursor-not-allowed border-[color:var(--border-subtle)] bg-[var(--bg-subtle)]"
                    : fieldErrors.jumlahField
                      ? "border-[color:var(--status-danger-text)] bg-white focus:ring-2 focus:ring-[color:var(--status-danger-text)]/15"
                      : "border-[color:var(--border-subtle)] bg-white focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
                }`}
              />
              {fieldErrors.jumlahField ? (
                <p className="mt-1.5 text-[11px] font-medium text-[color:var(--status-danger-text)]">
                  {fieldErrors.jumlahField}
                </p>
              ) : (
                <p className="shadow-card mt-1.5 text-[11px] border-transparent leading-relaxed text-[color:var(--text-muted)]">
                  Kebutuhan {bahanSummary.kebutuhanText} − tersedia{" "}
                  {bahanSummary.tersediaTonText}. Hanya kekurangan yang diminta;
                  Purchasing memeriksa, Manajemen menyetujui.
                </p>
              )}
            </div>

            {/* Kanan Bawah: Dibutuhkan paling lambat * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Dibutuhkan paling lambat *
              </label>
              <input
                type="date"
                value={dibutuhkanPalingLambat}
                disabled={Boolean(existingPrForSpk)}
                onChange={(e) => {
                  setDibutuhkanPalingLambat(e.target.value);
                  if (
                    fieldErrors.deadlineBanner ||
                    fieldErrors.deadlineField
                  ) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      deadlineBanner: undefined,
                      deadlineField: undefined,
                    }));
                  }
                }}
                className={`mt-1.5 w-full rounded-[8px] border px-3.5 py-2 text-[13px] text-[color:var(--ink-900)] transition outline-none ${
                  existingPrForSpk
                    ? "cursor-not-allowed border-[color:var(--border-subtle)] bg-[var(--bg-subtle)]"
                    : fieldErrors.deadlineField
                      ? "border-[color:var(--status-danger-text)] bg-white focus:ring-2 focus:ring-[color:var(--status-danger-text)]/15"
                      : "border-[color:var(--border-subtle)] bg-white focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
                }`}
              />
              {fieldErrors.deadlineField && (
                <p className="mt-1.5 text-[11px] font-medium text-[color:var(--status-danger-text)]">
                  {fieldErrors.deadlineField}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Action Buttons Row */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!existingPrForSpk ? (
            <>
              <button
                type="submit"
                disabled={pending}
                className="rounded-[8px] bg-[var(--brand-500)] px-4 py-2 text-[13px] font-semibold text-[color:var(--text-on-brand)] shadow-2xs transition-all duration-150 ease-out hover:bg-[var(--brand-600)] hover:text-[color:var(--text-on-brand-pressed)] active:scale-[0.98]"
              >
                Ajukan
              </button>

              <Link
                href={`/produksi/perintah-produksi/${targetSpk.nomorSpk.toLowerCase()}`}
                className="rounded-[8px] border border-[color:var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[color:var(--ink-900)] transition-all duration-150 ease-out hover:bg-slate-50 active:scale-[0.98]"
              >
                Batal
              </Link>


            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/produksi/pembelian-bahan/daftar"
                className="rounded-[8px] bg-[var(--brand-500)] px-4 py-2 text-[13px] font-semibold text-[color:var(--text-on-brand)] shadow-2xs transition-all duration-150 ease-out hover:bg-[var(--brand-600)] hover:text-[color:var(--text-on-brand-pressed)] active:scale-[0.98]"
              >
                Lihat daftar permintaan ({existingPrForSpk.nomorPr})
              </Link>
              <Link
                href={`/produksi/perintah-produksi/${targetSpk.nomorSpk.toLowerCase()}`}
                className="rounded-[8px] border border-[color:var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[color:var(--ink-900)] transition-all duration-150 ease-out hover:bg-slate-50 active:scale-[0.98]"
              >
                Kembali ke {targetSpk.nomorSpk}
              </Link>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

export function PembelianBahanScreen() {
  return (
    <Suspense fallback={<LoadingState judul="Memuat formulir..." variant="inline" />}>
      <AjukanPembelianBahanContent />
    </Suspense>
  );
}
