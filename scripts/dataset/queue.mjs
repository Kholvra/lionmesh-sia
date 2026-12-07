import { ACTOR, ID } from "./config.mjs";
import { insertRows, uuid } from "./lib.mjs";
import { createDoc } from "./docs.mjs";

const stamp = (date, hour = 9) => `${date}T${String(hour).padStart(2, "0")}:00:00+07:00`;

export async function runQueue(ctx) {
  const month = "2026-12";
  const materialCodes = ["WR-65", "WR-80", "ZN-01"];
  const notifications = [];

  for (let index = 0; index < 3; index += 1) {
    const product = ctx.productByCode.get(materialCodes[index]);
    const qty = [2500, 1800, 250][index];
    const nominal = Math.round(qty * product.hargaPokok);
    const date = `2026-12-0${index + 2}`;
    const pr = await createDoc(ctx, {
      tipe: "PERMINTAAN_PEMBELIAN",
      month,
      tanggal: stamp(date, 8),
      status: "MENUNGGU_PERSETUJUAN",
      actor: ACTOR.gudang,
      nominal,
      posted: false,
    });
    await insertRows(ctx.client, "permintaan_pembelian", [{
      dokumen_id: pr.id,
      wo_id: null,
      gudang_id: ID.gudang.bahan,
      pemasok_id: null,
      keterangan: `Penambahan stok ${product.nama} untuk Desember`,
      tanggal_butuh: `2026-12-${String(10 + index).padStart(2, "0")}`,
      created_by: ACTOR.gudang,
      created_at: stamp(date, 8),
      updated_by: ACTOR.gudang,
      updated_at: stamp(date, 8),
    }]);
    await insertRows(ctx.client, "permintaan_pembelian_item", [{
      id: uuid(`pr-queue-item:${pr.id}`),
      permintaan_id: pr.id,
      produk_id: product.id,
      satuan_id: ID.satuan.kg,
      qty,
      urutan: 1,
      created_by: ACTOR.gudang,
      created_at: stamp(date, 8),
      updated_by: ACTOR.gudang,
      updated_at: stamp(date, 8),
    }]);
    notifications.push({
      penerima_id: ACTOR.manajemen,
      jenis: "DOKUMEN_MENUNGGU_PERSETUJUAN",
      judul: `Permintaan pembelian ${pr.nomor} menunggu persetujuan`,
      nomor_dokumen: pr.nomor,
      tautan: "/pengeluaran/permintaan",
      kanal_email: true,
      created_by: ACTOR.gudang,
      created_at: stamp(date, 8),
      updated_at: stamp(date, 8),
    });
  }

  const bom = ctx.boms[0];
  const product = ctx.products.find((item) => item.id === bom.versi.produk_id);
  const wo = await createDoc(ctx, {
    tipe: "WO",
    month,
    tanggal: stamp("2026-12-03", 7),
    status: "BERJALAN",
    actor: ACTOR.produksi,
    nominal: 260,
    posted: false,
  });
  await insertRows(ctx.client, "perintah_produksi", [{
    dokumen_id: wo.id,
    produk_id: product.id,
    bom_versi_id: bom.versi.id,
    gudang_id: ID.gudang.utama,
    tanggal_perintah: "2026-12-03",
    tgl_target_selesai: "2026-12-12",
    target_qty: 260,
    keterangan: `Produksi ${product.nama} untuk pengiriman minggu kedua Desember`,
    created_by: ACTOR.produksi,
    created_at: stamp("2026-12-03", 7),
    updated_by: ACTOR.produksi,
    updated_at: stamp("2026-12-03", 7),
  }]);

  const invoice = (await ctx.client.query(
    `select i.dokumen_id, i.pemasok_id, i.total
     from public.invoice_pemasok i
     where not exists (
       select 1 from public.pembayaran_pemasok_alokasi a where a.invoice_id = i.dokumen_id
     )
     order by i.tanggal desc limit 1`,
  )).rows[0];

  if (invoice) {
    const payment = await createDoc(ctx, {
      tipe: "PEMBAYARAN_PEMASOK",
      month,
      tanggal: stamp("2026-12-06", 10),
      status: "DIAJUKAN",
      actor: ACTOR.finance,
      nominal: Number(invoice.total),
      posted: false,
    });
    await insertRows(ctx.client, "pembayaran_pemasok", [{
      dokumen_id: payment.id,
      pemasok_id: invoice.pemasok_id,
      rekening_bank_id: ID.rekening.mandiri,
      nominal: Number(invoice.total),
      tanggal: "2026-12-06",
      alasan_gagal: null,
      bukti_transfer_path: `bukti/202612/${payment.nomor.replaceAll("/", "-")}.png`,
      jurnal_id: null,
      diverifikasi_oleh: null,
      diverifikasi_pada: null,
      created_by: ACTOR.finance,
      created_at: stamp("2026-12-06", 10),
      updated_by: ACTOR.finance,
      updated_at: stamp("2026-12-06", 10),
    }]);
    await insertRows(ctx.client, "pembayaran_pemasok_alokasi", [{
      id: uuid(`bayar-queue-alokasi:${payment.id}`),
      pembayaran_id: payment.id,
      invoice_id: invoice.dokumen_id,
      nominal: Number(invoice.total),
      urutan: 1,
      created_by: ACTOR.finance,
      created_at: stamp("2026-12-06", 10),
      updated_by: ACTOR.finance,
      updated_at: stamp("2026-12-06", 10),
    }]);
    notifications.push({
      penerima_id: ACTOR.accounting,
      jenis: "DOKUMEN_MENUNGGU_PERSETUJUAN",
      judul: `Pembayaran pemasok ${payment.nomor} menunggu verifikasi`,
      nomor_dokumen: payment.nomor,
      tautan: "/pengeluaran/pembayaran",
      kanal_email: true,
      created_by: ACTOR.finance,
      created_at: stamp("2026-12-06", 10),
      updated_at: stamp("2026-12-06", 10),
    });
  }

  await insertRows(ctx.client, "notifikasi", notifications.map((row, index) => ({
    id: uuid(`notifikasi:queue:${index}`),
    ...row,
  })));
}
