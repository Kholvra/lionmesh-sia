import type { SupabaseClient } from "@supabase/supabase-js";

import { readAllPages } from "@/core/dashboard/pagination";
import { listRiwayatStatus, type RiwayatStatus } from "@/core/dokumen";
import { getTarifPpnUntukTanggal } from "@/core/pajak";
import { formatQtyDesimal, qtyDesimal } from "./qty";
import { fail, ok, type Result } from "@/lib/result";
import type {
  ExceptionPengadaanView,
  ImporMutasiView,
  InvoicePemasokDetail,
  InvoicePemasokView,
  MutasiBankView,
  PembayaranPemasokDetail,
  PembayaranPemasokView,
  PemilihanPemasokView,
  PenerimaanDetail,
  PenerimaanQcView,
  PenerimaanSiapInvoice,
  PenerimaanView,
  PermintaanPembelian,
  PermintaanPembelianItem,
  PermintaanPembelianView,
  PoSiapTerima,
  ProfilPemetaanBankView,
  PurchaseOrderDetail,
  PurchaseOrderView,
  RekeningBank,
  ReturPemasokDetail,
  ReturPemasokView,
  RiwayatHarga,
  UtangInvoiceView,
} from "./types";

type Row = Record<string, unknown>;

function asString(value: unknown): string {
  return typeof value === "string" ? value : String(value ?? "");
}

function asNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value);
}


async function ambilDokumen(
  client: SupabaseClient,
  ids: string[],
): Promise<Map<string, Row>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await client
    .from("dokumen")
    .select("id,nomor,status,versi,nominal::text,pembuat_id,created_at,updated_at")
    .in("id", ids);
  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as unknown as Row[]).map((row) => [asString(row.id), row]));
}

async function ambilPemohon(
  client: SupabaseClient,
  ids: string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await client
    .from("profiles")
    .select("id,display_name")
    .in("id", ids);
  if (error) throw new Error(error.message);
  return new Map(
    ((data ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.display_name) || "Pengguna",
    ]),
  );
}

function mapView(row: Row, dokumen: Row, pemohonNama: string): PermintaanPembelianView {
  return {
    dokumenId: asString(row.dokumen_id),
    nomor: asString(dokumen.nomor),
    status: asString(dokumen.status) as PermintaanPembelianView["status"],
    versi: asNumber(dokumen.versi),
    nominal: dokumen.nominal === null ? null : asString(dokumen.nominal),
    pemohonId: asString(dokumen.pembuat_id),
    pemohonNama,
    gudangId: asString(row.gudang_id),
    woId: row.wo_id === null ? null : asString(row.wo_id),
    keterangan: row.keterangan === null ? null : asString(row.keterangan),
    tanggalButuh: asString(row.tanggal_butuh),
    createdAt: asString(dokumen.created_at),
    updatedAt: asString(dokumen.updated_at),
  };
}

export async function listPermintaanPembelian(
  client: SupabaseClient,
  options: { pemohonId?: string; statuses?: readonly string[] } = {},
): Promise<Result<PermintaanPembelianView[]>> {
  const { data, error } = await client
    .from("permintaan_pembelian")
    .select("dokumen_id,wo_id,gudang_id,keterangan,tanggal_butuh,updated_at")
    .order("updated_at", { ascending: false });

  if (error) return fail(error.message);

  const rows = (data ?? []) as unknown as Row[];
  try {
    const docs = await ambilDokumen(client, rows.map((row) => asString(row.dokumen_id)));
    const pemohon = await ambilPemohon(
      client,
      [...docs.values()].map((doc) => asString(doc.pembuat_id)),
    );
    const views = rows
      .map((row) => {
        const doc = docs.get(asString(row.dokumen_id));
        return doc
          ? mapView(row, doc, pemohon.get(asString(doc.pembuat_id)) ?? "Pengguna")
          : null;
      })
      .filter((view): view is PermintaanPembelianView => view !== null)
      .filter((view) => !options.pemohonId || view.pemohonId === options.pemohonId)
      .filter((view) => !options.statuses || options.statuses.includes(view.status));
    return ok(views);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal membaca dokumen.");
  }
}

export async function listPermintaanPembelianItems(
  client: SupabaseClient,
  dokumenIds: readonly string[],
): Promise<Result<PermintaanPembelianItem[]>> {
  const ids = [...new Set(dokumenIds)];
  const items: PermintaanPembelianItem[] = [];
  for (let start = 0; start < ids.length; start += 100) {
    const batch = ids.slice(start, start + 100);
    let offset = 0;
    let expected: number | null = null;
    do {
      const { data, error, count } = await client.from("permintaan_pembelian_item")
        .select("id,permintaan_id,produk_id,satuan_id,qty::text,urutan", { count: "exact" })
        .in("permintaan_id", batch).order("urutan", { ascending: true })
        .order("id", { ascending: true }).range(offset, offset + 999);
      if (error) return fail(error.message);
      if (count === null || (expected !== null && count !== expected) || !data ||
        (data.length === 0 && offset < count)) {
        return fail("Data berubah saat dimuat. Silakan coba lagi.");
      }
      expected = count;
      items.push(...(data as unknown as Row[]).map((item) => ({
        id: asString(item.id), permintaan_id: asString(item.permintaan_id),
        produk_id: asString(item.produk_id), satuan_id: asString(item.satuan_id),
        qty: asString(item.qty), urutan: asNumber(item.urutan),
      })));
      offset += data.length;
    } while (offset < (expected ?? 0));
  }
  items.sort((a, b) => a.urutan - b.urutan || a.id.localeCompare(b.id));
  return ok(items);
}

export async function getPermintaanPembelian(
  client: SupabaseClient,
  dokumenId: string,
): Promise<
  Result<
    | {
        header: PermintaanPembelianView;
        detail: PermintaanPembelianItem[];
        riwayat: RiwayatStatus[];
      }
    | null
  >
