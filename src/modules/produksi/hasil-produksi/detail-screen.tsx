"use client";

import { denganBatasMuat } from "@/modules/produksi/loading-timeout";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import {
  Table,
  TableEmptyState,
  TablePagination,
  TableCard,
  type TableSortDescriptor,
} from "@/components/ui/table";
import type { ProduksiColumn } from "@/modules/produksi/table-column";
import { Form } from "@/components/ui/form";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import { isoWaktuJakarta } from "@/lib/format/date";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { SpkStepper } from "@/components/ui/spk-stepper";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { useTableState } from "@/components/ui/use-table-state";
import { CAPTION_STACK_CLASS, PAGE_CLASS } from "@/components/ui/page-classes";
import { catatHasil, catatQc, kembalikanBahanKeGudang, konfirmasiPemakaianBahan, terimaBarangJadiDariQc } from "@/modules/produksi/actions";
import { muatHasilDetail } from "@/modules/produksi/queries";
import { konversiTonKeQtySatuan } from "@/modules/produksi/satuan-stok";
import { pilihPengeluaranAktif } from "./pemakaian";
import type { HasilDetailData } from "./types";
import { useProduksiActor } from "@/modules/produksi/context/actor-context";
import { langkahSpkDariStatus } from "@/modules/produksi/spk-status";

const KENDALA_OPTIONS = [
  "Mesin berhenti",
  "Kapasitas tidak tersedia",
  "Bahan kurang",
  "Lainnya",
];
const PAGINASI_DETAIL = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};
type PengeluaranRow = HasilDetailData["pengeluaran"][number];

const SATUAN_TAMPIL: Record<string, string> = {
  LMB: "lembar",
  PCS: "pcs",
  BTG: "batang",
  ROL: "rol",
  KG: "kg",
};

/** Display label for a base-unit code; the stored code stays untouched. */
function labelSatuan(kode: string | null | undefined): string {
  return SATUAN_TAMPIL[(kode ?? "").toUpperCase()] ?? (kode || "unit");
}


function parseLembarInput(val: string): number {
  const cleaned = val
    .replace(/lembar/gi, "")
    .replace(/\./g, "")
    .replace(",", ".")
    .trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? Math.floor(num) : NaN;
}

