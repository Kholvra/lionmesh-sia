import { insertRows, uuid } from "./lib.mjs";

export function makeContext(client, master) {
  return {
    client,
    master,
    accounts: master.accounts,
    stock: new Map(),
    counters: new Map(),
    productByCode: master.productByCode,
    products: master.products,
    customers: master.customers,
    suppliers: master.suppliers,
    employees: master.employees,
    boms: master.boms,
  };
}

export async function loadStock(ctx) {
  const rows = await ctx.client.query("select produk_id, gudang_id, qty, nilai from public.saldo_stok");
  for (const row of rows.rows) {
    ctx.stock.set(`${row.produk_id}|${row.gudang_id}`, {
      qty: Number(row.qty),
      nilai: Number(row.nilai),
    });
  }
}

export async function flushStock(ctx) {
  const rows = [...ctx.stock.entries()]
    .filter(([, value]) => value.qty > 0.00005)
    .map(([key, value]) => {
      const [produkId, gudangId] = key.split("|");
      return {
        produk_id: produkId,
        gudang_id: gudangId,
        qty: Math.round(value.qty * 10000) / 10000,
        nilai: Math.round(value.nilai),
        harga_rata: Math.round((value.nilai / value.qty) * 10000) / 10000,
        created_by: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      };
    });
  if (!rows.length) return;
  const values = [];
  const tuples = rows.map((row) => {
    const marks = ["produk_id", "gudang_id", "qty", "nilai", "harga_rata", "created_at", "updated_at"]
      .map((column) => {
        values.push(row[column]);
        return `$${values.length}`;
      });
    return `(${marks.join(",")})`;
  });
  await ctx.client.query(
    `insert into public.saldo_stok (produk_id, gudang_id, qty, nilai, harga_rata, created_at, updated_at)
     values ${tuples.join(",")}
     on conflict (produk_id, gudang_id) do update set
       qty = excluded.qty, nilai = excluded.nilai, harga_rata = excluded.harga_rata, updated_at = excluded.updated_at`,
    values,
  );
}

function nextSeq(ctx, tipe, month) {
  const key = `${tipe}|${month}`;
  const current = (ctx.counters.get(key) ?? 0) + 1;
  ctx.counters.set(key, current);
  return current;
}

/**
 * Seeded documents must carry the same approval snapshot that `buat_dokumen`
 * writes at creation. Without it `setujui_dokumen` / `tolak_dokumen` reject any
 * seeded document with "tidak memerlukan persetujuan berjenjang", even though
 * its status says it is waiting for approval.
 */
let approvalRules = null;

async function approvalSnapshot(ctx, tipe, nominal) {
  if (approvalRules === null) {
    const rows = await ctx.client.query(
      "select tipe, level, peran, batas_bawah::text as batas_bawah, " +
        "batas_atas::text as batas_atas, aktif from public.aturan_approval order by tipe, level",
    );
    approvalRules = new Map();
    for (const row of rows.rows) {
      const levels = approvalRules.get(row.tipe) ?? [];
      levels.push(row);
      approvalRules.set(row.tipe, levels);
    }
  }
  const nilai = Number(nominal ?? 0);
  return (approvalRules.get(tipe) ?? [])
    .filter(
      (rule) =>
        rule.aktif &&
        nilai >= Number(rule.batas_bawah) &&
        (rule.batas_atas === null || nilai < Number(rule.batas_atas)),
    )
    .map((rule) => ({
      level: rule.level,
      peran: rule.peran,
      batas_bawah: rule.batas_bawah,
      batas_atas: rule.batas_atas,
    }));
}

export async function createDoc(ctx, { tipe, month, tanggal, status, actor, nominal = null, posted = false }) {
  const seq = nextSeq(ctx, tipe, month);
  const [year, mon] = month.split("-");
  const nomor = `${tipe}/${year}/${mon}/${String(seq).padStart(4, "0")}`;
  const id = uuid(`dokumen:${tipe}:${month}:${seq}`);
  const snapshot = await approvalSnapshot(ctx, tipe, nominal);
  await insertRows(ctx.client, "dokumen", [{
    id,
    tipe,
    nomor,
    periode: `${month}-01`,
    status,
    pembuat_id: actor,
    nominal,
    approval_snapshot: JSON.stringify(snapshot),
    siklus_approval: 0,
    diposting: posted,
    diposting_at: posted ? tanggal : null,
    versi: 0,
    created_by: actor,
    created_at: tanggal,
    updated_by: actor,
    updated_at: tanggal,
  }]);
  await insertRows(ctx.client, "riwayat_status", [{
    id: uuid(`riwayat:${tipe}:${month}:${seq}`),
    dokumen_id: id,
    tipe_dokumen: tipe,
    aksi: "BUAT",
    status_asal: null,
    status_tujuan: status,
    level: null,
    alasan: null,
    siklus_approval: 0,
    actor_id: actor,
    created_by: actor,
    created_at: tanggal,
    updated_by: actor,
    updated_at: tanggal,
  }]);
  return { id, nomor, seq };
}

