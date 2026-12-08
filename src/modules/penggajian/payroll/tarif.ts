import type { BarisTer } from "@/modules/penggajian/payroll/tarif-ter";

/*
 * Versioned rate tables (D-19). A period uses, per table, the newest version
 * whose berlakuDari is on or before the period's last day (P-09). Rows live in
 * `tarif_payroll`; every version names its source.
 */

export type VersiTarif<T> = {
  versi: string;
  berlakuDari: string;
  sumber: string;
  contoh?: boolean;
  nilai: T;
};

export type NilaiTer = {
  A: readonly BarisTer[];
  B: readonly BarisTer[];
  C: readonly BarisTer[];
};

export type TarifBpjs = {
  jhtPekerjaPersen: number;
  jpPekerjaPersen: number;
  jpBatasUpah: number;
  kesehatanPekerjaPersen: number;
  kesehatanBatasUpah: number;
  jhtPemberiKerjaPersen: number;
  jpPemberiKerjaPersen: number;
  kesehatanPemberiKerjaPersen: number;
  jkkPersen: number;
  jkmPersen: number;
};

/** Overtime multipliers per golongan; only working-day overtime has a verified table. */
export type TarifLembur = {
  pembagiUpahSejam: number;
  pengaliJamPertama: number;
  pengaliJamBerikutnya: number;
};

export type TarifPerusahaan = {
  tunjanganTetapPerJabatan: Record<string, number>;
  tunjanganKehadiranPerHari: number;
};

export type TabelTarif = {
  ter: VersiTarif<NilaiTer>[];
  bpjs: VersiTarif<TarifBpjs>[];
  lemburHariKerja: VersiTarif<TarifLembur>[];
  perusahaan: VersiTarif<TarifPerusahaan>[];
};

export type BarisTarifDb = {
  jenis: string;
  versi: string;
  berlaku_dari: string;
  sumber: string;
  contoh: boolean;
  nilai: unknown;
};

export function susunTabelTarif(rows: readonly BarisTarifDb[]): TabelTarif {
  const hasil: TabelTarif = {
    ter: [],
    bpjs: [],
    lemburHariKerja: [],
    perusahaan: [],
  };

  for (const row of rows) {
    const umum = {
      versi: row.versi,
      berlakuDari: row.berlaku_dari,
      sumber: row.sumber,
      contoh: row.contoh,
    };

    if (row.jenis === "ter") {
      hasil.ter.push({ ...umum, nilai: row.nilai as NilaiTer });
    } else if (row.jenis === "bpjs") {
      hasil.bpjs.push({ ...umum, nilai: row.nilai as TarifBpjs });
    } else if (row.jenis === "lembur") {
      hasil.lemburHariKerja.push({
        ...umum,
        nilai: row.nilai as TarifLembur,
      });
    } else if (row.jenis === "perusahaan") {
      hasil.perusahaan.push({
        ...umum,
        nilai: row.nilai as TarifPerusahaan,
      });
    }
  }

  return hasil;
}

export function versiBerlaku<T>(
  daftar: readonly VersiTarif<T>[],
  tanggalAkhir: string,
): VersiTarif<T> | null {
  return (
    [...daftar]
      .filter((v) => v.berlakuDari <= tanggalAkhir)
      .sort((a, b) => b.berlakuDari.localeCompare(a.berlakuDari))[0] ?? null
  );
}