> {
  const { data, error } = await client
    .from("permintaan_pembelian")
    .select("dokumen_id,wo_id,gudang_id,keterangan,tanggal_butuh,updated_at")
    .eq("dokumen_id", dokumenId)
    .maybeSingle();

  if (error) return fail(error.message);
  if (!data) return ok(null);

  const row = data as unknown as Row;
  const { data: dok, error: dokError } = await client
    .from("dokumen")
    .select("id,nomor,status,versi,nominal::text,pembuat_id,created_at,updated_at")
    .eq("id", dokumenId)
    .single();
  if (dokError) return fail(dokError.message);

  const { data: items, error: itemError } = await client
    .from("permintaan_pembelian_item")
    .select("id,permintaan_id,produk_id,satuan_id,qty::text,urutan")
    .eq("permintaan_id", dokumenId)
    .order("urutan", { ascending: true });
  if (itemError) return fail(itemError.message);

  const riwayat = await listRiwayatStatus(client, dokumenId);
  if (!riwayat.ok) return riwayat;

  let pemohonNama = "Pengguna";
  try {
    const pemohon = await ambilPemohon(client, [asString((dok as unknown as Row).pembuat_id)]);
    pemohonNama = pemohon.get(asString((dok as unknown as Row).pembuat_id)) ?? "Pengguna";
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal membaca pemohon.");
  }

  return ok({
    header: mapView(row, dok as unknown as Row, pemohonNama),
    detail: ((items ?? []) as unknown as Row[]).map((item) => ({
      id: asString(item.id),
      permintaan_id: asString(item.permintaan_id),
      produk_id: asString(item.produk_id),
      satuan_id: asString(item.satuan_id),
      qty: asString(item.qty),
      urutan: asNumber(item.urutan),
    })),
    riwayat: riwayat.data,
  });
}

export type { PermintaanPembelian };

/**
 * Penawaran prices live per item and supplier. A supplier can only be chosen
 * once it quotes every item of the request, so this read returns raw rows and
 * the display layer aggregates them.
 */
export async function getPemilihanPemasok(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<PemilihanPemasokView | null>> {
  const detail = await getPermintaanPembelian(client, dokumenId);
  if (!detail.ok) return detail;
  if (!detail.data) return ok(null);

  const { data: pr, error: prError } = await client
    .from("permintaan_pembelian")
    .select("pemasok_id,alasan_pemilihan")
    .eq("dokumen_id", dokumenId)
    .single();
  if (prError) return fail(prError.message);

  const { data: penawaran, error: penawaranError } = await client
    .from("penawaran_harga")
    .select("id,permintaan_id,item_id,pemasok_id,harga::text,tanggal,created_at")
    .eq("permintaan_id", dokumenId)
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false });
  if (penawaranError) return fail(penawaranError.message);

  const header = pr as unknown as Row;
  const pemasokTerpilihId =
    header.pemasok_id === null ? null : asString(header.pemasok_id);
  const namaPemasok = pemasokTerpilihId
    ? await ambilPemasokNama(client, [pemasokTerpilihId])
    : new Map<string, string>();

  return ok({
    header: detail.data.header,
    items: detail.data.detail,
    penawaran: ((penawaran ?? []) as unknown as Row[]).map((row) => ({
      id: asString(row.id),
      permintaanId: asString(row.permintaan_id),
      itemId: asString(row.item_id),
      pemasokId: asString(row.pemasok_id),
      harga: asString(row.harga),
      tanggal: asString(row.tanggal),
      createdAt: asString(row.created_at),
    })),
    pemasokTerpilihId,
    pemasokTerpilihNama:
      pemasokTerpilihId === null
        ? null
        : (namaPemasok.get(pemasokTerpilihId) ?? pemasokTerpilihId),
    alasanPemilihan: header.alasan_pemilihan === null ? null : asString(header.alasan_pemilihan),
    riwayat: detail.data.riwayat,
  });
}

/**
 * Price history per product across every request, so Purchasing can see what a
 * supplier quoted before on the same product (PG-004 AC-06).
 */
export async function listRiwayatHarga(
  client: SupabaseClient,
  produkIds: readonly string[],
): Promise<Result<RiwayatHarga[]>> {
  if (produkIds.length === 0) return ok([]);

  const { data: items, error: itemError } = await client
    .from("permintaan_pembelian_item")
    .select("id,produk_id")
    .in("produk_id", [...produkIds]);
  if (itemError) return fail(itemError.message);

  const itemRows = (items ?? []) as unknown as Row[];
  if (itemRows.length === 0) return ok([]);

  const produkByItem = new Map(
    itemRows.map((row) => [asString(row.id), asString(row.produk_id)]),
  );

  const { data: harga, error: hargaError } = await client
    .from("penawaran_harga")
    .select("id,item_id,pemasok_id,harga::text,tanggal")
    .in("item_id", [...produkByItem.keys()])
    .order("tanggal", { ascending: false })
    .limit(200);
  if (hargaError) return fail(hargaError.message);

  const hargaRows = (harga ?? []) as unknown as Row[];
  const { data: pemasok, error: pemasokError } = await client
    .from("pemasok")
    .select("id,nama")
    .in("id", [...new Set(hargaRows.map((row) => asString(row.pemasok_id)))]);
  if (pemasokError) return fail(pemasokError.message);

  const namaPemasok = new Map(
    ((pemasok ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.nama),
    ]),
  );

  return ok(
    hargaRows.map((row) => ({
      id: asString(row.id),
      produkId: produkByItem.get(asString(row.item_id)) ?? "",
      pemasokId: asString(row.pemasok_id),
      pemasokNama: namaPemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
      harga: asString(row.harga),
      tanggal: asString(row.tanggal),
    })),
  );
}

export async function listPurchaseOrder(
  client: SupabaseClient,
): Promise<Result<PurchaseOrderView[]>> {
  const { data, error } = await client
    .from("po")
    .select("dokumen_id,permintaan_id,pemasok_id,tanggal,catatan_konfirmasi")
    .order("tanggal", { ascending: false });
  if (error) return fail(error.message);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  try {
    const docs = await ambilDokumen(
      client,
      rows.map((row) => asString(row.dokumen_id)),
    );
    const prDocs = await ambilDokumen(
      client,
      rows.map((row) => asString(row.permintaan_id)),
    );
    const pemasok = await ambilPemasokNama(
      client,
      rows.map((row) => asString(row.pemasok_id)),
    );

    return ok(
      rows
        .map((row) => {
          const doc = docs.get(asString(row.dokumen_id));
          if (!doc) return null;
          return mapPurchaseOrder(
            row,
            doc,
            prDocs.get(asString(row.permintaan_id)) ?? null,
            pemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
          );
        })
        .filter((view): view is PurchaseOrderView => view !== null),
    );
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal membaca purchase order.");
  }
}

