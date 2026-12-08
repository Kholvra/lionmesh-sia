import { createHash } from "node:crypto";
import { ACTOR, ID } from "./config.mjs";
import { addDays, insertRows, uuid } from "./lib.mjs";
import { createDoc, createJournal, stockIn, stockOut } from "./docs.mjs";

const pad = (value) => String(value).padStart(2, "0");
const stamp = (date, hour = 10) => `${date}T${pad(hour)}:00:00+07:00`;
const monthOf = (date) => date.slice(0, 7);

export async function runSalesReturns(ctx) {
  const rows = (await ctx.client.query(`
    select f.id faktur_id, f.nomor faktur_nomor, f.pelanggan_id, f.tanggal_faktur::text tanggal_faktur, f.status faktur_status,
           fi.id item_id, fi.produk_id, fi.qty, fi.harga_satuan, fi.diskon_persen, fi.dpp, fi.ppn, fi.total
    from public.faktur f
    join public.faktur_item fi on fi.faktur_id = f.id
    where f.status <> 'DIBATALKAN'
      and f.tanggal_faktur between '2026-07-01' and '2026-10-31'
    order by f.tanggal_faktur
    limit 2
  `)).rows;

  for (const [index, row] of rows.entries()) {
    const product = ctx.products.find((item) => item.id === row.produk_id);
    const returnDate = addDays(row.tanggal_faktur, 12);
    const qty = Math.max(1, Math.round(Number(row.qty) * 0.2));
    const share = qty / Number(row.qty);
    const dpp = Math.round(Number(row.dpp) * share);
    const ppn = Math.round(Number(row.ppn) * share);
    const total = dpp + ppn;

    const doc = await createDoc(ctx, {
      tipe: "RJ",
      month: monthOf(returnDate),
      tanggal: stamp(returnDate, 9),
      status: "SELESAI",
      actor: ACTOR.penjualan,
      nominal: total,
      posted: true,
    });
    const returId = uuid(`retur-penjualan:${doc.id}`);
    const state = ctx.stock.get(`${product.id}|${ID.gudang.utama}`);
    const hargaMasuk = state && state.qty > 0 ? state.nilai / state.qty : product.hargaPokok;
    const nilaiMasuk = Math.round(qty * hargaMasuk);

    await insertRows(ctx.client, "retur_penjualan", [{
      id: returId,
      dokumen_id: doc.id,
      nomor: doc.nomor,
      faktur_id: row.faktur_id,
      pelanggan_id: row.pelanggan_id,
      tanggal: returnDate,
      alasan: index === 0
        ? "Sebagian lembar mengalami deformasi saat bongkar muat."
        : "Dimensi mesh tidak sesuai spesifikasi pesanan.",
      status: "SELESAI",
      disetujui_oleh: ACTOR.accounting,
      disetujui_at: stamp(returnDate, 14),
      ditolak_oleh: null,
      ditolak_at: null,
      alasan_tolak: null,
      qc_diperiksa_oleh: ACTOR.qc,
      qc_diperiksa_at: stamp(returnDate, 11),
      qc_catatan: "Diperiksa ulang; unit dikembalikan ke gudang barang jadi.",
      total_dpp: dpp,
      total_ppn: ppn,
      total_kredit_memo: total,
      jurnal_kredit_memo_id: null,
      jurnal_hpp_id: null,
      created_by: ACTOR.penjualan,
      created_at: stamp(returnDate, 9),
      updated_by: ACTOR.penjualan,
      updated_at: stamp(returnDate, 14),
    }]);
    await insertRows(ctx.client, "retur_penjualan_item", [{
      id: uuid(`retur-penjualan-item:${doc.id}`),
      retur_id: returId,
      faktur_item_id: row.item_id,
      produk_id: row.produk_id,
      gudang_id: ID.gudang.utama,
      qty_retur: qty,
      qty_lulus: qty,
      harga_satuan: Number(row.harga_satuan),
      diskon_persen: Number(row.diskon_persen),
      dpp,
      ppn,
      total,
      nilai_masuk_stok: nilaiMasuk,
      created_at: stamp(returnDate, 11),
    }]);

    await stockIn(ctx, {
      produk: product,
      gudangId: ID.gudang.utama,
      tanggal: stamp(returnDate, 11),
      qty,
      harga: Math.round(hargaMasuk * 100) / 100,
      nilai: nilaiMasuk,
      sumberTipe: "RETUR",
      sumberId: returId,
      actor: ACTOR.gudang,
    });

    const memoJournal = await createJournal(ctx, {
      tanggal: stamp(returnDate, 14),
      tipe: "RETUR",
      sumberId: returId,
      sumberNomor: doc.nomor,
      pemicu: "KREDIT_MEMO",
      lines: [
        ["penjualan", dpp, 0],
        ["ppn_keluaran", ppn, 0],
        ["piutang_usaha", 0, total],
      ],
      actor: ACTOR.accounting,
    });
    const hppJournal = await createJournal(ctx, {
      tanggal: stamp(returnDate, 14),
      tipe: "RETUR",
      sumberId: returId,
      sumberNomor: doc.nomor,
      pemicu: "HPP",
      lines: [
        ["persediaan_barang_jadi", nilaiMasuk, 0],
        ["hpp", 0, nilaiMasuk],
      ],
      actor: ACTOR.accounting,
    });
    await ctx.client.query(
      "update public.retur_penjualan set jurnal_kredit_memo_id = $1, jurnal_hpp_id = $2 where id = $3",
      [memoJournal, hppJournal, returId],
    );

    const before = (await ctx.client.query("select sisa_piutang from public.faktur where id = $1 for update", [row.faktur_id])).rows[0];
    const sisa = Math.max(0, Number(before.sisa_piutang) - total);
    await ctx.client.query(
      "update public.faktur set sisa_piutang = $1, status = $2 where id = $3",
      [sisa, sisa <= 1 ? "LUNAS" : "SEBAGIAN_LUNAS", row.faktur_id],
    );
  }
}

