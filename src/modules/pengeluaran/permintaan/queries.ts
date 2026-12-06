import type { SupabaseClient } from "@supabase/supabase-js";

import {
  getPengadaanExecutionContext,
  getPermintaanPembelian,
  listPermintaanPembelian,
  type PermintaanPembelianItem,
  type PermintaanPembelianView,
} from "@/core/pengadaan";
import { listGudang, listProduk, listSatuan } from "@/core/master";
import type { RiwayatStatus } from "@/core/dokumen";
import { cekIzin } from "@/lib/auth/permissions";
import type { Peran } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

/** Actions the document server actions can perform; keys mirror `transisi_dokumen_sah.aksi`. */
export const PERMINTAAN_AKSI = [
  "AJUKAN",
  "PERIKSA",
  "REVISI",
  "SETUJUI",
  "TOLAK",
  "BATAL",
] as const;
export type PermintaanAksi = (typeof PERMINTAAN_AKSI)[number];
export type PermintaanTransisi = Readonly<Record<PermintaanAksi, boolean>>;

const TANPA_TRANSISI: PermintaanTransisi = {
  AJUKAN: false,
  PERIKSA: false,
  REVISI: false,
  SETUJUI: false,
  TOLAK: false,
  BATAL: false,
};

/**
 * Allowed transitions come from the authoritative server table. An unreadable
 * table yields no buttons: the client must never guess a transition.
 */
async function ambilTransisi(
  client: SupabaseClient,
  status: string,
): Promise<PermintaanTransisi> {
  const { data, error } = await client
    .from("transisi_dokumen_sah")
    .select("aksi")
    .eq("dari_status", status);
  if (error) return TANPA_TRANSISI;

  const tersedia = new Set((data ?? []).map((row) => String(row.aksi)));
  return {
    AJUKAN: tersedia.has("AJUKAN"),
    PERIKSA: tersedia.has("PERIKSA"),
    REVISI: tersedia.has("REVISI"),
    SETUJUI: tersedia.has("SETUJUI"),
    TOLAK: tersedia.has("TOLAK"),
    BATAL: tersedia.has("BATAL"),
  };
}

export interface PermintaanPageData {
  daftar: PermintaanPembelianView[];
  terpilih:
    | {
        header: PermintaanPembelianView;
        detail: PermintaanPembelianItem[];
        riwayat: RiwayatStatus[];
      }
    | null;
  transisi: PermintaanTransisi;
  produk: Awaited<ReturnType<typeof listProduk>>["data"];
  satuan: Awaited<ReturnType<typeof listSatuan>>["data"];
  gudang: Awaited<ReturnType<typeof listGudang>>["data"];
  /** Master-list failure, kept separate from the list/detail error. */
  masterError: string | null;
  error: string | null;
}

function bolehMelihat(peran: Peran | null): boolean {
  return (
    cekIzin(peran, "lihat_permintaan_pembelian") ||
    cekIzin(peran, "lihat_permintaan_pembelian_sendiri")
  );
}

export async function getPermintaanPageData(
  peran: Peran | null,
  permintaanId?: string,
): Promise<PermintaanPageData> {
  const context = await getPengadaanExecutionContext();
  if (!context.ok) {
    return {
      daftar: [],
      terpilih: null,
      transisi: TANPA_TRANSISI,
      produk: [],
      satuan: [],
      gudang: [],
      masterError: null,
      error: context.message,
    };
  }

  if (!bolehMelihat(peran)) {
    return {
      daftar: [],
      terpilih: null,
      transisi: TANPA_TRANSISI,
      produk: [],
      satuan: [],
      gudang: [],
      masterError: null,
      error: null,
    };
  }

  const client = context.data.supabase;
  const pemohonId = cekIzin(peran, "lihat_permintaan_pembelian_sendiri")
    ? context.data.actorId
    : undefined;
  // `produk_master` (and the other master views) filter on is_active_staff(),
  // which reads auth.uid(). A service-role request has no user JWT, so the view
  // returns zero rows and the product picker looks empty. Master lists come
  // from the caller's session; the document queries stay on the admin client.
  const sesiClient = await createClient();

  const [daftar, produk, satuan, gudang] = await Promise.all([
    listPermintaanPembelian(client, { pemohonId }),
    listProduk(sesiClient, { aktif: true }),
    listSatuan(sesiClient, { aktif: true }),
    listGudang(sesiClient, { aktif: true }),
  ]);
  const masterError = produk.error ?? satuan.error ?? gudang.error;

  let terpilih: PermintaanPageData["terpilih"] = null;
  let transisi: PermintaanTransisi = TANPA_TRANSISI;
  if (permintaanId) {
    const detail = await getPermintaanPembelian(client, permintaanId);
    if (!detail.ok) {
      return {
        daftar: daftar.ok ? daftar.data : [],
        terpilih: null,
        transisi: TANPA_TRANSISI,
        produk: produk.data,
        satuan: satuan.data,
        gudang: gudang.data,
        masterError,
        error: detail.message,
      };
    }
    if (detail.data && (!pemohonId || detail.data.header.pemohonId === pemohonId)) {
      terpilih = detail.data;
      transisi = await ambilTransisi(client, detail.data.header.status);
    }
  }

  return {
    daftar: daftar.ok ? daftar.data : [],
    terpilih,
    transisi,
    produk: produk.data,
    satuan: satuan.data,
    gudang: gudang.data,
    masterError,
    error: daftar.ok ? masterError : daftar.message,
  };
}
