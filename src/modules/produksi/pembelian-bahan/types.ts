import type { BomItem } from "@/modules/produksi/bom-produk/types";
import type { SpkItem } from "@/modules/produksi/perintah-produksi/types";

export type PrFilterTab =
  | "diperiksa_purchasing"
  | "menunggu_pembelian"
  | "dikeluarkan";

export interface PurchaseRequestItem {
  id: string;
  dokumenId: string;
  woId: string;
  gudangId: string;
  nomorPr: string;
  nomorSpk: string | null;
  produkLabel: string;
  bahanNama: string;
  bahanKode: string;
  jumlahDimintaTon: number | null;
  dibutuhkanPalingLambat: string;
  statusDokumen: string;
  status: "DIPERIKSA_PURCHASING" | "MENUNGGU_PEMBELIAN" | "DIKELUARKAN";
  createdAtShort: string;
}

export interface PembelianFormData {
  spk: SpkItem | null;
  bom: BomItem | null;
  stokTon: number | null;
  komponen: {
    produkId: string;
    kode: string;
    nama: string;
    satuanId: string;
    satuanKode: string;
    kebutuhanTon: number;
    kekuranganTon: number;
    kekuranganText: string;
  }[];
  pr: PurchaseRequestItem[];
  gudangOptions: { id: string; nama: string }[];
}
