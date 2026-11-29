export interface LaporanProduksiRow {
  nomorSpk: string;
  produkNama: string;
  produkKode: string;
  tanggalSelesai: string;
  jumlahDiproses: number;
  lulusQc: number;
  rework: number;
  reject: number;
  kerugianProduksiRp: number;
  yieldPersen: number | null; // lolos / diproses; null bila pembagi nol
  efisiensiBahanPersen: number | null; // standar / aktual; null bila pembagi nol
}

export interface LaporanWipRow {
  nomorSpk: string;
  produkNama: string;
  tanggalMulai: string;
  statusWo: string;
  targetLembar: number;
  selesaiLembar: number;
  biayaBahanWipRp: number;
  biayaTklWipRp: number;
  biayaOverheadWipRp: number;
  totalSaldoWipRp: number;
}

export interface RekapPersediaanRow {
  kategori: "Bahan Baku" | "Barang Dalam Proses (WIP)" | "Barang Jadi";
  produkKode: string;
  produkNama: string;
  satuan: string;
  kuantitas: number;
  hargaRataRp: number;
  totalNilaiRp: number;
  gudang: string;
}

export interface LaporanData {
  periodeOptions: { value: string; label: string }[];
  produksi: LaporanProduksiRow[];
  gudangOptions: { id: string; nama: string }[];
  wip: LaporanWipRow[];
  persediaan: RekapPersediaanRow[];
}
