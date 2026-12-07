import { ACTOR } from "./config.mjs";
import { addDays, insertRows, uuid } from "./lib.mjs";
import { createDoc, createJournal, stockOut } from "./docs.mjs";

const pad = (value) => String(value).padStart(2, "0");
const stamp = (date, hour = 10) => `${date}T${pad(hour)}:00:00+07:00`;
const monthOf = (date) => date.slice(0, 7);

export async function runSales(ctx, month, monthIndex) {
  const finishedGoods = ctx.products.filter((product) => product.tipe === "barang_jadi");
  const customers = ctx.customers.filter((customer) => customer.status === "aktif");
  const count = 20 + (monthIndex % 3);
  const docs = [];

  for (let i = 0; i < count; i += 1) {
    const customer = customers[(monthIndex * 5 + i) % customers.length];
    const product = finishedGoods[(monthIndex * 7 + i * 4) % finishedGoods.length];
    const qty = 60 + ((i * 13 + monthIndex * 7) % 61);
    const discountPercent = [0, 0, 0, 2, 3, 5][i % 6];
    const price = product.hargaJual;
    const gross = qty * price;
    const discountValue = Math.round((gross * discountPercent) / 100);
    const dpp = gross - discountValue;
    const ppn = Math.round(dpp * 0.11);
    const total = dpp + ppn;

    const day = 3 + (i % 20);
    const orderDate = `${month}-${pad(day)}`;
    const isOpen = monthIndex === 6 && i >= count - 5;
    const orderStatus = isOpen ? "SIAP_KIRIM" : "SELESAI";

    const so = await createDoc(ctx, {
      tipe: "SO",
      month,
      tanggal: stamp(orderDate, 9),
      status: orderStatus,
      actor: ACTOR.penjualan,
      nominal: total,
      posted: false,
    });

    const pesananId = uuid(`pesanan:${so.id}`);
    const itemId = uuid(`pesanan-item:${so.id}:1`);
    await insertRows(ctx.client, "pesanan", [{
      id: pesananId,
      dokumen_id: so.id,
      nomor: so.nomor,
      tanggal: orderDate,
      pelanggan_id: customer.id,
      termin_hari: customer.termin_hari,
      status: "DRAFT",
      nilai_kotor: gross,
      diskon_total: discountValue,
      dpp,
      ppn,
      total,
      tarif_ppn: 0.11,
      created_by: ACTOR.penjualan,
      created_at: stamp(orderDate, 9),
      verified_by: null,
      verified_at: null,
      updated_by: ACTOR.penjualan,
      updated_at: stamp(orderDate, 10),
    }]);
    await insertRows(ctx.client, "pesanan_item", [{
      id: itemId,
      pesanan_id: pesananId,
      produk_id: product.id,
      urutan: 1,
      qty,
      harga_satuan: price,
      diskon_persen: discountPercent,
      nilai_kotor: gross,
      diskon_nilai: discountValue,
      dpp,
      ppn,
      total,
      created_at: stamp(orderDate, 9),
      updated_at: stamp(orderDate, 9),
    }]);
    await ctx.client.query(
      "update public.pesanan set status = $1, verified_by = $2, verified_at = $3 where id = $4",
      [orderStatus, ACTOR.manajemen, stamp(orderDate, 10), pesananId],
    );

    if (isOpen) {
      docs.push({ tipe: "SO", nomor: so.nomor, total, status: orderStatus });
      continue;
    }

    const partialShipment = i % 10 === 0;
    const shipQty = partialShipment ? Math.floor(qty * 0.6) : qty;
    const shipShare = shipQty / qty;
    const shipDpp = Math.round(dpp * shipShare);
    const shipPpn = Math.round(ppn * shipShare);
    const shipTotal = shipDpp + shipPpn;

    const shipDate = addDays(orderDate, 2);
    const sj = await createDoc(ctx, {
      tipe: "SJ",
      month: monthOf(shipDate),
      tanggal: stamp(shipDate, 10),
      status: "DITERIMA",
      actor: ACTOR.pengiriman,
      nominal: shipTotal,
      posted: true,
    });
    const pengirimanId = uuid(`pengiriman:${sj.id}`);
    const kirimItemId = uuid(`pengiriman-item:${sj.id}:1`);
    await insertRows(ctx.client, "pengiriman", [{
      id: pengirimanId,
      dokumen_id: sj.id,
      nomor: sj.nomor,
      pesanan_id: pesananId,
      tanggal_pengiriman: shipDate,
      status: "DRAFT",
      keterangan: null,
      tanggal_terima: addDays(shipDate, 1),
      nama_penerima: `Bagian Penerimaan ${customer.nama.split(" ").slice(-1)[0]}`,
      created_by: ACTOR.pengiriman,
      created_at: stamp(shipDate, 10),
      updated_by: ACTOR.pengiriman,
      updated_at: stamp(shipDate, 11),
    }]);
    await insertRows(ctx.client, "pengiriman_item", [{
      id: kirimItemId,
      pengiriman_id: pengirimanId,
      pesanan_item_id: itemId,
      produk_id: product.id,
      gudang_id: "d0000000-0000-4000-8100-000000000001",
      qty: shipQty,
      created_at: stamp(shipDate, 10),
    }]);
    await ctx.client.query(
      "update public.pengiriman set status = $1, updated_at = $2 where id = $3",
      ["DITERIMA", stamp(shipDate, 11), pengirimanId],
    );

    const cost = await stockOut(ctx, {
      produk: product,
      gudangId: "d0000000-0000-4000-8100-000000000001",
      tanggal: stamp(shipDate, 10),
      qty: shipQty,
      sumberTipe: "PENGIRIMAN",
      sumberId: pengirimanId,
      actor: ACTOR.pengiriman,
    });
    const hppJournal = await createJournal(ctx, {
      tanggal: stamp(shipDate, 10),
      tipe: "PENGIRIMAN",
      sumberId: pengirimanId,
      sumberNomor: sj.nomor,
      pemicu: "HPP",
      lines: [["hpp", cost.nilai, 0], ["persediaan_barang_jadi", 0, cost.nilai]],
      actor: ACTOR.accounting,
    });
    await ctx.client.query("update public.pengiriman set jurnal_hpp_id = $1 where id = $2", [hppJournal, pengirimanId]);

    const dueDate = addDays(shipDate, customer.termin_hari);
    const fp = await createDoc(ctx, {
      tipe: "FP",
      month: monthOf(shipDate),
      tanggal: stamp(shipDate, 13),
      status: "DITERBITKAN",
      actor: ACTOR.penjualan,
      nominal: shipTotal,
      posted: true,
    });
    const fakturId = uuid(`faktur:${fp.id}`);
    await insertRows(ctx.client, "faktur", [{
      id: fakturId,
      dokumen_id: fp.id,
      nomor: fp.nomor,
      pengiriman_id: pengirimanId,
      pesanan_id: pesananId,
      pelanggan_id: customer.id,
      tanggal_faktur: shipDate,
      termin_hari: customer.termin_hari,
      jatuh_tempo: dueDate,
      nomor_faktur_pajak: `010.000-${monthOf(shipDate).replace("-", "")}.${String(i + 1).padStart(6, "0")}`,
      dpp: shipDpp,
      tarif_ppn: 0.11,
      ppn: shipPpn,
      total: shipTotal,
      sisa_piutang: shipTotal,
      status: "DRAFT",
      jurnal_id: null,
      created_by: ACTOR.penjualan,
      created_at: stamp(shipDate, 13),
      updated_by: ACTOR.penjualan,
      updated_at: stamp(shipDate, 13),
    }]);
    await insertRows(ctx.client, "faktur_item", [{
      id: uuid(`faktur-item:${fp.id}:1`),
      faktur_id: fakturId,
      pengiriman_item_id: kirimItemId,
      pesanan_item_id: itemId,
      produk_id: product.id,
      qty: shipQty,
      harga_satuan: price,
      diskon_persen: discountPercent,
      nilai_kotor: shipDpp + Math.round((shipDpp * discountPercent) / (100 - discountPercent || 1)),
      nilai_diskon: Math.round((shipDpp * discountPercent) / (100 - discountPercent || 1)),
      dpp: shipDpp,
      ppn: shipPpn,
      total: shipTotal,
      created_at: stamp(shipDate, 13),
    }]);
    await ctx.client.query(
      "update public.faktur set status = $1, updated_at = $2 where id = $3",
      ["DITERBITKAN", stamp(shipDate, 13), fakturId],
    );

    const arJournal = await createJournal(ctx, {
      tanggal: stamp(shipDate, 13),
      tipe: "FAKTUR",
      sumberId: fakturId,
      sumberNomor: fp.nomor,
      pemicu: "PENERBITAN",
      lines: [
        ["piutang_usaha", shipTotal, 0],
        ["penjualan", 0, shipDpp],
        ["ppn_keluaran", 0, shipPpn],
      ],
      actor: ACTOR.accounting,
    });
    await ctx.client.query("update public.faktur set jurnal_id = $1 where id = $2", [arJournal, fakturId]);

    const leaveUnpaid = monthIndex === 6 && i >= count - 7;
    let paid = 0;
    if (!leaveUnpaid) {
      paid = partialShipment ? Math.round(shipTotal * 0.5) : shipTotal;
      const payDate = addDays(shipDate, 4 + (i % 9));
      const bkm = await createDoc(ctx, {
        tipe: "BKM",
        month: monthOf(payDate),
        tanggal: stamp(payDate, 11),
        status: "TERVERIFIKASI",
        actor: ACTOR.finance,
        nominal: paid,
        posted: true,
      });
      const pembayaranId = uuid(`pembayaran:${bkm.id}`);
      await insertRows(ctx.client, "pembayaran", [{
        id: pembayaranId,
        dokumen_id: bkm.id,
        nomor: bkm.nomor,
        pelanggan_id: customer.id,
        tanggal: payDate,
        nominal: paid,
        metode: "Transfer",
        nomor_referensi: `TRF/${monthOf(payDate).replace("-", "")}/${String(i + 1).padStart(4, "0")}`,
        status: "TERVERIFIKASI",
        jurnal_id: null,
        created_by: ACTOR.finance,
        created_at: stamp(payDate, 11),
        dibatalkan_oleh: null,
        dibatalkan_at: null,
        diverifikasi_oleh: ACTOR.accounting,
        diverifikasi_at: stamp(payDate, 15),
        updated_by: ACTOR.finance,
        updated_at: stamp(payDate, 15),
      }]);
      await insertRows(ctx.client, "pembayaran_alokasi", [{
        id: uuid(`alokasi:${bkm.id}`),
        pembayaran_id: pembayaranId,
        faktur_id: fakturId,
        nominal: paid,
        created_at: stamp(payDate, 11),
      }]);
      const cashJournal = await createJournal(ctx, {
        tanggal: stamp(payDate, 11),
        tipe: "PENERIMAAN",
        sumberId: pembayaranId,
        sumberNomor: bkm.nomor,
        pemicu: "PEMBAYARAN",
        lines: [["kas_bank", paid, 0], ["piutang_usaha", 0, paid]],
        actor: ACTOR.finance,
      });
      await ctx.client.query("update public.pembayaran set jurnal_id = $1 where id = $2", [cashJournal, pembayaranId]);
    }

    const remaining = shipTotal - paid;
    const invoiceStatus = remaining <= 1 ? "LUNAS" : paid > 0 ? "SEBAGIAN_LUNAS" : "DITERBITKAN";
    await ctx.client.query(
      "update public.faktur set sisa_piutang = $1, status = $2, updated_at = $3 where id = $4",
      [remaining, invoiceStatus, stamp(shipDate, 16), fakturId],
    );
    await ctx.client.query(
      "update public.dokumen set status = $1, diposting = true, diposting_at = $2, updated_at = $2 where id = $3",
      [invoiceStatus, stamp(shipDate, 16), fp.id],
    );
    await ctx.client.query(
      "update public.pesanan set status = $1, updated_at = $2 where id = $3",
      [partialShipment ? "TERKIRIM_SEBAGIAN" : "SELESAI", stamp(shipDate, 16), pesananId],
    );
    await ctx.client.query(
      "update public.dokumen set status = $1, updated_at = $2 where id = $3",
      [partialShipment ? "TERKIRIM_SEBAGIAN" : "SELESAI", stamp(shipDate, 16), so.id],
    );

    docs.push({ tipe: "SO", nomor: so.nomor, total, status: orderStatus });
  }

  return docs;
}
