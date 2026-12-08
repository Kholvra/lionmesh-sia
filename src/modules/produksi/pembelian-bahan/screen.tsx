"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { CAPTION_STACK_CLASS, CARD_CLASS, PAGE_CLASS } from "@/components/ui/page-classes";
import { ajukanBahan } from "@/modules/produksi/actions";
import { hitungKebutuhanBahan } from "@/modules/produksi/kebutuhan-bahan";
import { muatFormBahan } from "@/modules/produksi/queries-pembelian-laporan";
import type { PembelianFormData } from "./types";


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
  const [retryCount, setRetryCount] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!spkQuery) return;
    let aktif = true;
    denganBatasMuat(muatFormBahan(spkQuery)).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) setError(hasil.message);
      else setData(hasil.data);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, [spkQuery, retryCount]);
  const handleRetry = () => {
    setError(null);
    setData(null);
    setRetryCount((count) => count + 1);
    router.refresh();
  };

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
      <div className={PAGE_CLASS}>
        <ErrorState
          judul="Data permintaan tidak dapat dimuat."
          teks={error}
          onRetry={handleRetry}
          variant="compact"
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={PAGE_CLASS}>
        <LoadingState judul="Memuat formulir..." variant="inline" />
      </div>
    );
  }

  if (!targetSpk || !relatedBom || !bahanSummary) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Ajukan pembelian bahan" variant="page" />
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
    <div className={PAGE_CLASS}>
      <PageHeader
        title="Ajukan pembelian bahan"
        variant="page"
      />

      {hasErrors && (
        <Notice
          title="Permintaan belum bisa diajukan"
          tone="error"
          variant="card"
        >
          <div className={CAPTION_STACK_CLASS}>
            {bannerMessages.map((msg, idx) => (
              <p key={idx}>{msg}</p>
            ))}
          </div>
        </Notice>
      )}

      {/* Form Card: Permintaan bahan */}
      <Form onSubmit={handleAjukan}>
        <section className={CARD_CLASS}>
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
            Permintaan bahan
          </h2>
          <p className="mt-1 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">* Wajib diisi.</p>

          <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            <FormField label="Perintah produksi" name="perintah_produksi">
              <Input
                readOnly
                type="text"
                value={`${targetSpk.nomorSpk} · ${targetSpk.produkNama} · ${targetSpk.jumlahLembar.toLocaleString("id-ID")} lembar`}
              />
            </FormField>

            <FormField label="Bahan" name="bahan">
              <Input
                readOnly
                type="text"
                value={`${relatedBom.komponenNama} · ${relatedBom.komponenKode}`}
              />
            </FormField>

            <FormField
              error={fieldErrors.jumlahField}
              helpText={`Kebutuhan ${bahanSummary.kebutuhanText} − tersedia ${bahanSummary.tersediaTonText}. Hanya kekurangan yang diminta; Purchasing memeriksa, Manajemen menyetujui.`}
              label="Jumlah diminta"
              name="jumlah_diminta"
              required
            >
              <Input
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
                type="text"
                value={jumlahDiminta}
              />
            </FormField>

            <FormField
              error={fieldErrors.deadlineField}
              label="Dibutuhkan paling lambat"
              name="tanggal_butuh"
              required
            >
              <DatePickerField
                disabled={Boolean(existingPrForSpk)}
                onChange={(iso) => {
                  setDibutuhkanPalingLambat(iso ?? "");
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
                timeZone="Asia/Jakarta"
                value={dibutuhkanPalingLambat || null}
              />
            </FormField>
          </div>
        </section>

        {/* Action Buttons Row */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!existingPrForSpk ? (
            <>
              <Button pending={pending} type="submit">Ajukan</Button>

              <Link
                href={`/produksi/perintah-produksi/${targetSpk.nomorSpk.toLowerCase()}`}
                className={buttonVariants({ variant: "outline" })}
              >
                Batal
              </Link>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/produksi/pembelian-bahan/daftar"
                className={buttonVariants()}
              >
                Lihat daftar permintaan ({existingPrForSpk.nomorPr})
              </Link>
              <Link
                href={`/produksi/perintah-produksi/${targetSpk.nomorSpk.toLowerCase()}`}
                className={buttonVariants({ variant: "outline" })}
              >
                Kembali ke {targetSpk.nomorSpk}
              </Link>
            </div>
          )}
        </div>
      </Form>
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