export async function getPurchaseOrder(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<PurchaseOrderDetail | null>> {
  const { data, error } = await client
    .from("po")
    .select("dokumen_id,permintaan_id,pemasok_id,tanggal,catatan_konfirmasi")
    .eq("dokumen_id", dokumenId)
    .maybeSingle();
  if (error) return fail(error.message);
  if (!data) return ok(null);

  const row = data as unknown as Row;
  const docs = await ambilDokumen(client, [dokumenId, asString(row.permintaan_id)]);
  const doc = docs.get(dokumenId);
  if (!doc) return fail("Dokumen purchase order tidak ditemukan.");

  const pemasok = await ambilPemasokNama(client, [asString(row.pemasok_id)]);

  const { data: items, error: itemError } = await client
    .from("po_item")
    .select("id,po_id,produk_id,qty::text,harga_satuan::text,ppn_persen::text,urutan")
    .eq("po_id", dokumenId)
    .order("urutan", { ascending: true });
  if (itemError) return fail(itemError.message);

  const riwayat = await listRiwayatStatus(client, dokumenId);
  if (!riwayat.ok) return riwayat;

  return ok({
    header: mapPurchaseOrder(
      row,
      doc,
      docs.get(asString(row.permintaan_id)) ?? null,
      pemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
    ),
    items: ((items ?? []) as unknown as Row[]).map((item) => ({
      id: asString(item.id),
      po_id: asString(item.po_id),
      produk_id: asString(item.produk_id),
      qty: asString(item.qty),
      harga_satuan: asString(item.harga_satuan),
      ppn_persen: asString(item.ppn_persen),
      urutan: asNumber(item.urutan),
    })),
    riwayat: riwayat.data,
  });
}

export async function getTarifPpn(
  client: SupabaseClient,
  tanggal: string,
): Promise<Result<string | null>> {
  const hasil = await getTarifPpnUntukTanggal(client, tanggal);
  if (!hasil.ok) return fail(hasil.message);
  return ok(hasil.data === null ? null : (hasil.data * 100).toFixed(2));
}

function mapPurchaseOrder(
  row: Row,
  dokumen: Row,
  permintaan: Row | null,
  pemasokNama: string,
): PurchaseOrderView {
  return {
    dokumenId: asString(row.dokumen_id),
    nomor: asString(dokumen.nomor),
    status: asString(dokumen.status) as PurchaseOrderView["status"],
    versi: asNumber(dokumen.versi),
    tanggal: asString(row.tanggal),
    pemasokId: asString(row.pemasok_id),
    pemasokNama,
    permintaanId: asString(row.permintaan_id),
    permintaanNomor: permintaan === null ? null : asString(permintaan.nomor),
    nominal: dokumen.nominal === null ? null : asString(dokumen.nominal),
    catatanKonfirmasi:
      row.catatan_konfirmasi === null ? null : asString(row.catatan_konfirmasi),
    createdAt: asString(dokumen.created_at),
  };
}

async function ambilPemasokNama(
  client: SupabaseClient,
  ids: string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await client
    .from("pemasok")
    .select("id,nama")
    .in("id", [...new Set(ids)]);
  if (error) throw new Error(error.message);
  return new Map(
    ((data ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.nama),
    ]),
  );
}

export async function listPenerimaan(
  client: SupabaseClient,
): Promise<Result<PenerimaanView[]>> {
  const { data, error } = await readAllPages((from, to) =>
    client
      .from("penerimaan")
      .select("dokumen_id,po_id,gudang_id,jenis,tanggal")
      .order("tanggal", { ascending: false })
      .range(from, to),
  );
  if (error) return fail(error);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  try {
    const docs = await ambilDokumen(
      client,
      rows.map((row) => asString(row.dokumen_id)),
    );
    const poDocs = await ambilDokumen(
      client,
      rows.map((row) => asString(row.po_id)),
    );
    const gudang = await ambilGudangNama(
      client,
      rows.map((row) => asString(row.gudang_id)),
    );

    return ok(
      rows
        .map((row) => {
          const doc = docs.get(asString(row.dokumen_id));
          if (!doc) return null;
          return mapPenerimaan(
            row,
            doc,
            poDocs.get(asString(row.po_id)) ?? null,
            gudang.get(asString(row.gudang_id)) ?? "Gudang",
          );
        })
        .filter((view): view is PenerimaanView => view !== null),
    );
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal membaca penerimaan.");
  }
}