export async function runSupplierReturns(ctx) {
  const row = (await ctx.client.query(`
    select p.dokumen_id penerimaan_id, p.tanggal::text tanggal, po.pemasok_id,
           pi.id item_id, pi.qty_diterima, pi.qty_lulus, poi.harga_satuan, poi.produk_id
    from public.penerimaan p
    join public.po po on po.dokumen_id = p.po_id
    join public.penerimaan_item pi on pi.penerimaan_id = p.dokumen_id
    join public.po_item poi on poi.id = pi.po_item_id
    where p.tanggal between '2026-08-01' and '2026-09-30'
      and pi.qty_lulus > 100
    order by p.tanggal
    limit 1
  `)).rows[0];
  if (!row) return;

  const product = ctx.products.find((item) => item.id === row.produk_id);
  const returnDate = addDays(row.tanggal, 6);
  const qty = Math.max(1, Math.round(Number(row.qty_lulus) * 0.04));
  const harga = Number(row.harga_satuan);
  const nilai = Math.round(qty * harga);

  const doc = await createDoc(ctx, {
    tipe: "RETUR_PEMASOK",
    month: monthOf(returnDate),
    tanggal: stamp(returnDate, 9),
    status: "DISETUJUI",
    actor: ACTOR.gudang,
    nominal: nilai,
    posted: true,
  });
  await insertRows(ctx.client, "retur_pemasok", [{
    dokumen_id: doc.id,
    penerimaan_id: row.penerimaan_id,
    pemasok_id: row.pemasok_id,
    alasan: "Sebagian bahan tidak memenuhi toleransi diameter.",
    created_by: ACTOR.gudang,
    created_at: stamp(returnDate, 9),
    updated_by: ACTOR.gudang,
    updated_at: stamp(returnDate, 12),
  }]);
  await insertRows(ctx.client, "retur_pemasok_item", [{
    id: uuid(`retur-pemasok-item:${doc.id}`),
    retur_id: doc.id,
    penerimaan_item_id: row.item_id,
    qty,
    urutan: 1,
    created_by: ACTOR.gudang,
    created_at: stamp(returnDate, 9),
    updated_by: ACTOR.gudang,
    updated_at: stamp(returnDate, 9),
  }]);

  await stockOut(ctx, {
    produk: product,
    gudangId: ID.gudang.bahan,
    tanggal: stamp(returnDate, 10),
    qty,
    sumberTipe: "RETUR_PEMASOK",
    sumberId: doc.id,
    actor: ACTOR.gudang,
  });
  await createJournal(ctx, {
    tanggal: stamp(returnDate, 12),
    tipe: "RETUR",
    sumberId: doc.id,
    sumberNomor: doc.nomor,
    pemicu: "RETUR_PEMASOK",
    lines: [["gr_ir", nilai, 0], ["persediaan_bahan", 0, nilai]],
    actor: ACTOR.accounting,
  });
}