export async function createJournal(ctx, { tanggal, tipe, sumberId, sumberNomor, pemicu, lines, actor }) {
  const id = uuid(`jurnal:${tipe}:${sumberId}:${pemicu}`);
  const totalDebit = lines.reduce((sum, line) => sum + Number(line[1]), 0);
  const totalKredit = lines.reduce((sum, line) => sum + Number(line[2]), 0);
  if (totalDebit !== totalKredit) {
    throw new Error(`jurnal ${tipe}/${pemicu} tidak balance: ${totalDebit} vs ${totalKredit}`);
  }
  await insertRows(ctx.client, "jurnal", [{
    id,
    tanggal,
    sumber_tipe: tipe,
    sumber_id: sumberId,
    sumber_nomor: sumberNomor,
    sumber_pemicu: pemicu,
    mata_uang: "IDR",
    jurnal_asal_id: null,
    created_by: actor,
    created_at: tanggal,
    updated_at: tanggal,
  }]);
  await insertRows(ctx.client, "detail_jurnal", lines.map(([peran, debit, kredit], index) => ({
    id: uuid(`detail:${id}:${index}`),
    jurnal_id: id,
    akun_id: ctx.accounts.get(peran),
    debit,
    kredit,
    created_by: actor,
    created_at: tanggal,
    updated_at: tanggal,
  })));
  return id;
}

export async function stockIn(ctx, { produk, gudangId, tanggal, qty, harga, nilai: explicitNilai, sumberTipe, sumberId, actor }) {
  const key = `${produk.id}|${gudangId}`;
  const state = ctx.stock.get(key) ?? { qty: 0, nilai: 0 };
  const nilai = explicitNilai !== undefined ? Math.round(explicitNilai) : Math.round(qty * harga);
  state.qty += qty;
  state.nilai += nilai;
  ctx.stock.set(key, state);
  const mutasiId = uuid(`mutasi:${sumberTipe}:${sumberId}:${produk.kode}:masuk`);
  await insertRows(ctx.client, "mutasi_stok", [{
    id: mutasiId,
    produk_id: produk.id,
    gudang_id: gudangId,
    tanggal,
    tipe: "MASUK",
    qty,
    harga_satuan: harga,
    nilai,
    sumber_tipe: sumberTipe,
    sumber_id: sumberId,
    alasan: null,
    created_by: actor,
    created_at: tanggal,
    updated_at: tanggal,
  }]);
  return { harga, nilai, mutasiId };
}

export async function stockOut(ctx, { produk, gudangId, tanggal, qty, sumberTipe, sumberId, actor }) {
  const key = `${produk.id}|${gudangId}`;
  const state = ctx.stock.get(key);
  if (!state || state.qty + 0.00005 < qty) {
    throw new Error(`stok ${produk.kode} kurang: butuh ${qty}, ada ${state?.qty ?? 0}`);
  }
  const harga = state.nilai / state.qty;
  const remainingQty = state.qty - qty;
  const nilai = remainingQty < 0.00005
    ? Math.round(state.nilai)
    : Math.min(Math.round(state.nilai), Math.round(qty * harga));
  state.qty = remainingQty;
  state.nilai -= nilai;
  if (state.qty < 0.00005) {
    state.qty = 0;
    state.nilai = 0;
  }
  ctx.stock.set(key, state);
  const mutasiId = uuid(`mutasi:${sumberTipe}:${sumberId}:${produk.kode}:keluar`);
  await insertRows(ctx.client, "mutasi_stok", [{
    id: mutasiId,
    produk_id: produk.id,
    gudang_id: gudangId,
    tanggal,
    tipe: "KELUAR",
    qty: -qty,
    harga_satuan: Math.round(harga * 10000) / 10000,
    nilai,
    sumber_tipe: sumberTipe,
    sumber_id: sumberId,
    alasan: null,
    created_by: actor,
    created_at: tanggal,
    updated_at: tanggal,
  }]);
  return { harga, nilai, mutasiId };
}
