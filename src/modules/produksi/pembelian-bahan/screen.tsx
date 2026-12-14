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
import { Select } from "@/components/ui/select/select";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { CAPTION_STACK_CLASS, PAGE_CLASS } from "@/components/ui/page-classes";
import { ajukanBahan } from "@/modules/produksi/actions";
import { konversiTonKeQtySatuan } from "@/modules/produksi/satuan-stok";
import { muatFormBahan } from "@/modules/produksi/queries-pembelian-laporan";
import { jumlahMelebihiKekurangan, parseTonInput } from "./calc";
import type { PembelianFormData } from "./types";


const STATUS_PR_AKTIF = ["DIAJUKAN", "MENUNGGU_PERSETUJUAN", "REVISI", "DISETUJUI"];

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
  const prList = data?.pr;
  const woId = targetSpk?.woId;

  const komponenList = useMemo(
    () => data?.komponen.filter((item) => item.kekuranganTon > 0) ?? [],
    [data?.komponen],
  );
  const [selectedKomponenId, setSelectedKomponenId] = useState("");
  const komponenTerpilih =
    komponenList.find((item) => item.produkId === selectedKomponenId) ??
    komponenList[0] ??
    null;

  const [customJumlahDiminta, setCustomJumlahDiminta] = useState<string | null>(null);
  const jumlahDefault = komponenTerpilih?.kekuranganText.replace(/\s*ton$/i, "") ?? "";
  const jumlahDiminta = customJumlahDiminta ?? jumlahDefault;
  const setJumlahDiminta = (val: string) => setCustomJumlahDiminta(val);

  const [customDeadline, setCustomDeadline] = useState<string | null>(null);
  const dibutuhkanPalingLambat =
    customDeadline ?? targetSpk?.tanggalSelesaiISO ?? "";
  const setDibutuhkanPalingLambat = (val: string) => setCustomDeadline(val);

  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});

  const existingPrForSpk = useMemo(
    () => prList?.find(
      (pr) => pr.woId === woId && STATUS_PR_AKTIF.includes(pr.statusDokumen),
    ),
    [prList, woId],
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

  if (!targetSpk || (!existingPrForSpk && (!relatedBom || data.komponen.length === 0))) {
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

  const spkHref = `/produksi/perintah-produksi/${targetSpk.nomorSpk.toLowerCase()}`;
  if (existingPrForSpk || !komponenTerpilih) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Ajukan pembelian bahan" variant="page" />
        <Notice
          title={existingPrForSpk ? "Sudah ada permintaan aktif" : "Bahan cukup"}
          tone="info"
          variant="card"
        >
          <p>
            {existingPrForSpk
              ? `Permintaan bahan ${existingPrForSpk.nomorPr} untuk SPK ini masih aktif. Tidak perlu mengajukan lagi.`
              : "Stok mencukupi kebutuhan bahan SPK ini. Tidak perlu mengajukan pembelian."}
          </p>
        </Notice>
        <div>
          <Link href={spkHref} className={buttonVariants({ variant: "outline" })}>
            Kembali
          </Link>
        </div>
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
    } else if (jumlahMelebihiKekurangan(parsedTon, komponenTerpilih.kekuranganTon)) {
      nextErrors.jumlahBanner = `Jumlah ${formatTonDisplay(parsedTon)} melebihi kekurangan ${targetSpk.nomorSpk} (${komponenTerpilih.kekuranganText}). Permintaan hanya untuk selisih kebutuhan dan stok tersedia.`;
      nextErrors.jumlahField = `Maksimal ${komponenTerpilih.kekuranganText} untuk SPK ini.`;
    }

    if (!dibutuhkanPalingLambat.trim()) {
      nextErrors.deadlineBanner = "Waktu dibutuhkan paling lambat wajib diisi.";
      nextErrors.deadlineField = "Wajib diisi.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const qtySatuan = konversiTonKeQtySatuan(parsedTon, komponenTerpilih.satuanKode);
    if (qtySatuan === null) {
      setFieldErrors({
        jumlahField: "Satuan komponen belum didukung untuk permintaan bahan.",
      });
      return;
    }

    setFieldErrors({});
    const formData = new FormData();
    formData.set("wo_id", targetSpk.woId);
    formData.set("gudang_id", targetSpk.gudangId);
    formData.set("tanggal_butuh", dibutuhkanPalingLambat.trim());
    formData.set("keterangan", targetSpk.nomorSpk);
    formData.set("produk_id", komponenTerpilih.produkId);
    formData.set("satuan_id", komponenTerpilih.satuanId);
    formData.set("qty", qtySatuan);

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
        description="Ajukan kekurangan bahan untuk satu perintah produksi; Purchasing memeriksa lalu Manajemen menyetujui."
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
      <Form className="mt-4" onSubmit={handleAjukan}>
        <div className="shadow-card overflow-hidden rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)]">
          <section className="px-5 py-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
                Permintaan bahan
              </h2>
              <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-danger-text)]">* Wajib diisi.</span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            <div className="grid gap-[var(--space-1)]">
              <p className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)]">
                Perintah produksi
              </p>
              <p className="text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)]">
                {`${targetSpk.nomorSpk} · ${targetSpk.produkNama} · ${targetSpk.jumlahLembar.toLocaleString("id-ID")} lembar`}
              </p>
            </div>

            <FormField label="Bahan" name="komponen" required>
              <Select
                items={komponenList.map((item) => ({
                  id: item.produkId,
                  label: `${item.nama} · ${item.kode}`,
                  supportingText: `Kurang ${item.kekuranganText}`,
                }))}
                onSelectionChange={(key) => {
                  setSelectedKomponenId(key == null ? "" : String(key));
                  setCustomJumlahDiminta(null);
                }}
                placeholder="Pilih komponen"
                selectedKey={komponenTerpilih?.produkId ?? null}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>

            <FormField
              error={fieldErrors.jumlahField}
              label="Jumlah diminta"
              name="jumlah_diminta"
              required
            >
              <Input
                inputMode="decimal"
                onChange={(e) => {
                  setJumlahDiminta(e.target.value.replace(/ton/gi, "").trim());
                  if (fieldErrors.jumlahBanner || fieldErrors.jumlahField) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      jumlahBanner: undefined,
                      jumlahField: undefined,
                    }));
                  }
                }}
                placeholder={`Contoh: ${jumlahDefault}`}
                trailingAdornment={<span aria-hidden="true">ton</span>}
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

          {/* Action Buttons Row stays inside the card. */}
          <div className="flex flex-wrap items-center gap-3 px-5 py-3">
            <Button pending={pending} type="submit">Ajukan</Button>

            <Link href={spkHref} className={buttonVariants({ variant: "outline" })}>
              Batal
            </Link>
          </div>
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