export async function getPenerimaan(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<PenerimaanDetail | null>> {
  const { data, error } = await client
    .from("penerimaan")
    .select("dokumen_id,po_id,gudang_id,jenis,tanggal")
    .eq("dokumen_id", dokumenId)
    .maybeSingle();
  if (error) return fail(error.message);
  if (!data) return ok(null);

  const row = data as unknown as Row;
  const poId = asString(row.po_id);
  const docs = await ambilDokumen(client, [dokumenId, poId]);
  const doc = docs.get(dokumenId);
  const poDoc = docs.get(poId) ?? null;
  if (!doc) return fail("Dokumen penerimaan tidak ditemukan.");

  const gudang = await ambilGudangNama(client, [asString(row.gudang_id)]);

  const { data: items, error: itemError } = await client
    .from("penerimaan_item")
    .select("id,po_item_id,qty_diterima::text,qty_lulus::text")
    .eq("penerimaan_id", dokumenId);
  if (itemError) return fail(itemError.message);

  const itemRows = (items ?? []) as unknown as Row[];
  const poItemIds = itemRows.map((item) => asString(item.po_item_id));
  const { data: poItems, error: poItemError } = poItemIds.length
    ? await client
        .from("po_item")
        .select("id,produk_id,qty::text")
        .in("id", poItemIds)
    : { data: [], error: null };
  if (poItemError) return fail(poItemError.message);

  const poItemById = new Map(
    ((poItems ?? []) as unknown as Row[]).map((item) => [asString(item.id), item]),
  );

  const riwayat = await listRiwayatStatus(client, dokumenId);
  if (!riwayat.ok) return riwayat;

  const punyaQc =
    doc.status === "QC_LULUS" ||
    doc.status === "QC_GAGAL" ||
    itemRows.some((item) => item.qty_lulus !== null);

  return ok({
    header: mapPenerimaan(
      row,
      doc,
      poDoc,
      gudang.get(asString(row.gudang_id)) ?? "Gudang",
    ),
    items: itemRows.map((item) => {
      const poItem = poItemById.get(asString(item.po_item_id));
      return {
        id: asString(item.id),
        poItemId: asString(item.po_item_id),
        produkId: poItem ? asString(poItem.produk_id) : "",
        qtyDiterima: asString(item.qty_diterima),
        qtyLulus: item.qty_lulus === null ? null : asString(item.qty_lulus),
        qtyPo: poItem ? asString(poItem.qty) : "0",
      };
    }),
    riwayat: riwayat.data,
    bisaDibatalkan: !punyaQc && doc.status === "DITERIMA",
  });
}

/** Purchase orders still open for receipt, with the remaining qty per line. */
export async function listPoSiapTerima(
  client: SupabaseClient,
): Promise<Result<PoSiapTerima[]>> {
  const daftar = await listPurchaseOrder(client);
  if (!daftar.ok) return daftar;

  const terbuka = daftar.data.filter(
    (po) => po.status === "DITERBITKAN" || po.status === "DITERIMA_SEBAGIAN",
  );
  if (terbuka.length === 0) return ok([]);

  const poIds = terbuka.map((po) => po.dokumenId);
  const { data: items, error: itemError } = await client
    .from("po_item")
    .select("id,po_id,produk_id,qty::text,urutan")
    .in("po_id", poIds)
    .order("urutan", { ascending: true });
  if (itemError) return fail(itemError.message);

  const { data: penerimaan, error: terimaError } = await client
    .from("penerimaan")
    .select("dokumen_id,po_id")
    .in("po_id", poIds);
  if (terimaError) return fail(terimaError.message);

  const terimaRows = (penerimaan ?? []) as unknown as Row[];
  const terimaDocs = await ambilDokumen(
    client,
    terimaRows.map((row) => asString(row.dokumen_id)),
  );
  const aktif = terimaRows
    .filter((row) => {
      const doc = terimaDocs.get(asString(row.dokumen_id));
      return doc !== undefined && asString(doc.status) !== "DIBATALKAN";
    })
    .map((row) => asString(row.dokumen_id));

  const { data: terimaItem, error: terimaItemError } = aktif.length
    ? await client
        .from("penerimaan_item")
        .select("penerimaan_id,po_item_id,qty_diterima::text")
        .in("penerimaan_id", aktif)
    : { data: [], error: null };
  if (terimaItemError) return fail(terimaItemError.message);

  const sudah = new Map<string, bigint>();
  for (const row of (terimaItem ?? []) as unknown as Row[]) {
    const key = asString(row.po_item_id);
    sudah.set(
      key,
      (sudah.get(key) ?? BigInt(0)) + qtyDesimal(asString(row.qty_diterima)),
    );
  }

  const itemRows = (items ?? []) as unknown as Row[];
  return ok(
    terbuka.map((po) => ({
      header: po,
      items: itemRows
        .filter((item) => asString(item.po_id) === po.dokumenId)
        .map((item) => {
          const sisa = qtyDesimal(asString(item.qty)) -
            (sudah.get(asString(item.id)) ?? BigInt(0));
          return {
            poItemId: asString(item.id),
            produkId: asString(item.produk_id),
            qtyPo: asString(item.qty),
            sisa: sisa > BigInt(0) ? formatQtyDesimal(sisa) : "0",
          };
        })
        .filter((item) => item.sisa !== "0"),
    })),
  );
}

export async function listExceptionPengadaan(
  client: SupabaseClient,
  options: { status?: string } = {},
): Promise<Result<ExceptionPengadaanView[]>> {
  let query = client
    .from("pengadaan_exception")
    .select(
      "id,tipe,po_id,po_item_id,qty_po::text,qty_diterima::text,selisih::text,alasan,status,created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (options.status) query = query.eq("status", options.status);

  const { data, error } = await query;
  if (error) return fail(error.message);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  try {
    const poDocs = await ambilDokumen(
      client,
      rows.map((row) => asString(row.po_id)),
    );
    const itemIds = rows
      .map((row) => row.po_item_id)
      .filter((value): value is string => typeof value === "string");
    const { data: poItems, error: poItemError } = itemIds.length
      ? await client.from("po_item").select("id,produk_id").in("id", itemIds)
      : { data: [], error: null };
    if (poItemError) return fail(poItemError.message);
    const produkByItem = new Map(
      ((poItems ?? []) as unknown as Row[]).map((item) => [
        asString(item.id),
        asString(item.produk_id),
      ]),
    );

    return ok(
      rows.map((row) => {
        const doc = poDocs.get(asString(row.po_id));
        return {
          id: asString(row.id),
          tipe: asString(row.tipe),
          poId: asString(row.po_id),
          poNomor: doc ? asString(doc.nomor) : null,
          produkId:
            row.po_item_id === null
              ? null
              : (produkByItem.get(asString(row.po_item_id)) ?? null),
          qtyPo: asString(row.qty_po),
          qtyDiterima: asString(row.qty_diterima),
          selisih: asString(row.selisih),
          alasan: row.alasan === null ? null : asString(row.alasan),
          status: asString(row.status),
          createdAt: asString(row.created_at),
        };
      }),
    );
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal membaca exception.");
  }
}

function mapPenerimaan(
  row: Row,
  dokumen: Row,
  poDoc: Row | null,
  gudangNama: string,
): PenerimaanView {
  return {
    dokumenId: asString(row.dokumen_id),
    nomor: asString(dokumen.nomor),
    status: asString(dokumen.status) as PenerimaanView["status"],
    versi: asNumber(dokumen.versi),
    jenis: asString(row.jenis) as PenerimaanView["jenis"],
    tanggal: asString(row.tanggal),
    poId: asString(row.po_id),
    poNomor: poDoc ? asString(poDoc.nomor) : null,
    gudangId: asString(row.gudang_id),
    gudangNama,
    createdAt: asString(dokumen.created_at),
  };
}

async function ambilGudangNama(
  client: SupabaseClient,
  ids: string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await client
    .from("gudang")
    .select("id,nama")
    .in("id", [...new Set(ids)]);
  if (error) throw new Error(error.message);
  return new Map(
    ((data ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.nama),
    ]),
  );
}

/** Receipt lines with the PO price, product type, and remaining failed qty. */
export async function getPenerimaanQc(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<PenerimaanQcView | null>> {
  const detail = await getPenerimaan(client, dokumenId);
  if (!detail.ok) return detail;
  if (!detail.data) return ok(null);

  const itemRows = detail.data.items;
  if (itemRows.length === 0) {
    return ok({ header: detail.data.header, items: [], riwayat: detail.data.riwayat });
  }

  const poItemIds = itemRows.map((item) => item.poItemId);
  const { data: poItems, error: poError } = await client
    .from("po_item")
    .select("id,produk_id,harga_satuan::text")
    .in("id", poItemIds);
  if (poError) return fail(poError.message);

  const poItemById = new Map(
    ((poItems ?? []) as unknown as Row[]).map((row) => [asString(row.id), row]),
  );

  const produkIds = [
    ...new Set(
      ((poItems ?? []) as unknown as Row[]).map((row) => asString(row.produk_id)),
    ),
  ];
  const { data: produk, error: produkError } = await client
    .from("produk")
    .select("id,tipe")
    .in("id", produkIds);
  if (produkError) return fail(produkError.message);
  const tipeById = new Map(
    ((produk ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.tipe),
    ]),
  );

  const { data: returItems, error: returError } = await client
    .from("retur_pemasok_item")
    .select("penerimaan_item_id,qty::text,retur_id")
    .in("penerimaan_item_id", itemRows.map((item) => item.id));
  if (returError) return fail(returError.message);

  const returRows = (returItems ?? []) as unknown as Row[];
  const returDocs = await ambilDokumen(
    client,
    [...new Set(returRows.map((row) => asString(row.retur_id)))],
  );

  const { data: lokasi, error: lokasiError } = await client
    .from("penerimaan_item")
    .select("id,lokasi_pemisahan")
    .in("id", itemRows.map((item) => item.id));
  if (lokasiError) return fail(lokasiError.message);
  const lokasiById = new Map(
    ((lokasi ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      row.lokasi_pemisahan === null ? null : asString(row.lokasi_pemisahan),
    ]),
  );
  const sudahRetur = new Map<string, number>();
  for (const row of returRows) {
    const doc = returDocs.get(asString(row.retur_id));
    const status = doc ? asString(doc.status) : "";
    if (status !== "DIAJUKAN" && status !== "DISETUJUI") continue;
    const key = asString(row.penerimaan_item_id);
    sudahRetur.set(key, (sudahRetur.get(key) ?? 0) + asNumber(row.qty));
  }

  return ok({
    header: detail.data.header,
    riwayat: detail.data.riwayat,
    items: itemRows.map((item) => {
      const poItem = poItemById.get(item.poItemId);
      const produkId = poItem ? asString(poItem.produk_id) : item.produkId;
      const qtyDiterima = asNumber(item.qtyDiterima);
      const qtyLulus = item.qtyLulus === null ? null : asNumber(item.qtyLulus);
      const gagal = qtyLulus === null ? 0 : qtyDiterima - qtyLulus;
      const tersedia = Math.max(0, gagal - (sudahRetur.get(item.id) ?? 0));
      return {
        id: item.id,
        produkId,
        produkTipe: tipeById.get(produkId) ?? "bahan",
        qtyDiterima: item.qtyDiterima,
        qtyLulus: item.qtyLulus,
        hargaPo: poItem ? asString(poItem.harga_satuan) : "0",
        lokasiPemisahan: lokasiById.get(item.id) ?? null,
        qtyGagalTersedia: tersedia.toString(),
      };
    }),
  });
}

export async function listReturPemasok(
  client: SupabaseClient,
): Promise<Result<ReturPemasokView[]>> {
  const { data, error } = await client
    .from("retur_pemasok")
    .select("dokumen_id,penerimaan_id,pemasok_id,alasan")
    .order("created_at", { ascending: false });
  if (error) return fail(error.message);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  const docs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.dokumen_id)),
  );
  const penerimaanDocs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.penerimaan_id)),
  );
  const pemasok = await ambilPemasokNama(
    client,
    rows.map((row) => asString(row.pemasok_id)),
  );

  return ok(
    rows
      .map((row) => {
        const doc = docs.get(asString(row.dokumen_id));
        if (!doc) return null;
        const penerimaan = penerimaanDocs.get(asString(row.penerimaan_id));
        return {
          dokumenId: asString(row.dokumen_id),
          nomor: asString(doc.nomor),
          status: asString(doc.status) as ReturPemasokView["status"],
          versi: asNumber(doc.versi),
          penerimaanId: asString(row.penerimaan_id),
          penerimaanNomor: penerimaan ? asString(penerimaan.nomor) : null,
          pemasokNama: pemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
          alasan: row.alasan === null ? null : asString(row.alasan),
          createdAt: asString(doc.created_at),
        };
      })
      .filter((view): view is ReturPemasokView => view !== null),
  );
}