export async function runBank(ctx) {
  const banks = [
    { id: ID.rekening.bca, nama: "BCA" },
    { id: ID.rekening.mandiri, nama: "Mandiri" },
  ];
  const months = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];

  for (const month of months) {
    const start = `${month}-01`;
    const end = addDays(`${month}-01`, 32).slice(0, 8) + "01";

    const cashRows = (await ctx.client.query(`
      select dj.id detail_id, j.tanggal::text tanggal, j.sumber_tipe, j.sumber_nomor, dj.debit, dj.kredit
      from public.detail_jurnal dj
      join public.jurnal j on j.id = dj.jurnal_id
      join public.akun a on a.id = dj.akun_id
      where a.peran = 'kas_bank'
        and j.tanggal >= $1 and j.tanggal < $2
      order by j.tanggal
      limit 24
    `, [start, end])).rows;

    for (const [bankIndex, bank] of banks.entries()) {
      const importId = uuid(`impor-bank:${bank.nama}:${month}`);
      const bankRows = cashRows.filter((_, index) => index % banks.length === bankIndex);

      const mutations = bankRows.map((row, index) => ({
        id: uuid(`mutasi-bank:${bank.nama}:${month}:${index}`),
        impor_id: importId,
        rekening_bank_id: bank.id,
        tanggal: String(row.tanggal).slice(0, 10),
        arah: Number(row.debit) > 0 ? "MASUK" : "KELUAR",
        nominal: Math.round(Number(row.debit) > 0 ? Number(row.debit) : Number(row.kredit)),
        referensi: row.sumber_nomor,
        status: "COCOK",
        alasan_selisih: null,
        jurnal_detail_id: row.detail_id,
        created_by: ACTOR.finance,
        created_at: stamp(String(row.tanggal).slice(0, 10), 8),
        updated_by: ACTOR.finance,
        updated_at: stamp(String(row.tanggal).slice(0, 10), 8),
      }));

      mutations.push({
        id: uuid(`mutasi-bank:${bank.nama}:${month}:biaya`),
        impor_id: importId,
        rekening_bank_id: bank.id,
        tanggal: `${month}-28`,
        arah: "KELUAR",
        nominal: 15_000 + bankIndex * 5_000,
        referensi: "BIAYA ADMIN",
        status: "BELUM_COCOK",
        alasan_selisih: "Biaya administrasi bank belum dijurnal.",
        jurnal_detail_id: null,
        created_by: ACTOR.finance,
        created_at: stamp(`${month}-28`, 8),
        updated_by: ACTOR.finance,
        updated_at: stamp(`${month}-28`, 8),
      });
      if (bankIndex === 0) {
        mutations.push({
          id: uuid(`mutasi-bank:${bank.nama}:${month}:selisih`),
          impor_id: importId,
          rekening_bank_id: bank.id,
          tanggal: `${month}-25`,
          arah: "MASUK",
          nominal: 125_000,
          referensi: "TRF/LAIN",
          status: "SELISIH",
          alasan_selisih: "Nominal transfer tidak sama dengan nilai pembayaran.",
          jurnal_detail_id: null,
          created_by: ACTOR.finance,
          created_at: stamp(`${month}-25`, 8),
          updated_by: ACTOR.finance,
          updated_at: stamp(`${month}-25`, 8),
        });
      }

      await insertRows(ctx.client, "impor_mutasi_bank", [{
        id: importId,
        rekening_bank_id: bank.id,
        periode: start,
        hash: createHash("md5").update(`${bank.nama}|${month}`).digest("hex"),
        nama_berkas: `rekening-koran-${bank.nama.toLowerCase()}-${month}.csv`,
        jumlah_baris: mutations.length,
        created_by: ACTOR.finance,
        created_at: stamp(`${month}-28`, 8),
      }]);
      await insertRows(ctx.client, "mutasi_bank", mutations);
    }
  }
}