function parseTonValue(val: string): number {
  const cleaned = val.replace(/ton/gi, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

interface HasilFieldErrors {
  jumlahJadi?: string;
  selesaiPada?: string;
  terpakai?: string;
  scrap?: string;
  kendala?: string;
  keteranganKendala?: string;
  jadwalUlang?: string;
  pengeluaran?: string;
  qtyLulus?: string;
  qtyRework?: string;
  qtyReject?: string;
  gudangTujuan?: string;
}

const POLA_WAKTU_LOKAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function validWaktuLokal(nilai: string): boolean {
  if (!POLA_WAKTU_LOKAL.test(nilai)) return false;
  const detik = new Date(`${nilai}:00Z`);
  return !Number.isNaN(detik.getTime()) && detik.toISOString().slice(0, 16) === nilai;
}

function waktuLokalJakartaSekarang(): string {
  const bagian = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const ambil = (jenis: string) => bagian.find((item) => item.type === jenis)?.value ?? "";
  return `${ambil("year")}-${ambil("month")}-${ambil("day")}T${ambil("hour")}:${ambil("minute")}`;
}

function formatQtySatuan(num: number, satuan: string): string {
  return `${num.toLocaleString("id-ID", { maximumFractionDigits: 2 })} ${satuan}`;
}

function formatTonId(num: number): string {
  if (Math.abs(num) < 0.0001) return "0 ton";
  return `${num.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ton`;
}

function CatatHasilSpkContent({ initialNomorSpk }: { initialNomorSpk?: string }) {
  const router = useRouter();
  const { can } = useProduksiActor();
  const peranBisaQc = can("inspect_qc");
  const peranBisaTerima = can("receive_finish_goods");
  const [data, setData] = useState<HasilDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!initialNomorSpk) return;
    let aktif = true;
    denganBatasMuat(muatHasilDetail(initialNomorSpk)).then((hasil) => {
      if (!aktif) return;
      if (!hasil.ok) setError(hasil.message);
      else setData(hasil.data);
    }).catch(() => {
      if (aktif) { setError("Gagal memuat data. Silakan coba lagi."); }
    });
    return () => {
      aktif = false;
    };
  }, [initialNomorSpk]);

  const currentSpk = data?.spk ?? null;
  const satuanTampil = labelSatuan(currentSpk?.produkSatuanKode);
  const semuaPengeluaran = data?.pengeluaran ?? [];
  const belumDikonfirmasi = semuaPengeluaran.filter((item) => !item.sudahDikonfirmasi);
  const [selectedIssueId, setSelectedIssueId] = useState("");
  const pengeluaranTerpilih = pilihPengeluaranAktif(
    semuaPengeluaran,
    selectedIssueId,
  );
  const pengeluaranTerkonfirmasi = pengeluaranTerpilih?.sudahDikonfirmasi === true;
  const targetLembar = currentSpk?.targetLembar ?? 0;
  const dikeluarkanTon = pengeluaranTerpilih?.qtyKeluarTon ?? 0;
  const hasilTerakhir = data?.hasil[data.hasil.length - 1] ?? null;
  const operatorText =
    hasilTerakhir?.createdByNama?.trim() || hasilTerakhir?.createdBy?.trim() || "—";
  const [jumlahJadiInput, setJumlahJadiInput] = useState("");
  const [selesaiPada, setSelesaiPada] = useState(() => {
    const sekarang = waktuLokalJakartaSekarang();
    return { tanggal: sekarang.slice(0, 10), jam: sekarang.slice(11, 16) };
  });
  const selesaiPadaInput = selesaiPada.tanggal
    ? `${selesaiPada.tanggal}T${selesaiPada.jam}`
    : "";
  const [terpakaiInput, setTerpakaiInput] = useState("");
  const [scrapInput, setScrapInput] = useState("");
  const [kendala, setKendala] = useState("");
  const [keteranganKendala, setKeteranganKendala] = useState("");
  const [jadwalUlang, setJadwalUlang] = useState("");
  const [fieldErrors, setFieldErrors] = useState<HasilFieldErrors>({});
  const clearFieldError = (field: keyof HasilFieldErrors) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };
  const kolomPengeluaran = useMemo<readonly ProduksiColumn<PengeluaranRow>[]>(
    () => [
      {
        id: "pengeluaran",
        header: "Pengeluaran",
        render: (item) => (
          <label className="flex items-center gap-2" htmlFor={`pengeluaran-${item.id}`}>
            <input
              aria-describedby={fieldErrors.pengeluaran ? "pengeluaran-error" : undefined}
              aria-invalid={Boolean(fieldErrors.pengeluaran)}
              checked={pengeluaranTerpilih?.id === item.id}
              disabled={item.sudahDikonfirmasi}
              id={`pengeluaran-${item.id}`}
              name="pengeluaran"
              onChange={() => {
                setSelectedIssueId(item.id);
                clearFieldError("pengeluaran");
              }}
              type="radio"
            />
            Pengeluaran {formatTonId(item.qtyKeluarTon)}
            {item.sudahDikonfirmasi ? " · terkonfirmasi" : ""}
          </label>
        ),
        sortValue: (item) => formatTonId(item.qtyKeluarTon),
      },
      {
        id: "qtyKeluar",
        header: "Qty keluar",
        render: (item) => (
          <span className="tabular-nums">
            {formatTonId(item.qtyKeluarTon)}
          </span>
        ),
        sortValue: (item) => item.qtyKeluarTon,
      },
    ],
    [fieldErrors.pengeluaran, pengeluaranTerpilih?.id],
  );
  const tabelPengeluaran = useTableState(
    pengeluaranTerkonfirmasi ? semuaPengeluaran : belumDikonfirmasi,
    {
      columns: kolomPengeluaran,
    },
  );
  const sortDescriptor: TableSortDescriptor | null = tabelPengeluaran.sort
    ? {
        column: tabelPengeluaran.sort.columnId,
        direction: tabelPengeluaran.sort.direction,
      }
    : null;
  const showStateRow = tabelPengeluaran.visibleRows.length === 0;
  const [qtyLulusInput, setQtyLulusInput] = useState("");
  const [qtyReworkInput, setQtyReworkInput] = useState("0");
  const [qtyRejectInput, setQtyRejectInput] = useState("0");
  const [qcCatatan, setQcCatatan] = useState("");
  const [qtyTerimaInput, setQtyTerimaInput] = useState("");
  const [gudangTujuan, setGudangTujuan] = useState<string | null>(null);
  const gudangTujuanTerpilih = gudangTujuan ?? data?.gudangTujuanDefault ?? "";

  const bisaCatat =
    currentSpk?.statusInti === "BERJALAN" || currentSpk?.statusInti === "REWORK";
  const tampilQc =
    currentSpk?.statusInti === "HASIL_DICATAT" && peranBisaQc && hasilTerakhir && !hasilTerakhir.qc;
  const tampilTerima =
    currentSpk?.statusInti === "QC_PASSED" && peranBisaTerima && hasilTerakhir?.kunciQc;
  const tampilRingkasanQc =
    Boolean(hasilTerakhir?.qc) && !bisaCatat && !tampilQc && !tampilTerima;

  const labelKeputusanQc = (() => {
    if (!hasilTerakhir?.qc) return "";
    if (hasilTerakhir.qc.keputusan === "QC_PASSED") return "Lulus QC";
    if (hasilTerakhir.qc.keputusan === "REWORK") return "Rework";
    if (hasilTerakhir.qc.keputusan === "REJECTED") return "Reject";
    return hasilTerakhir.qc.keputusan;
  })();

  const langkahBerikutnya = (() => {
    if (!hasilTerakhir?.qc) return "";
    if (currentSpk?.statusInti === "QC_PASSED") {
      return peranBisaTerima
        ? "Barang jadi siap diterima. Catat penerimaan pada bagian Terima barang jadi di halaman ini."
        : "QC selesai dari sisi QC. Langkah berikutnya: login sebagai Gudang untuk menerima barang jadi di halaman ini.";
    }
    if (currentSpk?.statusInti === "SELESAI") {
      return "Perintah produksi selesai dan barang jadi sudah diterima.";
    }
    if (hasilTerakhir.qc.keputusan === "REWORK") {
      return "Hasil QC meminta rework. Catat hasil percobaan berikutnya saat produksi selesai.";
    }
    if (hasilTerakhir.qc.keputusan === "REJECTED") {
      return "Hasil QC ditolak. Periksa catatan QC dan jadwalkan ulang produksinya.";
    }
    return "";
  })();

  const nadaRingkasanQc =
    currentSpk?.statusInti === "SELESAI" ||
    hasilTerakhir?.qc?.keputusan === "QC_PASSED"
      ? "success"
      : "warning";

  const parsedJumlahJadi = parseLembarInput(jumlahJadiInput);
  const validJumlahJadi =
    Number.isFinite(parsedJumlahJadi) && parsedJumlahJadi >= 0
      ? Math.min(parsedJumlahJadi, targetLembar)
      : targetLembar;

  const barangDalamProses = Math.max(0, targetLembar - validJumlahJadi);
  const isKurangDariTarget =
    Number.isFinite(parsedJumlahJadi) &&
    parsedJumlahJadi >= 0 &&
    parsedJumlahJadi < targetLembar;

  const sisaDikembalikanText = useMemo(() => {
    const terpakai = parseTonValue(terpakaiInput);
    const scrap = parseTonValue(scrapInput);
    if (!Number.isFinite(terpakai) || !Number.isFinite(scrap)) return "—";
    const sisa = Number((dikeluarkanTon - (terpakai + scrap)).toFixed(2));
    if (sisa <= 0) return "0 ton";
    return formatTonId(sisa);
  }, [terpakaiInput, scrapInput, dikeluarkanTon]);

  const scrapInfoText = useMemo(() => {
    const scrap = parseTonValue(scrapInput);
    return Number.isFinite(scrap) && scrap > 0
      ? "Potongan ujung dan cacat las. Scrap dicatat untuk perhitungan biaya."
      : "Potongan ujung dan cacat las. Belum ada scrap yang dicatat.";
  }, [scrapInput]);

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, `Catat hasil ${initialNomorSpk?.toUpperCase() ?? "SPK"}`]} title={`Catat hasil ${initialNomorSpk?.toUpperCase() ?? "SPK"}`} variant="page" />
        <ErrorState judul="Data SPK tidak dapat dimuat." teks={error} onRetry={() => window.location.reload()} variant="compact" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, `Catat hasil ${initialNomorSpk?.toUpperCase() ?? "SPK"}`]} title={`Catat hasil ${initialNomorSpk?.toUpperCase() ?? "SPK"}`} variant="page" />
        <LoadingState judul="Memuat formulir..." variant="inline" />
      </div>
    );
  }

  if (!currentSpk || (bisaCatat && pengeluaranTerpilih === null)) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader breadcrumb={[{ label: "Siklus Produksi", accent: true }, `Catat hasil ${initialNomorSpk?.toUpperCase() ?? "SPK"}`]} title={`Catat hasil ${initialNomorSpk?.toUpperCase() ?? "SPK"}`} variant="page" />
        <EmptyState
          judul="SPK yang sedang diproses atau bahan yang dikeluarkan tidak ditemukan."
          variant="inline"
        />
      </div>
    );
  }


  const handleSimpan = (e: React.FormEvent) => {
    e.preventDefault();
    if (serverError) setServerError(null);

    const nextErrors: HasilFieldErrors = {};
    const pengeluaran = pengeluaranTerpilih;
    if (!pengeluaran) {
      setFieldErrors({
        ...nextErrors,
        pengeluaran: "Pilih pengeluaran bahan yang belum dikonfirmasi.",
      });
      return;
    }

    const qty = parseLembarInput(jumlahJadiInput);
    if (Number.isNaN(qty) || qty <= 0 || qty > targetLembar) {
      nextErrors.jumlahJadi = `Jumlah jadi harus antara 1 sampai ${formatQtySatuan(targetLembar, satuanTampil)}.`;
    }

    const terpakai = parseTonValue(terpakaiInput);
    const scrap = parseTonValue(scrapInput);
    if (!pengeluaran.sudahDikonfirmasi) {
      if (Number.isNaN(terpakai) || terpakai <= 0) {
        nextErrors.terpakai = "Terpakai pada produk wajib diisi dengan angka yang valid.";
      }
      if (Number.isNaN(scrap) || scrap < 0) {
        nextErrors.scrap = "Scrap wajib diisi dengan angka yang valid.";
      }
      if (
        Number.isFinite(terpakai) &&
        Number.isFinite(scrap) &&
        terpakai + scrap > dikeluarkanTon + 0.001
      ) {
        nextErrors.terpakai = `Total pemakaian (${formatTonId(terpakai + scrap)}) tidak boleh melebihi bahan yang dikeluarkan Gudang (${formatTonId(dikeluarkanTon)}).`;
      }
    }

    if (qty < targetLembar) {
      if (!kendala.trim()) {
        nextErrors.kendala = "Kendala wajib dipilih.";
      }
      if (!keteranganKendala.trim()) {
        nextErrors.keteranganKendala = "Keterangan kendala wajib diisi.";
      }
      if (!jadwalUlang.trim()) {
        nextErrors.jadwalUlang = "Jadwal ulang sisa wajib diisi.";
      }
    }

    const selesaiPada = selesaiPadaInput.trim();
    if (selesaiPada && !validWaktuLokal(selesaiPada)) {
      nextErrors.selesaiPada = "Selesai pada harus berupa tanggal dan waktu yang valid.";
    }

    if (Object.values(nextErrors).some(Boolean)) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    const waktu = isoWaktuJakarta(selesaiPada || waktuLokalJakartaSekarang());
    const keterangan = [
      kendala.trim(),
      keteranganKendala.trim(),
      jadwalUlang.trim(),
    ].filter(Boolean).join(" · ");
    let sisa = 0;
    let bahanForm: FormData | null = null;
    let sisaForm: FormData | null = null;
    if (!pengeluaran.sudahDikonfirmasi) {
      const terpakaiSatuan = konversiTonKeQtySatuan(
        terpakai,
        pengeluaran.satuanKode,
      );
      const scrapSatuan = konversiTonKeQtySatuan(scrap, pengeluaran.satuanKode);
      const sisaSatuan = konversiTonKeQtySatuan(
        Math.max(0, dikeluarkanTon - (terpakai + scrap)),
        pengeluaran.satuanKode,
      );
      if (terpakaiSatuan === null || scrapSatuan === null || sisaSatuan === null) {
        setServerError("Satuan komponen belum didukung untuk pemakaian bahan.");
        return;
      }
      sisa = Number((dikeluarkanTon - (terpakai + scrap)).toFixed(4));
      bahanForm = new FormData();
      bahanForm.set("wo_id", currentSpk.woId);
      bahanForm.set("pengeluaran_id", pengeluaran.id);
      bahanForm.set("qty_terpakai", terpakaiSatuan);
      bahanForm.set("qty_sisa", sisaSatuan);
      bahanForm.set("qty_scrap", scrapSatuan);
      bahanForm.set("tanggal", waktu);
      bahanForm.set("keterangan", keterangan);

      sisaForm = new FormData();
      sisaForm.set("wo_id", currentSpk.woId);
      sisaForm.set("pengeluaran_id", pengeluaran.id);
      sisaForm.set("qty", sisaSatuan);
      sisaForm.set("tanggal", waktu);
      sisaForm.set("keterangan", `Sisa dikembalikan ke Gudang · ${keterangan}`.trim());
    }

    const hasilForm = new FormData();
    hasilForm.set("wo_id", currentSpk.woId);
    hasilForm.set("percobaan", String(data.hasil.length + 1));
    hasilForm.set("qty_diproses", String(qty));
    hasilForm.set("tanggal", waktu);
    hasilForm.set("keterangan", keterangan);

    const gagal = (message: string) => {
      setServerError(message);
      if (/tanggal/i.test(message)) {
        setFieldErrors((prev) => ({ ...prev, selesaiPada: message }));
      }
    };

    startTransition(async () => {
      if (!pengeluaran.sudahDikonfirmasi) {
        if (!bahanForm || !sisaForm) {
          gagal("Form pemakaian bahan tidak lengkap.");
          return;
        }
        if (sisa > 0) {
          const kembali = await kembalikanBahanKeGudang(sisaForm);
          if (!kembali.ok) {
            gagal(kembali.message);
            return;
          }
        }
        const pemakaian = await konfirmasiPemakaianBahan(bahanForm);
        if (!pemakaian.ok) {
          gagal(pemakaian.message);
          return;
        }
      }
      const hasilDicatat = await catatHasil(hasilForm);
      if (!hasilDicatat.ok) {
        gagal(hasilDicatat.message);
        return;
      }
      router.push(
        `/produksi/hasil-produksi/${currentSpk.nomorSpk.toLowerCase()}/riwayat`,
      );
    });
  };

  const muatUlang = async () => {
    if (!initialNomorSpk) return;
    const hasil = await denganBatasMuat(muatHasilDetail(initialNomorSpk)).catch(() => null);
    if (hasil?.ok) setData(hasil.data);
    else setServerError("Transaksi tersimpan, tetapi data gagal dimuat ulang. Muat ulang halaman sebelum melanjutkan.");
  };

  const handleQc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasilTerakhir || !currentSpk) return;
    const angkaQc = (nilai: string) =>
      nilai.trim() === "" ? Number.NaN : Number(nilai.trim().replace(",", "."));
    const lulus = angkaQc(qtyLulusInput);
    const rework = angkaQc(qtyReworkInput);
    const reject = angkaQc(qtyRejectInput);
    const qcErrors: HasilFieldErrors = {};
    if (!Number.isFinite(lulus) || lulus < 0) {
      qcErrors.qtyLulus = "Jumlah lulus wajib diisi dengan angka.";
    }
    if (!Number.isFinite(rework) || rework < 0) {
      qcErrors.qtyRework = "Jumlah rework wajib diisi dengan angka.";
    }
    if (!Number.isFinite(reject) || reject < 0) {
      qcErrors.qtyReject = "Jumlah reject wajib diisi dengan angka.";
    }
    const total = lulus + rework + reject;
    if (!qcErrors.qtyLulus && total <= 0) {
      qcErrors.qtyLulus = "Isi minimal satu jumlah hasil QC.";
    }
    if (!Object.values(qcErrors).some(Boolean) && Math.abs(total - Number(hasilTerakhir.qtyDiproses)) > 0.0001) {
      qcErrors.qtyLulus = `Jumlah QC harus sama dengan ${formatQtySatuan(Number(hasilTerakhir.qtyDiproses), satuanTampil)}.`;
    }
    if (Object.values(qcErrors).some(Boolean)) {
      setFieldErrors(qcErrors);
      return;
    }
    setFieldErrors({});
    const keputusan = rework > 0 ? "REWORK" : lulus > 0 ? "QC_PASSED" : "REJECTED";
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("hasil_produksi_id", hasilTerakhir.id);
    formData.set("qty_lulus", String(lulus));
    formData.set("qty_rework", String(rework));
    formData.set("qty_reject", String(reject));
    formData.set("keputusan", keputusan);
    formData.set("catatan", qcCatatan);
    startTransition(async () => {
      const hasil = await catatQc(formData);
      if (!hasil.ok) {
        setServerError(hasil.message);
        return;
      }
      setServerError(null);
      await muatUlang();
    });
  };

  const handleTerima = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSpk || !hasilTerakhir?.kunciQc) return;
    if (!gudangTujuanTerpilih) {
      setFieldErrors((prev) => ({
        ...prev,
        gudangTujuan: "Gudang tujuan wajib dipilih.",
      }));
      return;
    }
    setFieldErrors((prev) => ({ ...prev, gudangTujuan: undefined }));
    const formData = new FormData();
    formData.set("wo_id", currentSpk.woId);
    formData.set("gudang_id", gudangTujuanTerpilih);
    formData.set("qty", qtyTerimaInput || hasilTerakhir.qc?.qtyLulus || "");
    formData.set("tanggal", isoWaktuJakarta(waktuLokalJakartaSekarang()));
    formData.set("kunci_qc", hasilTerakhir.kunciQc);
    startTransition(async () => {
      const hasil = await terimaBarangJadiDariQc(formData);
      if (!hasil.ok) {
        setServerError(hasil.message);
        return;
      }
      setServerError(null);
      await muatUlang();
    });
  };

  const errorMessages = Array.from(
    new Set([
      ...Object.values(fieldErrors).filter(Boolean),
      ...(serverError ? [serverError] : []),
    ]),
  ) as string[];

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        breadcrumb={[{ label: "Siklus Produksi", accent: true }, `Catat hasil ${currentSpk.nomorSpk}`]}
        title={`Catat hasil ${currentSpk.nomorSpk}`}
        variant="page"
      />

      {errorMessages.length > 0 && (
        <Notice
          title="Hasil produksi belum bisa disimpan"
          tone="error"
          variant="card"
        >
          <div className={CAPTION_STACK_CLASS}>
            {errorMessages.map((message, index) => (
              <p key={index}>{message}</p>
            ))}
          </div>
        </Notice>
      )}

      <div className="shadow-card mt-4 overflow-hidden rounded-[var(--radius-lg)] border border-transparent bg-[var(--bg-surface)]">
      <div className="px-5 py-4">
      {isKurangDariTarget ? (
        <Notice
          title={`Hasil ${formatQtySatuan(validJumlahJadi, satuanTampil)} dari ${formatQtySatuan(targetLembar, satuanTampil)}`}
          tone="warning"
          variant="card"
        >
          <p className="mt-[var(--space-1)] text-[length:var(--font-size-caption)] text-[color:var(--status-warning-text)]">
            Catat kendalanya. {formatQtySatuan(validJumlahJadi, satuanTampil)} dikirim ke QC;{" "}
            {formatQtySatuan(barangDalamProses, satuanTampil)} sisanya dijadwalkan ulang.
          </p>
        </Notice>
      ) : (
        <SpkStepper activeStep={langkahSpkDariStatus(currentSpk?.statusInti ?? currentSpk?.status)} />
      )}
      </div>

      {bisaCatat && (
      <Form className="grid" onSubmit={handleSimpan}>
        <div className="grid">
        <div className="border-t border-[color:var(--border-subtle)]">
        <TableCard.Root className="rounded-none shadow-none" size="sm">
          <TableCard.Header title="Pengeluaran bahan belum dikonfirmasi" />
          <Table
            aria-label="Pengeluaran bahan belum dikonfirmasi"
            onSortChange={(next) =>
              tabelPengeluaran.setSort({
                columnId: String(next.column),
                direction: next.direction,
              })
            }
            size="sm"
            sortDescriptor={sortDescriptor}
          >
            <caption className="sr-only">
              Pengeluaran bahan belum dikonfirmasi
            </caption>
            <Table.Header selectAllLabel="Pilih semua baris pada halaman ini">
              {kolomPengeluaran.map((column) => (
                <Table.Head
                  align={column.align}
                  allowsSorting={Boolean(column.sortValue)}
                  id={column.id}
                  key={column.id}
                  label={column.header}
                  sortLabel={`Urutkan ${column.header} ${tabelPengeluaran.sort?.columnId === column.id && tabelPengeluaran.sort.direction === "ascending" ? "menurun" : "menaik"}`}
                />
              ))}
            </Table.Header>
            <Table.Body>
              {showStateRow ? (
                <TableEmptyState
                  colSpan={kolomPengeluaran.length}
                  message="Belum ada pengeluaran bahan yang perlu dikonfirmasi."
                />
              ) : (
                tabelPengeluaran.visibleRows.map((item) => (
                  <Table.Row id={item.id} key={item.id}>
                    {kolomPengeluaran.map((column) => (
                      <Table.Cell align={column.align} key={column.id}>
                        {column.render(item)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
          {!showStateRow && tabelPengeluaran.totalItems > 0 ? (
            <TablePagination
              labels={PAGINASI_DETAIL}
              onPageChange={tabelPengeluaran.onPageChange}
              page={tabelPengeluaran.page}
              pageSize={tabelPengeluaran.pageSize}
              totalItems={tabelPengeluaran.totalItems}
              totalPages={tabelPengeluaran.totalPages}
            />
          ) : null}
          {fieldErrors.pengeluaran && (
            <p className="mt-1 px-5 pb-3 text-[length:var(--font-size-caption)] font-medium text-[color:var(--status-danger-text)]" id="pengeluaran-error" role="alert">
              {fieldErrors.pengeluaran}
            </p>
          )}
        </TableCard.Root>
        </div>
        <section className="border-t border-[color:var(--border-subtle)] px-5 py-4">
          <div className="flex items-baseline justify-between gap-[var(--space-4)]">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Hasil
            </h2>
            <span className="text-[length:var(--font-size-caption)] text-[color:var(--status-danger-text)]">* Wajib diisi.</span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            <FormField error={fieldErrors.jumlahJadi} label="Jumlah jadi" name="jumlahJadi" required>
              <Input
                aria-invalid={Boolean(fieldErrors.jumlahJadi)}
                onChange={(e) => {
                  setJumlahJadiInput(e.target.value);
                  clearFieldError("jumlahJadi");
                }}
                placeholder={`Contoh: ${formatQtySatuan(targetLembar, satuanTampil)}`}
                trailingAdornment={<span aria-hidden="true">{satuanTampil}</span>}
                type="text"
                value={jumlahJadiInput}
              />
            </FormField>

            <div className="grid gap-[var(--space-2)]">
              <p className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)]">
                Barang dalam proses
              </p>
              <p className="text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)]">
                {formatQtySatuan(barangDalamProses, satuanTampil)}
              </p>
              <p className="text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                Lembar yang belum selesai dilas.
              </p>
            </div>

            <FormField error={fieldErrors.selesaiPada} label="Selesai pada" name="selesaiPada" required>
              <DatePickerField
                invalid={Boolean(fieldErrors.selesaiPada)}
                onChange={(iso) => {
                  setSelesaiPada((prev) => ({ ...prev, tanggal: iso ?? "" }));
                  clearFieldError("selesaiPada");
                }}
                timeZone="Asia/Jakarta"
                value={selesaiPada.tanggal || null}
              />
            </FormField>

            <FormField label="Jam selesai" name="jamSelesai">
              <Input
                aria-invalid={Boolean(fieldErrors.selesaiPada)}
                onChange={(e) => {
                  setSelesaiPada((prev) => ({ ...prev, jam: e.target.value }));
                  clearFieldError("selesaiPada");
                }}
                type="time"
                value={selesaiPada.jam}
              />
            </FormField>

            <div className="grid gap-[var(--space-2)]">
              <p className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)]">
                Operator
              </p>
              <p className="text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)]">
                {operatorText}
              </p>
            </div>
          </div>
        </section>

        {/* Card 2: Pemakaian bahan aktual */}
        <section className="border-t border-[color:var(--border-subtle)] px-5 py-4">
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
            Pemakaian bahan aktual
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            <div className="grid gap-[var(--space-2)]">
              <p className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)]">
                Dikeluarkan Gudang
              </p>
              <p className="text-[length:var(--font-size-body-sm)] text-[color:var(--ink-900)]">
                {formatTonId(dikeluarkanTon)}
              </p>
            </div>

            {pengeluaranTerkonfirmasi ? (
              <div className="md:col-span-2">
                <Notice title="Pemakaian bahan sudah dikonfirmasi" tone="info">
                  Hasil produksi belum tercatat. Lanjutkan dengan mengisi jumlah jadi;
                  pemakaian tidak perlu dikonfirmasi ulang.
                </Notice>
              </div>
            ) : (
              <>
                <FormField error={fieldErrors.terpakai} label="Terpakai pada produk" name="terpakai" required>
                  <Input
                    aria-invalid={Boolean(fieldErrors.terpakai)}
                    onChange={(e) => {
                      setTerpakaiInput(e.target.value);
                      clearFieldError("terpakai");
                    }}
                    trailingAdornment={<span aria-hidden="true">ton</span>}
                    type="text"
                    value={terpakaiInput}
                  />
                </FormField>

                <FormField
                  error={fieldErrors.scrap}
                  helpText={scrapInfoText}
                  label="Scrap"
                  name="scrap"
                  required
                >
                  <Input
                    aria-invalid={Boolean(fieldErrors.scrap)}
                    onChange={(e) => {
                      setScrapInput(e.target.value);
                      clearFieldError("scrap");
                    }}
                    trailingAdornment={<span aria-hidden="true">ton</span>}
                    type="text"
                    value={scrapInput}
                  />
                </FormField>

                <FormField label="Sisa dikembalikan ke Gudang" name="sisaDikembalikan">
                  <Input readOnly value={sisaDikembalikanText} />
                </FormField>
              </>
            )}
          </div>
        </section>

        {/* Card 3: Kendala dan jadwal ulang */}
        {isKurangDariTarget && (
          <section className="border-t border-[color:var(--border-subtle)] px-5 py-4">
            <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">
              Kendala dan jadwal ulang
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
              <div>
                <FormField
                  error={fieldErrors.kendala}
                  helpText="Pilihan: mesin berhenti, kapasitas tidak tersedia, bahan kurang, lainnya."
                  label="Kendala"
                  name="kendala"
                  required
                >
                  <Select
                    items={KENDALA_OPTIONS.map((kendala) => ({ id: kendala, label: kendala }))}
                    onSelectionChange={(key) => {
                      setKendala(key == null ? "" : String(key));
                      clearFieldError("kendala");
                    }}
                    placeholder="Pilih kendala..."
                    selectedKey={kendala || null}
                  >
                    {(item) => <Select.Item {...item} />}
                  </Select>
                </FormField>
              </div>

              <div>
                <FormField error={fieldErrors.keteranganKendala} label="Keterangan" name="keteranganKendala" required>
                  <Input
                    aria-invalid={Boolean(fieldErrors.keteranganKendala)}
                    onChange={(e) => {
                      setKeteranganKendala(e.target.value);
                      clearFieldError("keteranganKendala");
                    }}
                    placeholder="Jelaskan kendala produksi..."
                    type="text"
                    value={keteranganKendala}
                  />
                </FormField>
              </div>

              <div className="md:col-span-2">
                <FormField
                  error={fieldErrors.jadwalUlang}
                  label={`Jadwal ulang ${formatQtySatuan(barangDalamProses, satuanTampil)}`}
                  name="jadwalUlang"
                  required
                >
                  <Input
                    aria-invalid={Boolean(fieldErrors.jadwalUlang)}
                    onChange={(e) => {
                      setJadwalUlang(e.target.value);
                      clearFieldError("jadwalUlang");
                    }}
                    placeholder="Contoh: 29 November 2026 · Mesin las 2"
                    type="text"
                    value={jadwalUlang}
                  />
                </FormField>
              </div>
            </div>
          </section>
        )}

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-3 border-t border-[color:var(--border-subtle)] px-5 py-4">
          <Button pending={pending} type="submit">
            {isKurangDariTarget
              ? `Simpan, kirim ${formatQtySatuan(validJumlahJadi, satuanTampil)} ke QC`
              : "Simpan, kirim ke QC"}
          </Button>

          <Link
            href="/produksi/hasil-produksi"
            className={buttonVariants({ variant: "outline" })}
          >
            Batal
          </Link>


        </div>
        </div>
      </Form>
      )}
      {tampilQc && hasilTerakhir && (
        <Form className="border-t border-[color:var(--border-subtle)] px-5 py-4" onSubmit={handleQc}>
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">Keputusan QC</h2>
          <p className="mt-1 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">Jumlah diproses: {formatQtySatuan(Number(hasilTerakhir.qtyDiproses), satuanTampil)}.</p>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <FormField error={fieldErrors.qtyLulus} label={`Lulus (${satuanTampil})`} name="qtyLulus">
              <Input inputMode="numeric" onChange={(e) => { clearFieldError("qtyLulus"); setQtyLulusInput(e.target.value); }} value={qtyLulusInput} />
            </FormField>
            <FormField error={fieldErrors.qtyRework} label={`Rework (${satuanTampil})`} name="qtyRework">
              <Input inputMode="numeric" onChange={(e) => { clearFieldError("qtyRework"); setQtyReworkInput(e.target.value); }} value={qtyReworkInput} />
            </FormField>
            <FormField error={fieldErrors.qtyReject} label={`Reject (${satuanTampil})`} name="qtyReject">
              <Input inputMode="numeric" onChange={(e) => { clearFieldError("qtyReject"); setQtyRejectInput(e.target.value); }} value={qtyRejectInput} />
            </FormField>
          </div>
          <FormField label="Catatan" name="qcCatatan">
            <Input onChange={(e) => setQcCatatan(e.target.value)} value={qcCatatan} />
          </FormField>
          <Button className="mt-4" pending={pending} type="submit">
            Simpan keputusan QC
          </Button>
        </Form>
      )}
      {tampilTerima && (
        <Form className="border-t border-[color:var(--border-subtle)] px-5 py-4" onSubmit={handleTerima}>
          <h2 className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]">Terima barang jadi</h2>
          <p className="mt-1 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">Kunci QC: {hasilTerakhir?.kunciQc}</p>
          <FormField label="Jumlah diterima" name="qtyTerima">
            <Input
              onChange={(e) => setQtyTerimaInput(e.target.value)}
              placeholder={hasilTerakhir?.qc?.qtyLulus ?? ""}
              value={qtyTerimaInput}
            />
          </FormField>
          <FormField
            error={fieldErrors.gudangTujuan}
            helpText="Default: gudang yang sudah menyimpan produk jadi. Bisa diubah bila perlu."
            label="Gudang tujuan"
            name="gudangTujuan"
            required
          >
            <Select
              items={(data?.gudangOptions ?? []).map((item) => ({
                id: item.id,
                label: item.nama,
              }))}
              onSelectionChange={(key) => {
                setGudangTujuan(key == null ? null : String(key));
                clearFieldError("gudangTujuan");
              }}
              placeholder="Pilih gudang tujuan..."
              selectedKey={gudangTujuanTerpilih || null}
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
          <Button className="mt-4" pending={pending} type="submit">
            Terima barang jadi
          </Button>
        </Form>
      )}
      {tampilRingkasanQc && hasilTerakhir?.qc ? (
        <section
          aria-labelledby="ringkasan-qc"
          className="border-t border-[color:var(--border-subtle)] px-5 py-4"
        >
          <h2
            className="text-[length:var(--font-size-section)] font-semibold text-[color:var(--ink-900)]"
            id="ringkasan-qc"
          >
            Hasil QC
          </h2>
          <p className="mt-1 text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
            Percobaan {hasilTerakhir.percobaan} · keputusan {labelKeputusanQc}.
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-[var(--space-4)] md:grid-cols-4">
            <div className="min-w-0">
              <dt className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
                Jumlah diproses
              </dt>
              <dd className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {formatQtySatuan(Number(hasilTerakhir.qtyDiproses), satuanTampil)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
                Lulus
              </dt>
              <dd className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {formatQtySatuan(Number(hasilTerakhir.qc.qtyLulus), satuanTampil)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
                Rework
              </dt>
              <dd className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {formatQtySatuan(Number(hasilTerakhir.qc.qtyRework), satuanTampil)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[length:var(--font-size-caption)] font-medium text-[color:var(--text-muted)]">
                Reject
              </dt>
              <dd className="mt-1 text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--ink-900)]">
                {formatQtySatuan(Number(hasilTerakhir.qc.qtyReject), satuanTampil)}
              </dd>
            </div>
          </dl>

          {langkahBerikutnya ? (
            <Notice className="mt-4" tone={nadaRingkasanQc}>
              {langkahBerikutnya}
            </Notice>
          ) : null}
        </section>
      ) : null}
      </div>
    </div>
  );
}

export function CatatHasilSpkScreen({ nomorSpk }: { nomorSpk?: string }) {
  return (
    <Suspense fallback={<LoadingState judul="Memuat formulir..." variant="inline" />}>
      <CatatHasilSpkContent initialNomorSpk={nomorSpk} />
    </Suspense>
  );
}