export async function getReturPemasok(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<ReturPemasokDetail | null>> {
  const daftar = await listReturPemasok(client);
  if (!daftar.ok) return daftar;
  const header = daftar.data.find((row) => row.dokumenId === dokumenId);
  if (!header) return ok(null);

  const { data: items, error } = await client
    .from("retur_pemasok_item")
    .select("id,penerimaan_item_id,qty::text,urutan")
    .eq("retur_id", dokumenId)
    .order("urutan", { ascending: true });
  if (error) return fail(error.message);

  const itemRows = (items ?? []) as unknown as Row[];
  const penerimaanItemIds = itemRows.map((row) => asString(row.penerimaan_item_id));
  const { data: terimaItems, error: terimaError } = penerimaanItemIds.length
    ? await client
        .from("penerimaan_item")
        .select("id,po_item_id")
        .in("id", penerimaanItemIds)
    : { data: [], error: null };
  if (terimaError) return fail(terimaError.message);

  const poItemByTerima = new Map(
    ((terimaItems ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.po_item_id),
    ]),
  );
  const poItemIds = [...new Set([...poItemByTerima.values()])];
  const { data: poItems, error: poError } = poItemIds.length
    ? await client.from("po_item").select("id,produk_id").in("id", poItemIds)
    : { data: [], error: null };
  if (poError) return fail(poError.message);
  const produkByPoItem = new Map(
    ((poItems ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      asString(row.produk_id),
    ]),
  );

  const riwayat = await listRiwayatStatus(client, dokumenId);
  if (!riwayat.ok) return riwayat;

  return ok({
    header,
    items: itemRows.map((row) => {
      const terimaId = asString(row.penerimaan_item_id);
      const poItemId = poItemByTerima.get(terimaId);
      return {
        id: asString(row.id),
        penerimaanItemId: terimaId,
        produkId: poItemId ? (produkByPoItem.get(poItemId) ?? "") : "",
        qty: asString(row.qty),
      };
    }),
    riwayat: riwayat.data,
  });
}

