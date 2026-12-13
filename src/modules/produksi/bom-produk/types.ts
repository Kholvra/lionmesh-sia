export interface BomItem {
  id: string;
  bomId: string;
  produkId: string;
  produkNama: string;
  produkKode: string;
  produkSatuanKode: string;
  versiNumber: number;
  berlakuDari: string;
  berlakuDariISO: string;
  toleransiScrap: string;
  toleransiReject: string;
  jumlahPerLembarKg: number;
  komponenKode: string;
  komponenNama: string;
  komponenProdukId: string;
  satuanId: string;
  satuanKode: string;
  komponenList?: {
    produkId: string;
    kode: string;
    nama: string;
    qtyPerUnit: number;
    satuanId: string;
    satuanKode: string;
  }[];
  status: "BERLAKU" | "TERJADWAL" | "DIGANTIKAN";
}

export interface BomFormData {
  bomList: BomItem[];
  produkOptions: { id: string; kode: string; nama: string }[];
  bahanOptions: {
    id: string; kode: string; nama: string; satuanId: string; satuanKode: string;
  }[];
}
