
"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { Notice } from "@/components/ui/alert/notice";
import { DatePickerField } from "@/components/ui/datepicker";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { CAPTION_STACK_CLASS, CARD_CLASS, PAGE_CLASS } from "@/components/ui/page-classes";
import { simpanBomVersi } from "@/modules/produksi/actions";
import { muatBomForm } from "@/modules/produksi/queries";
import type { BomFormData } from "./types";

/** Digits only; the % sign is an adornment, but a pasted "1%" is still accepted. */
function parsePercent(val: string): number {
  const num = parseFloat(val.replace("%", "").replace(",", ".").trim());
  return Number.isFinite(num) ? num : NaN;
}

/** Digits only in kilograms; a pasted "kg" from an old value is still accepted. */
function parseKg(val: string): number {
  const cleaned = val.replace(/kg/gi, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

interface FieldErrors {
  produk?: string;
  berlakuMulai?: string;
  toleransiScrap?: string;
  toleransiReject?: string;
  jumlahPerLembar?: string;
  komponen?: string;
}

function VersiBomBaruContent() {
  const searchParams = useSearchParams();
  const kodeParam = searchParams.get("mode") === "new" ? null : searchParams.get("kode") || null;
  return <BomForm key={kodeParam} kodeParam={kodeParam} />;
}

function BomForm({ kodeParam }: { kodeParam: string | null }) {
  const router = useRouter();
  const isCreateNewBomMode = kodeParam === null;
  const [data, setData] = useState<BomFormData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [selectedProdukLabel, setSelectedProdukLabel] = useState("");
  const [berlakuMulaiISO, setBerlakuMulaiISO] = useState("");
  const [toleransiScrap, setToleransiScrap] = useState("");
  const [toleransiReject, setToleransiReject] = useState("");
  const [jumlahPerLembar, setJumlahPerLembar] = useState("");
  const [komponenLabel, setKomponenLabel] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    let aktif = true;
    denganBatasMuat(muatBomForm(isCreateNewBomMode)).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) {
        setError(hasil.message);
        return;
      }
      setData(hasil.data);
      const yangAda = kodeParam
        ? hasil.data.bomList.find(
            (item) => item.produkKode.toLowerCase() === kodeParam.toLowerCase(),
          ) ?? null
        : null;
      setSelectedProdukLabel(
        yangAda
          ? `${yangAda.produkNama} · ${yangAda.produkKode}`
          : !isCreateNewBomMode && hasil.data.produkOptions[0]
            ? `${hasil.data.produkOptions[0].nama} · ${hasil.data.produkOptions[0].kode}`
            : "",
      );
      setToleransiScrap(yangAda?.toleransiScrap ?? "");
      // % and kg are adornments, so the state keeps only the number.
      setToleransiReject(yangAda ? yangAda.toleransiReject.replace("%", "").trim() : "");
      setJumlahPerLembar(
        yangAda
          ? yangAda.jumlahPerLembarKg.toLocaleString("id-ID", { minimumFractionDigits: 1 })
          : "",
      );
      setKomponenLabel(
        yangAda
          ? `${yangAda.komponenNama} · ${yangAda.komponenKode}`
          : hasil.data.bahanOptions[0]
            ? `${hasil.data.bahanOptions[0].nama} · ${hasil.data.bahanOptions[0].kode}`
            : "",
      );
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, [isCreateNewBomMode, kodeParam]);

  const existingBom = useMemo(
    () => kodeParam
      ? data?.bomList.find((item) => item.produkKode.toLowerCase() === kodeParam.trim().toLowerCase()) ?? null
      : null,
    [data, kodeParam],
  );

  const nextVersionNumber = (existingBom?.versiNumber ?? 0) + 1;
  const currentProdukName = existingBom?.produkNama ?? selectedProdukLabel.split(" · ")[0] ?? "";

  const komponenTerpilih = data?.bahanOptions.find(
    (item) => `${item.nama} · ${item.kode}` === komponenLabel,
  );
  const satuanKomponen = komponenTerpilih?.satuanKode || "kg";

  const handleSaveVersion = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FieldErrors = {};

    if (isCreateNewBomMode && !selectedProdukLabel) {
      nextErrors.produk = "Produk wajib dipilih.";
    }

    if (!berlakuMulaiISO) {
      nextErrors.berlakuMulai = "Tanggal berlaku mulai wajib diisi.";
    } else if (existingBom && berlakuMulaiISO <= existingBom.berlakuDariISO) {
      nextErrors.berlakuMulai = `Berlaku mulai harus setelah ${existingBom.berlakuDari} dan tidak boleh sama.`;
    }

    const scrapVal = parsePercent(toleransiScrap);
    if (Number.isNaN(scrapVal) || scrapVal < 0 || scrapVal >= 100) {
      nextErrors.toleransiScrap = "Toleransi scrap harus bernilai 0% sampai < 100%.";
    }

    const rejectVal = parsePercent(toleransiReject);
    if (Number.isNaN(rejectVal) || rejectVal < 0 || rejectVal >= 100) {
      nextErrors.toleransiReject = "Toleransi reject harus bernilai 0% sampai < 100%.";
    }

    const qtyKgVal = parseKg(jumlahPerLembar);
    if (Number.isNaN(qtyKgVal) || qtyKgVal <= 0) {
      nextErrors.jumlahPerLembar = "Jumlah komponen harus lebih dari nol.";
    }

    if (!komponenLabel) {
      nextErrors.komponen = "Komponen bahan baku wajib dipilih.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setServerError(null);

    const produkId =
      existingBom?.produkId ??
      data?.produkOptions.find(
        (item) => `${item.nama} · ${item.kode}` === selectedProdukLabel,
      )?.id;
    const komponen = data?.bahanOptions.find(
      (item) => `${item.nama} · ${item.kode}` === komponenLabel,
    );
    if (!produkId || !komponen) {
      setServerError("Produk atau komponen tidak ditemukan pada data master.");
      return;
    }

    const formData = new FormData();
    formData.set("produk_id", produkId);
    formData.set("berlaku_dari", berlakuMulaiISO);
    formData.set("toleransi_scrap", String(scrapVal));
    formData.set("toleransi_reject", String(rejectVal));
    formData.set("komponen_produk_id", komponen.id);
    formData.set("satuan_id", komponen.satuanId || existingBom?.satuanId || "");
    formData.set("qty_per_unit", String(qtyKgVal));
    formData.set("urutan", "1");

    startTransition(async () => {
      const hasil = await simpanBomVersi(formData);
      if (!hasil.ok) {
        setServerError(hasil.message);
        return;
      }
      router.push("/produksi/bom-produk");
    });
  };

  const activeErrorMessages = [
    ...Object.values(fieldErrors).filter(Boolean),
    ...(serverError ? [serverError] : []),
  ] as string[];
  const hasErrors = activeErrorMessages.length > 0;

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Versi BOM baru"]} title="Versi BOM baru" variant="page" />
        <ErrorState judul="Data master tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Versi BOM baru"]} title="Versi BOM baru" variant="page" />
        <LoadingState judul="Memuat..." variant="inline" />
      </div>
    );
  }

  const header = (
    <PageHeader
      breadcrumb={[{ label: "Siklus Produksi", accent: true }, "Versi BOM baru"]}
      title={isCreateNewBomMode ? "Buat BOM produk baru" : `Versi BOM baru · ${currentProdukName}`}
      variant="page"
    />
  );

  if (isCreateNewBomMode && data.produkOptions.length === 0) {
    return (
      <div className={PAGE_CLASS}>
        {header}
        <EmptyState
          judul="Tidak ada barang jadi aktif yang belum memiliki BOM."
          teks="Untuk menambah versi, pilih “Buat versi baru” pada baris produk di daftar BOM."
          actionHref="/produksi/bom-produk"
          actionLabel="Kembali ke BOM produk"
          variant="compact"
        />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      {header}

      {hasErrors && (
        <Notice className="mt-[var(--space-4)]" tone="error" title="Versi belum bisa disimpan" variant="card">
          <div className={CAPTION_STACK_CLASS}>
            {activeErrorMessages.map((msg, i) => (
              <p key={i}>{msg}</p>
            ))}
          </div>
        </Notice>
      )}

      {/* Form Card */}
      <Form
        onSubmit={handleSaveVersion}
        className={`${CARD_CLASS} transition-all duration-[var(--motion-fast)] ease-out hover:shadow-[var(--shadow-md)]`}
      >
        <div className="flex items-baseline justify-between gap-[var(--space-4)]">
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
            {isCreateNewBomMode ? "Buat BOM produk" : "Versi BOM baru"}
          </h2>
          <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-danger-text)]">
            * Wajib diisi.
          </span>
        </div>

        <div className="mt-[var(--space-4)] grid grid-cols-1 gap-x-5 gap-y-3 md:grid-cols-2">
          {/* Baris 1 Kiri: Produk */}
          <div>
            <FormField error={fieldErrors.produk} label="Produk" name="produk" required={isCreateNewBomMode}>
              {!isCreateNewBomMode && existingBom ? (
                <Input readOnly value={`${existingBom.produkNama} · ${existingBom.produkKode}`} />
              ) : (
                <Select
                  items={data.produkOptions.map((p) => {
                    const label = `${p.nama} · ${p.kode}`;
                    return { id: label, label };
                  })}
                  onSelectionChange={(key) => {
                    setSelectedProdukLabel(key == null ? "" : String(key));
                    if (fieldErrors.produk) {
                      setFieldErrors((prev) => ({ ...prev, produk: undefined }));
                    }
                  }}
                  placeholder="Pilih produk..."
                  selectedKey={selectedProdukLabel || null}
                >
                  {(item) => <Select.Item {...item} />}
                </Select>
              )}
            </FormField>
          </div>

          {/* Baris 1 Kanan: Nomor versi */}
          <div>
            <FormField label="Nomor versi" name="nomorVersi">
              <Input disabled value={`v${nextVersionNumber}`} />
            </FormField>
          </div>

          {/* Baris 2 Kiri: Berlaku mulai * */}
          <div>
            <FormField
              error={fieldErrors.berlakuMulai}
              label="Berlaku mulai"
              name="berlakuMulai"
              required
            >
              <DatePickerField
                invalid={Boolean(fieldErrors.berlakuMulai)}
                onChange={(iso) => {
                  setBerlakuMulaiISO(iso ?? "");
                  if (fieldErrors.berlakuMulai) {
                    setFieldErrors((prev) => ({ ...prev, berlakuMulai: undefined }));
                  }
                }}
                timeZone="Asia/Jakarta"
                value={berlakuMulaiISO || null}
              />
            </FormField>
          </div>

          {/* Baris 2 Kanan: Toleransi scrap * */}
          <div>
            <FormField error={fieldErrors.toleransiScrap} label="Toleransi scrap" name="toleransiScrap" required>
              <Select
                items={["0,5%", "1%", "1,5%", "2%", "2,5%", "3%"].map((nilai) => ({
                  id: nilai,
                  label: nilai,
                }))}
                onSelectionChange={(key) => {
                  setToleransiScrap(key == null ? "" : String(key));
                  if (fieldErrors.toleransiScrap) {
                    setFieldErrors((prev) => ({ ...prev, toleransiScrap: undefined }));
                  }
                }}
                placeholder="Pilih toleransi scrap..."
                selectedKey={toleransiScrap || null}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>
          </div>

          {/* Baris 3 Kiri: Toleransi reject * */}
          <div>
            <FormField error={fieldErrors.toleransiReject} label="Toleransi reject" name="toleransiReject" required>
              <Input
                aria-invalid={Boolean(fieldErrors.toleransiReject)}
                onChange={(e) => {
                  setToleransiReject(e.target.value);
                  if (fieldErrors.toleransiReject) {
                    setFieldErrors((prev) => ({ ...prev, toleransiReject: undefined }));
                  }
                }}
                inputMode="decimal"
                placeholder="Contoh: 1"
                trailingAdornment={<span aria-hidden="true">%</span>}
                type="text"
                value={toleransiReject}
              />
            </FormField>
          </div>

          {/* Baris 3 Kanan: Jumlah per lembar * */}
          <div>
            <FormField
              error={fieldErrors.jumlahPerLembar}
              helpText="Bahan untuk satu lembar produk. Total kebutuhan = jumlah per lembar × jumlah SPK × (1 + toleransi scrap)."
              label="Jumlah per lembar"
              name="jumlahPerLembar"
              required
            >
              <Input
                aria-invalid={Boolean(fieldErrors.jumlahPerLembar)}
                inputMode="decimal"
                onChange={(e) => {
                  setJumlahPerLembar(e.target.value);
                  if (fieldErrors.jumlahPerLembar) {
                    setFieldErrors((prev) => ({ ...prev, jumlahPerLembar: undefined }));
                  }
                }}
                placeholder="Contoh: 35,3"
                trailingAdornment={<span aria-hidden="true">{satuanKomponen}</span>}
                type="text"
                value={jumlahPerLembar}
              />
            </FormField>
          </div>

          {/* Baris 4 Kiri: Komponen * */}
          <div>
            <FormField error={fieldErrors.komponen} label="Komponen" name="komponen" required>
              <Select
                items={data.bahanOptions.map((b) => {
                  const label = `${b.nama} · ${b.kode}`;
                  return { id: label, label };
                })}
                onSelectionChange={(key) => {
                  setKomponenLabel(key == null ? "" : String(key));
                  if (fieldErrors.komponen) {
                    setFieldErrors((prev) => ({ ...prev, komponen: undefined }));
                  }
                }}
                placeholder="Pilih komponen bahan..."
                selectedKey={komponenLabel || null}
              >
                {(item) => <Select.Item {...item} />}
              </Select>
            </FormField>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button pending={pending} type="submit">
            Simpan versi
          </Button>

          <Link
            href="/produksi/bom-produk"
            className={buttonVariants({ variant: "outline" })}
          >
            Batal
          </Link>
        </div>
      </Form>
    </div>
  );
}

export function VersiBomBaruScreen() {
  return (
    <Suspense fallback={<LoadingState judul="Memuat..." variant="inline" />}>
      <VersiBomBaruContent />
    </Suspense>
  );
}