export async function listInvoicePemasok(
  client: SupabaseClient,
): Promise<Result<InvoicePemasokView[]>> {
  const { data, error } = await readAllPages((from, to) =>
    client
      .from("invoice_pemasok")
      .select(
        "dokumen_id,penerimaan_id,pemasok_id,nomor_invoice,tanggal,termin_hari,jatuh_tempo," +
          "nomor_faktur_pajak,dpp_total::text,ppn_nilai::text,total::text,catatan",
      )
      .order("tanggal", { ascending: false })
      .range(from, to),
  );
  if (error) return fail(error);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  const docs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.dokumen_id)),
  );
  const penerimaanDocs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.penerimaan_id)),
  );
  const pemasok = await ambilPemasokNama(
    client,
    rows.map((row) => asString(row.pemasok_id)),
  );

  return ok(
    rows
      .map((row) => {
        const doc = docs.get(asString(row.dokumen_id));
        if (!doc) return null;
        const penerimaan = penerimaanDocs.get(asString(row.penerimaan_id));
        return {
          dokumenId: asString(row.dokumen_id),
          nomor: asString(doc.nomor),
          status: asString(doc.status) as InvoicePemasokView["status"],
          versi: asNumber(doc.versi),
          nomorInvoice: asString(row.nomor_invoice),
          tanggal: asString(row.tanggal),
          terminHari: asNumber(row.termin_hari),
          jatuhTempo: asString(row.jatuh_tempo),
          nomorFakturPajak:
            row.nomor_faktur_pajak === null ? null : asString(row.nomor_faktur_pajak),
          dppTotal: asString(row.dpp_total),
          ppnNilai: asString(row.ppn_nilai),
          total: asString(row.total),
          catatan: row.catatan === null ? null : asString(row.catatan),
          penerimaanId: asString(row.penerimaan_id),
          penerimaanNomor: penerimaan ? asString(penerimaan.nomor) : null,
          pemasokId: asString(row.pemasok_id),
          pemasokNama: pemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
          createdAt: asString(doc.created_at),
        };
      })
      .filter((view): view is InvoicePemasokView => view !== null),
  );
}

export async function getInvoicePemasok(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<InvoicePemasokDetail | null>> {
  const daftar = await listInvoicePemasok(client);
  if (!daftar.ok) return daftar;
  const header = daftar.data.find((row) => row.dokumenId === dokumenId);
  if (!header) return ok(null);

  const { data: items, error } = await client
    .from("invoice_pemasok_item")
    .select("id,penerimaan_item_id,qty::text,harga_satuan_dpp::text,urutan")
    .eq("invoice_id", dokumenId)
    .order("urutan", { ascending: true });
  if (error) return fail(error.message);

  const itemRows = (items ?? []) as unknown as Row[];
  const terimaIds = itemRows.map((row) => asString(row.penerimaan_item_id));
  const { data: terimaItems, error: terimaError } = terimaIds.length
    ? await client
        .from("penerimaan_item")
        .select("id,po_item_id,qty_lulus::text")
        .in("id", terimaIds)
    : { data: [], error: null };
  if (terimaError) return fail(terimaError.message);

  const terimaById = new Map(
    ((terimaItems ?? []) as unknown as Row[]).map((row) => [asString(row.id), row]),
  );
  const poItemIds = [
    ...new Set(
      ((terimaItems ?? []) as unknown as Row[]).map((row) => asString(row.po_item_id)),
    ),
  ];
  const { data: poItems, error: poError } = poItemIds.length
    ? await client
        .from("po_item")
        .select("id,produk_id,harga_satuan::text")
        .in("id", poItemIds)
    : { data: [], error: null };
  if (poError) return fail(poError.message);
  const poById = new Map(
    ((poItems ?? []) as unknown as Row[]).map((row) => [asString(row.id), row]),
  );

  const riwayat = await listRiwayatStatus(client, dokumenId);
  if (!riwayat.ok) return riwayat;

  return ok({
    header,
    items: itemRows.map((row) => {
      const terima = terimaById.get(asString(row.penerimaan_item_id));
      const poItem = terima ? poById.get(asString(terima.po_item_id)) : undefined;
      return {
        id: asString(row.id),
        penerimaanItemId: asString(row.penerimaan_item_id),
        produkId: poItem ? asString(poItem.produk_id) : "",
        qty: asString(row.qty),
        hargaSatuanDpp: asString(row.harga_satuan_dpp),
        qtyLulus: terima ? asString(terima.qty_lulus) : "0",
        hargaPo: poItem ? asString(poItem.harga_satuan) : "0",
      };
    }),
    riwayat: riwayat.data,
  });
}

/** Receipts that are fully QC'd and not yet invoiced. */
export async function listPenerimaanSiapInvoice(
  client: SupabaseClient,
): Promise<Result<PenerimaanSiapInvoice[]>> {
  const { data, error } = await client
    .from("penerimaan")
    .select("dokumen_id,po_id,gudang_id,jenis,tanggal");
  if (error) return fail(error.message);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  const docs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.dokumen_id)),
  );
  const invoice = await client
    .from("invoice_pemasok")
    .select("penerimaan_id,dokumen_id");
  if (invoice.error) return fail(invoice.error.message);
  const invoiceDocs = await ambilDokumen(
    client,
    ((invoice.data ?? []) as unknown as Row[]).map((row) => asString(row.dokumen_id)),
  );
  const sudahAda = new Set(
    ((invoice.data ?? []) as unknown as Row[])
      .filter((row) => {
        const doc = invoiceDocs.get(asString(row.dokumen_id));
        return doc !== undefined && asString(doc.status) !== "DIBATALKAN";
      })
      .map((row) => asString(row.penerimaan_id)),
  );

  const kandidat = rows
    .map((row) => {
      const doc = docs.get(asString(row.dokumen_id));
      if (!doc) return null;
      const status = asString(doc.status);
      if (status !== "QC_LULUS" && status !== "QC_GAGAL") return null;
      if (sudahAda.has(asString(row.dokumen_id))) return null;
      return {
        row,
        doc,
      };
    })
    .filter((item): item is { row: Row; doc: Row } => item !== null);

  if (kandidat.length === 0) return ok([]);

  const ids = kandidat.map((item) => asString(item.row.dokumen_id));
  const { data: items, error: itemError } = await client
    .from("penerimaan_item")
    .select("id,penerimaan_id,po_item_id,qty_lulus::text")
    .in("penerimaan_id", ids);
  if (itemError) return fail(itemError.message);

  const itemRows = (items ?? []) as unknown as Row[];
  const poItemIds = [...new Set(itemRows.map((row) => asString(row.po_item_id)))];
  const { data: poItems, error: poError } = poItemIds.length
    ? await client
        .from("po_item")
        .select("id,produk_id,harga_satuan::text")
        .in("id", poItemIds)
    : { data: [], error: null };
  if (poError) return fail(poError.message);
  const poById = new Map(
    ((poItems ?? []) as unknown as Row[]).map((row) => [asString(row.id), row]),
  );

  const gudang = await ambilGudangNama(
    client,
    kandidat.map((item) => asString(item.row.gudang_id)),
  );

  return ok(
    kandidat.map((item) => ({
      header: {
        dokumenId: asString(item.row.dokumen_id),
        nomor: asString(item.doc.nomor),
        status: asString(item.doc.status) as PenerimaanView["status"],
        versi: asNumber(item.doc.versi),
        jenis: asString(item.row.jenis) as PenerimaanView["jenis"],
        tanggal: asString(item.row.tanggal),
        poId: asString(item.row.po_id),
        poNomor: null,
        gudangId: asString(item.row.gudang_id),
        gudangNama: gudang.get(asString(item.row.gudang_id)) ?? "Gudang",
        createdAt: asString(item.doc.created_at),
      },
      items: itemRows
        .filter((row) => asString(row.penerimaan_id) === asString(item.row.dokumen_id))
        .map((row) => {
          const poItem = poById.get(asString(row.po_item_id));
          return {
            penerimaanItemId: asString(row.id),
            produkId: poItem ? asString(poItem.produk_id) : "",
            qtyLulus: asString(row.qty_lulus),
            hargaPo: poItem ? asString(poItem.harga_satuan) : "0",
          };
        }),
    })),
  );
}

