"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { buatSpk } from "@/modules/produksi/actions";
import { hitungKebutuhanBahan } from "@/modules/produksi/kebutuhan-bahan";
import { muatSpkForm, muatStokBahan } from "@/modules/produksi/queries";
import type { SpkFormData } from "./types";

const BULAN_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agt",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function parseLembar(val: string): number {
  const cleaned = val.replace(/lembar/gi, "").replace(/\./g, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? Math.floor(num) : NaN;
}

function formatJadwalRange(mulaiISO: string, selesaiISO: string): string {
  if (!mulaiISO || !selesaiISO) return "-";
  const [, m1, d1] = mulaiISO.split("-").map(Number);
  const [, m2, d2] = selesaiISO.split("-").map(Number);
  if (!m1 || !d1 || !m2 || !d2) return `${mulaiISO} – ${selesaiISO}`;
  if (m1 === m2) {
    return `${d1}–${d2} ${BULAN_ID[m1 - 1]}`;
  }
  return `${d1} ${BULAN_ID[m1 - 1]}–${d2} ${BULAN_ID[m2 - 1]}`;
}

interface FormErrors {
  produk?: string;
  jumlah?: string;
  gudang?: string;
  mulai?: string;
  selesai?: string;
}

export function TambahPerintahProduksiScreen() {
  const router = useRouter();
  const mulaiRef = useRef<HTMLInputElement>(null);
  const selesaiRef = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<SpkFormData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [stokTon, setStokTon] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  const [selectedProdukLabel, setSelectedProdukLabel] = useState("");
  const [jumlahInput, setJumlahInput] = useState("");
  const [selectedGudang, setSelectedGudang] = useState("");
  const [mulaiISO, setMulaiISO] = useState("");
  const [selesaiISO, setSelesaiISO] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});

  useEffect(() => {
    let aktif = true;
    muatSpkForm().then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) {
        setError(hasil.message);
        return;
      }
      setData(hasil.data);
      setSelectedProdukLabel(
        hasil.data.bomList[0]
          ? `${hasil.data.bomList[0].produkNama} · ${hasil.data.bomList[0].produkKode}`
          : "",
      );
      setSelectedGudang(hasil.data.gudangOptions[0]?.id ?? "");
    });
    return () => {
      aktif = false;
    };
  }, []);

  const produkOptions = useMemo(
    () => (data?.bomList ?? []).map((b) => `${b.produkNama} · ${b.produkKode}`),
    [data],
  );
  const activeBom = useMemo(
    () =>
      (data?.bomList ?? []).find(
        (b) => `${b.produkNama} · ${b.produkKode}` === selectedProdukLabel,
      ) ?? null,
    [data, selectedProdukLabel],
  );

  useEffect(() => {
    if (!activeBom || !selectedGudang) return;
    let aktif = true;
    muatStokBahan(activeBom.komponenProdukId, selectedGudang).then((hasil) => {
      if (!aktif) return;
      setStokTon(hasil.ok ? hasil.data : null);
    });
    return () => {
      aktif = false;
    };
  }, [activeBom, selectedGudang]);

  const versiBomLabel = activeBom
    ? `v${activeBom.versiNumber} · berlaku sejak ${activeBom.berlakuDari}`
    : "Tidak ada versi BOM berlaku";
  const kebutuhanKalkulasi = useMemo(() => {
    const qty = parseLembar(jumlahInput);
    const validQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
    return activeBom ? hitungKebutuhanBahan(validQty, activeBom, stokTon) : null;
  }, [jumlahInput, activeBom, stokTon]);

  const openPickerSafe = (input: HTMLInputElement | null) => {
    if (!input) return;
    try {
      if (typeof input.showPicker === "function") {
        input.showPicker();
      } else {
        input.focus();
      }
    } catch {
      input.focus();
    }
  };

  const handleSimpan = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};

    if (!activeBom) {
      nextErrors.produk = "Produk harus memiliki versi BOM yang berlaku.";
    }

    const qty = parseLembar(jumlahInput);
    if (Number.isNaN(qty) || qty <= 0) {
      nextErrors.jumlah = "Jumlah produksi harus lebih dari 0 lembar.";
    }

    if (!selectedGudang) {
      nextErrors.gudang = "Gudang wajib dipilih.";
    }

    if (!mulaiISO) {
      nextErrors.mulai = "Tanggal mulai wajib diisi.";
    }

    if (!selesaiISO) {
      nextErrors.selesai = "Tanggal selesai wajib diisi.";
    } else if (mulaiISO && selesaiISO < mulaiISO) {
      nextErrors.selesai = "Tanggal selesai tidak boleh sebelum tanggal mulai SPK.";
    }

    if (Object.keys(nextErrors).length > 0 || !activeBom) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    const formData = new FormData();
    formData.set("produk_id", activeBom.produkId);
    formData.set("bom_versi_id", activeBom.id);
    formData.set("gudang_id", selectedGudang);
    formData.set("tanggal_perintah", mulaiISO);
    formData.set("tgl_target_selesai", selesaiISO);
    formData.set("target_qty", String(qty));

    startTransition(async () => {
      const hasil = await buatSpk(formData);
      if (!hasil.ok) {
        setServerError(hasil.message);
        return;
      }
      router.push(
        `/produksi/perintah-produksi/${hasil.data.dokumen.nomor.toLowerCase()}?saved=1`,
      );
    });
  };

  const errorMessages = [
    ...Object.values(fieldErrors).filter(Boolean),
    ...(serverError ? [serverError] : []),
  ] as string[];
  const hasErrors = errorMessages.length > 0;

  if (error) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Tambah perintah produksi" variant="cycle" />
        <ErrorState judul="Data BOM tidak dapat dimuat." teks={error} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader title="Tambah perintah produksi" variant="cycle" />
        <LoadingState judul="Memuat formulir..." variant="inline" />
      </div>
    );
  }

  if (!activeBom || !kebutuhanKalkulasi) {
    return (
      <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
        <PageHeader
          title="Tambah perintah produksi"
          variant="cycle"
        />
        <EmptyState
          judul="Belum ada versi BOM yang berlaku untuk dibuatkan perintah produksi."
          variant="inline"
        />
      </div>
    );
  }

  return (
    <div className="w-full text-[color:var(--ink-900)] animate-fade-in">
      <PageHeader
        title="Tambah perintah produksi"
        variant="cycle"
      />

      {hasErrors && (
        <Notice className="mt-2.5" tone="error" variant="card">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[12px]">
            <p className="font-semibold">
              Perintah produksi belum bisa disimpan:
            </p>
            <p>{errorMessages.join(" • ")}</p>
          </div>
        </Notice>
      )}

      <form onSubmit={handleSimpan}>
        {/* Card 1: Data perintah produksi */}
        <section className="shadow-card mt-3 rounded-[10px] border border-transparent bg-white px-5 py-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-[color:var(--ink-900)]">
              Data perintah produksi
            </h2>
            <span className="text-[11px] text-[color:var(--text-muted)]">* Wajib diisi.</span>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-x-5 gap-y-2.5 md:grid-cols-2">
            {/* Baris 1 Kiri: Produk * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Produk *
              </label>
              <CustomSelect
                value={selectedProdukLabel}
                onChange={(val) => {
                  setSelectedProdukLabel(val);
                  if (fieldErrors.produk) {
                    setFieldErrors((prev) => ({ ...prev, produk: undefined }));
                  }
                }}
                options={produkOptions}
                placeholder="Pilih produk..."
              />
            </div>

            {/* Baris 1 Kanan: Jumlah * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Jumlah *
              </label>
              <input
                type="text"
                value={jumlahInput}
                onChange={(e) => {
                  setJumlahInput(e.target.value);
                  if (fieldErrors.jumlah) {
                    setFieldErrors((prev) => ({ ...prev, jumlah: undefined }));
                  }
                }}
                placeholder="Contoh: 120 lembar"
                className={`mt-1.5 w-full rounded-[8px] border bg-white px-3.5 py-1.5 text-[13px] text-[color:var(--ink-900)] outline-none transition ${
                  fieldErrors.jumlah
                    ? "border-[color:var(--status-danger-text)] focus:ring-2 focus:ring-[color:var(--status-danger-text)]/15"
                    : "border-[color:var(--border-subtle)] focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
                }`}
              />
              {fieldErrors.jumlah && (
                <p className="mt-0.5 text-[11px] font-medium text-[color:var(--status-danger-text)]">
                  {fieldErrors.jumlah}
                </p>
              )}
            </div>

            {/* Baris 2 Kiri: Versi BOM * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Versi BOM *
              </label>
              <CustomSelect
                value={versiBomLabel}
                onChange={() => undefined}
                options={[versiBomLabel]}
              />
            </div>

            {/* Baris 2 Kanan: Gudang * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Gudang *
              </label>
              <CustomSelect
                value={data.gudangOptions.find((item) => item.id === selectedGudang)?.nama ?? ""}
                onChange={(nama) => {
                  const gudang = data.gudangOptions.find((item) => item.nama === nama);
                  if (gudang) setSelectedGudang(gudang.id);
                  if (fieldErrors.gudang) {
                    setFieldErrors((prev) => ({ ...prev, gudang: undefined }));
                  }
                }}
                options={data.gudangOptions.map((item) => item.nama)}
                placeholder="Pilih gudang..."
              />
              {fieldErrors.gudang && (
                <p className="mt-0.5 text-[11px] font-medium text-[color:var(--status-danger-text)]">
                  {fieldErrors.gudang}
                </p>
              )}
            </div>

            {/* Baris 3 Kiri: Mulai * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Mulai *
              </label>
              <input
                ref={mulaiRef}
                type="date"
                value={mulaiISO}
                onClick={() => openPickerSafe(mulaiRef.current)}
                onChange={(e) => {
                  setMulaiISO(e.target.value);
                  if (fieldErrors.mulai) {
                    setFieldErrors((prev) => ({ ...prev, mulai: undefined }));
                  }
                }}
                className={`mt-1.5 w-full cursor-pointer rounded-[8px] border bg-white px-3.5 py-1.5 text-[13px] text-[color:var(--ink-900)] outline-none transition ${
                  fieldErrors.mulai
                    ? "border-[color:var(--status-danger-text)] focus:ring-2 focus:ring-[color:var(--status-danger-text)]/15"
                    : "border-[color:var(--border-subtle)] focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
                }`}
              />
              {fieldErrors.mulai && (
                <p className="mt-0.5 text-[11px] font-medium text-[color:var(--status-danger-text)]">
                  {fieldErrors.mulai}
                </p>
              )}
            </div>

            {/* Baris 3 Kanan: Selesai * */}
            <div>
              <label className="block text-xs font-medium text-[color:var(--ink-900)]">
                Selesai *
              </label>
              <input
                ref={selesaiRef}
                type="date"
                value={selesaiISO}
                onClick={() => openPickerSafe(selesaiRef.current)}
                onChange={(e) => {
                  setSelesaiISO(e.target.value);
                  if (fieldErrors.selesai) {
                    setFieldErrors((prev) => ({ ...prev, selesai: undefined }));
                  }
                }}
                className={`mt-1.5 w-full cursor-pointer rounded-[8px] border bg-white px-3.5 py-1.5 text-[13px] text-[color:var(--ink-900)] outline-none transition ${
                  fieldErrors.selesai
                    ? "border-[color:var(--status-danger-text)] focus:ring-2 focus:ring-[color:var(--status-danger-text)]/15"
                    : "border-[color:var(--border-subtle)] focus:border-[color:var(--border-focus)] focus:ring-2 focus:ring-[color:var(--brand-500)]/15"
                }`}
              />
              {fieldErrors.selesai && (
                <p className="mt-0.5 text-[11px] font-medium text-[color:var(--status-danger-text)]">
                  {fieldErrors.selesai}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Card 2: Kebutuhan bahan (otomatis) */}
        <section className="shadow-card mt-3 flex flex-col gap-[10px] rounded-[10px] border border-transparent bg-white px-5 py-3.5">
          <h2 className="text-[15px] leading-none font-semibold text-[color:var(--ink-900)]">
            Kebutuhan bahan (otomatis)
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[12px] font-semibold text-[color:var(--text-muted)]">
                  <th className="rounded-l-[6px] px-[12px] py-2">Bahan</th>
                  <th className="px-[12px] py-2">Per lembar</th>
                  <th className="px-[12px] py-2">Total</th>
                  <th className="rounded-r-[6px] px-[12px] py-2">Tersedia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border-subtle)]/80">
                <tr>
                  <td className="px-[12px] py-2.5 text-[13px] text-[color:var(--ink-900)]">
                    {activeBom.komponenNama} · {activeBom.komponenKode}
                  </td>
                  <td className="px-[12px] py-2.5 text-[13px] text-[color:var(--ink-900)] tabular-nums">
                    {kebutuhanKalkulasi.perLembarText}
                  </td>
                  <td className="px-[12px] py-2.5 text-[13px] font-medium text-[color:var(--ink-900)] tabular-nums">
                    {kebutuhanKalkulasi.totalTonText}
                  </td>
                  <td className="px-[12px] py-2.5 text-[13px] text-[color:var(--ink-900)] tabular-nums">
                    {kebutuhanKalkulasi.tersediaTonText}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Action Buttons Row */}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-[8px] bg-[var(--brand-500)] px-4 py-2 text-[13px] font-semibold text-[color:var(--text-on-brand)] shadow-2xs transition-all duration-150 ease-out hover:bg-[var(--brand-600)] hover:text-[color:var(--text-on-brand-pressed)] active:scale-[0.98]"
          >
            Simpan
          </button>

          <Link
            href="/produksi/perintah-produksi"
            className="rounded-[8px] border border-[color:var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[color:var(--ink-900)] transition-all duration-150 ease-out hover:bg-slate-50 active:scale-[0.98]"
          >
            Batal
          </Link>
        </div>
      </form>
    </div>
  );
}