export async function listRekeningBank(
  client: SupabaseClient,
): Promise<Result<RekeningBank[]>> {
  const { data, error } = await client
    .from("rekening_bank")
    .select("id,nama_bank,nomor,nama_pemilik,aktif")
    .order("nama_bank", { ascending: true });
  if (error) return fail(error.message);

  return ok(
    ((data ?? []) as unknown as Row[]).map((row) => ({
      id: asString(row.id),
      namaBank: asString(row.nama_bank),
      nomor: asString(row.nomor),
      namaPemilik: asString(row.nama_pemilik),
      aktif: row.aktif === true,
    })),
  );
}

export async function listUtangPemasok(
  client: SupabaseClient,
): Promise<Result<UtangInvoiceView[]>> {
  const { data: invoices, error } = await client
    .from("invoice_pemasok")
    .select("dokumen_id,pemasok_id,nomor_invoice,tanggal,jatuh_tempo,total::text")
    .order("tanggal", { ascending: true });
  if (error) return fail(error.message);

  const rows = (invoices ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  const docs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.dokumen_id)),
  );
  const pemasok = await ambilPemasokNama(
    client,
    rows.map((row) => asString(row.pemasok_id)),
  );

  const { data: alokasi, error: alokasiError } = await client
    .from("pembayaran_pemasok_alokasi")
    .select("invoice_id,nominal::text,pembayaran_id");
  if (alokasiError) return fail(alokasiError.message);

  const alokasiRows = (alokasi ?? []) as unknown as Row[];
  const bayarDocs = await ambilDokumen(
    client,
    [...new Set(alokasiRows.map((row) => asString(row.pembayaran_id)))],
  );
  const terpakai = new Map<string, number>();
  for (const row of alokasiRows) {
    const doc = bayarDocs.get(asString(row.pembayaran_id));
    const status = doc ? asString(doc.status) : "";
    if (status !== "DIAJUKAN" && status !== "DIPOSTING") continue;
    const key = asString(row.invoice_id);
    terpakai.set(key, (terpakai.get(key) ?? 0) + asNumber(row.nominal));
  }

  const hasil: UtangInvoiceView[] = [];
  for (const row of rows) {
    const doc = docs.get(asString(row.dokumen_id));
    if (!doc) continue;
    const status = asString(doc.status);
    if (status !== "TERCATAT" && status !== "DIBAYAR_SEBAGIAN") continue;

    const total = asNumber(row.total);
    const sisa = Math.max(0, total - (terpakai.get(asString(row.dokumen_id)) ?? 0));
    if (sisa <= 0) continue;

    hasil.push({
      invoiceId: asString(row.dokumen_id),
      nomor: asString(doc.nomor),
      nomorInvoice: asString(row.nomor_invoice),
      pemasokId: asString(row.pemasok_id),
      pemasokNama: pemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
      tanggal: asString(row.tanggal),
      jatuhTempo: asString(row.jatuh_tempo),
      total: asString(row.total),
      sisa: sisa.toString(),
      status: status as UtangInvoiceView["status"],
    });
  }

  return ok(hasil);
}

/**
 * Read-only source for PG-011's `Terbayar`/`Sisa`: the SQL helper counts
 * allocations from DIAJUKAN/DIPOSTING payments (D-Q-04), not a new formula.
 */
export async function getSisaInvoicePemasok(
  client: SupabaseClient,
  invoiceId: string,
): Promise<Result<string>> {
  const { data, error } = await client.rpc("invoice_pemasok_sisa", {
    p_invoice_id: invoiceId,
  });
  if (error) return fail(error.message);
  if (typeof data === "number" && Number.isFinite(data)) return ok(data.toString());
  if (typeof data === "string" && /^\d+(\.\d+)?$/.test(data)) return ok(data);
  return fail("Respons sisa invoice tidak valid.");
}

export async function listPembayaranPemasok(
  client: SupabaseClient,
): Promise<Result<PembayaranPemasokView[]>> {
  const { data, error } = await readAllPages((from, to) =>
    client
      .from("pembayaran_pemasok")
      .select(
        "dokumen_id,pemasok_id,rekening_bank_id,nominal::text,tanggal,alasan_gagal," +
          "bukti_transfer_path,diverifikasi_oleh",
      )
      .order("tanggal", { ascending: false })
      .range(from, to),
  );
  if (error) return fail(error);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return ok([]);

  const docs = await ambilDokumen(
    client,
    rows.map((row) => asString(row.dokumen_id)),
  );
  const pemasok = await ambilPemasokNama(
    client,
    rows.map((row) => asString(row.pemasok_id)),
  );
  const rekening = await ambilRekening(
    client,
    rows.map((row) => asString(row.rekening_bank_id)),
  );

  return ok(
    rows
      .map((row) => {
        const doc = docs.get(asString(row.dokumen_id));
        if (!doc) return null;
        const bank = rekening.get(asString(row.rekening_bank_id));
        return {
          dokumenId: asString(row.dokumen_id),
          nomor: asString(doc.nomor),
          status: asString(doc.status) as PembayaranPemasokView["status"],
          versi: asNumber(doc.versi),
          pemasokId: asString(row.pemasok_id),
          pemasokNama: pemasok.get(asString(row.pemasok_id)) ?? "Pemasok",
          rekeningBankId: asString(row.rekening_bank_id),
          rekeningLabel: bank ? `${bank.namaBank} · ${bank.nomor}` : "Rekening",
          nominal: asString(row.nominal),
          tanggal: asString(row.tanggal),
          alasanGagal: row.alasan_gagal === null ? null : asString(row.alasan_gagal),
          buktiTransferPath:
            row.bukti_transfer_path === null ? null : asString(row.bukti_transfer_path),
          diverifikasiOleh:
            row.diverifikasi_oleh === null ? null : asString(row.diverifikasi_oleh),
          createdBy: doc.pembuat_id === null ? null : asString(doc.pembuat_id),
          createdAt: asString(doc.created_at),
        };
      })
      .filter((view): view is PembayaranPemasokView => view !== null),
  );
}

export async function getPembayaranPemasok(
  client: SupabaseClient,
  dokumenId: string,
): Promise<Result<PembayaranPemasokDetail | null>> {
  const daftar = await listPembayaranPemasok(client);
  if (!daftar.ok) return daftar;
  const header = daftar.data.find((row) => row.dokumenId === dokumenId);
  if (!header) return ok(null);

  const { data: alokasi, error } = await client
    .from("pembayaran_pemasok_alokasi")
    .select("id,invoice_id,nominal::text,urutan")
    .eq("pembayaran_id", dokumenId)
    .order("urutan", { ascending: true });
  if (error) return fail(error.message);

  const alokasiRows = (alokasi ?? []) as unknown as Row[];
  const invoiceDocs = await ambilDokumen(
    client,
    alokasiRows.map((row) => asString(row.invoice_id)),
  );

  const riwayat = await listRiwayatStatus(client, dokumenId);
  if (!riwayat.ok) return riwayat;

  return ok({
    header,
    alokasi: alokasiRows.map((row) => {
      const doc = invoiceDocs.get(asString(row.invoice_id));
      return {
        id: asString(row.id),
        invoiceId: asString(row.invoice_id),
        invoiceNomor: doc ? asString(doc.nomor) : null,
        nominal: asString(row.nominal),
        urutan: asNumber(row.urutan),
      };
    }),
    riwayat: riwayat.data,
  });
}

export async function getBuktiTransferUrl(
  client: SupabaseClient,
  path: string,
): Promise<Result<string | null>> {
  const { data, error } = await client.storage
    .from("bukti-transfer")
    .createSignedUrl(path, 300);
  if (error) return fail(error.message);
  return ok(data?.signedUrl ?? null);
}

async function ambilRekening(
  client: SupabaseClient,
  ids: string[],
): Promise<Map<string, { namaBank: string; nomor: string }>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await client
    .from("rekening_bank")
    .select("id,nama_bank,nomor")
    .in("id", [...new Set(ids)]);
  if (error) throw new Error(error.message);
  return new Map(
    ((data ?? []) as unknown as Row[]).map((row) => [
      asString(row.id),
      { namaBank: asString(row.nama_bank), nomor: asString(row.nomor) },
    ]),
  );
}

export async function listMutasiBank(
  client: SupabaseClient,
  options: { periode?: string; rekeningBankId?: string } = {},
): Promise<Result<MutasiBankView[]>> {
  let query = client
    .from("mutasi_bank")
    .select(
      "id,impor_id,rekening_bank_id,tanggal,arah,nominal::text,referensi,status," +
        "alasan_selisih,jurnal_detail_id,created_at",
    )
    .order("tanggal", { ascending: true });

  if (options.rekeningBankId) {
    query = query.eq("rekening_bank_id", options.rekeningBankId);
  }
  if (options.periode) {
    const mulai = `${options.periode}-01`;
    const akhir = new Date(`${mulai}T00:00:00Z`);
    akhir.setUTCMonth(akhir.getUTCMonth() + 1);
    query = query.gte("tanggal", mulai).lt("tanggal", akhir.toISOString().slice(0, 10));
  }

  const { data, error } = await query;
  if (error) return fail(error.message);

  return ok(
    ((data ?? []) as unknown as Row[]).map((row) => ({
      id: asString(row.id),
      imporId: asString(row.impor_id),
      rekeningBankId: asString(row.rekening_bank_id),
      tanggal: asString(row.tanggal),
      arah: asString(row.arah) as MutasiBankView["arah"],
      nominal: asString(row.nominal),
      referensi: row.referensi === null ? null : asString(row.referensi),
      status: asString(row.status) as MutasiBankView["status"],
      alasanSelisih:
        row.alasan_selisih === null ? null : asString(row.alasan_selisih),
      jurnalDetailId:
        row.jurnal_detail_id === null ? null : asString(row.jurnal_detail_id),
      createdAt: asString(row.created_at),
    })),
  );
}

export async function listImporMutasiBank(
  client: SupabaseClient,
): Promise<Result<ImporMutasiView[]>> {
  const { data, error } = await client
    .from("impor_mutasi_bank")
    .select("id,periode,nama_berkas,jumlah_baris,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return fail(error.message);

  return ok(
    ((data ?? []) as unknown as Row[]).map((row) => ({
      id: asString(row.id),
      periode: asString(row.periode),
      namaBerkas: asString(row.nama_berkas),
      jumlahBaris: asNumber(row.jumlah_baris),
      createdAt: asString(row.created_at),
    })),
  );
}

export async function listProfilPemetaanBank(
  client: SupabaseClient,
): Promise<Result<ProfilPemetaanBankView[]>> {
  const { data, error } = await client
    .from("profil_pemetaan_bank")
    .select("id,nama,rekening_bank_id,pemetaan")
    .eq("aktif", true)
    .order("nama", { ascending: true });
  if (error) return fail(error.message);

  return ok(
    ((data ?? []) as unknown as Row[]).map((row) => {
      const pemetaan = (row.pemetaan ?? {}) as Record<string, unknown>;
      return {
        id: asString(row.id),
        nama: asString(row.nama),
        rekeningBankId:
          row.rekening_bank_id === null ? null : asString(row.rekening_bank_id),
        pemetaan: {
          tanggal: asNumber(pemetaan.tanggal),
          nominal: asNumber(pemetaan.nominal),
          referensi:
            pemetaan.referensi === null || pemetaan.referensi === undefined
              ? null
              : asNumber(pemetaan.referensi),
          arah:
            pemetaan.arah === null || pemetaan.arah === undefined
              ? null
              : asNumber(pemetaan.arah),
        },
      };
    }),
  );
}
