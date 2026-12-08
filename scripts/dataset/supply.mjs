import { ACTOR, ID } from "./config.mjs";
import { addDays, insertRows, uuid } from "./lib.mjs";
import { createDoc, createJournal, stockIn, stockOut } from "./docs.mjs";

const pad = (value) => String(value).padStart(2, "0");
const stamp = (date, hour = 9) => `${date}T${pad(hour)}:00:00+07:00`;
const monthOf = (date) => date.slice(0, 7);

const MATERIALS = [
  ["WR-65", 7_000, 12_500, [0, 1, 2, 6, 7]],
  ["WR-80", 7_000, 12_400, [1, 2, 6, 7]],
  ["WR-100", 11_000, 12_300, [0, 2, 6]],
  ["ZN-01", 600, 38_000, [3, 8]],
  ["FL-01", 300, 27_500, [4, 9]],
  ["PK-01", 700, 18_000, [5, 10]],
];

export async function runProcurement(ctx, month, monthIndex) {
  for (let index = 0; index < MATERIALS.length; index += 1) {
    const [kode, qty, harga, supplierIndexes] = MATERIALS[index];
    const product = ctx.productByCode.get(kode);
    const supplier = ctx.suppliers[supplierIndexes[(monthIndex + index) % supplierIndexes.length]];
    const day = 2 + index * 3;
    const prDate = `${month}-${pad(day)}`;
    const poDate = addDays(prDate, 1);
    const receiptDate = addDays(prDate, 3);
    const invoiceDate = addDays(prDate, 4);
    const dpp = Math.round(qty * harga);
    const ppn = Math.round(dpp * 0.11);
    const total = dpp + ppn;

    const pr = await createDoc(ctx, {
      tipe: "PERMINTAAN_PEMBELIAN",
      month,
      tanggal: stamp(prDate, 8),
      status: "DISETUJUI",
      actor: ACTOR.gudang,
      nominal: total,
      posted: false,
    });
    const permintaanId = pr.id;
    await insertRows(ctx.client, "permintaan_pembelian", [{
      dokumen_id: permintaanId,
      wo_id: null,
      gudang_id: ID.gudang.bahan,
      pemasok_id: supplier.id,
      keterangan: `Pemenuhan stok ${product.nama}`,
      tanggal_butuh: addDays(prDate, 7),
      created_by: ACTOR.gudang,
      created_at: stamp(prDate, 8),
      updated_by: ACTOR.gudang,
      updated_at: stamp(prDate, 8),
    }]);
    const permintaanItemId = uuid(`pr-item:${pr.id}`);
    await insertRows(ctx.client, "permintaan_pembelian_item", [{
      id: permintaanItemId,
      permintaan_id: permintaanId,
      produk_id: product.id,
      satuan_id: ID.satuan.kg,
      qty,
      urutan: 1,
      created_by: ACTOR.gudang,
      created_at: stamp(prDate, 8),
      updated_by: ACTOR.gudang,
      updated_at: stamp(prDate, 8),
    }]);

    const po = await createDoc(ctx, {
      tipe: "PURCHASE_ORDER",
      month: monthOf(poDate),
      tanggal: stamp(poDate, 9),
      status: "DITERIMA",
      actor: ACTOR.purchasing,
      nominal: total,
      posted: false,
    });
    await insertRows(ctx.client, "po", [{
      dokumen_id: po.id,
      permintaan_id: permintaanId,
      pemasok_id: supplier.id,
      tanggal: poDate,
      catatan_konfirmasi: "Konfirmasi via email",
      created_by: ACTOR.purchasing,
      created_at: stamp(poDate, 9),
      updated_by: ACTOR.purchasing,
      updated_at: stamp(poDate, 9),
    }]);
    const poItemId = uuid(`po-item:${po.id}`);
    await insertRows(ctx.client, "po_item", [{
      id: poItemId,
      po_id: po.id,
      produk_id: product.id,
      qty,
      harga_satuan: harga,
      ppn_persen: 11,
      urutan: 1,
      created_by: ACTOR.purchasing,
      created_at: stamp(poDate, 9),
      updated_by: ACTOR.purchasing,
      updated_at: stamp(poDate, 9),
    }]);

    const receipt = await createDoc(ctx, {
      tipe: "PENERIMAAN_BARANG",
      month: monthOf(receiptDate),
      tanggal: stamp(receiptDate, 8),
      status: "QC_LULUS",
      actor: ACTOR.gudang,
      nominal: dpp,
      posted: true,
    });
    const penerimaanId = receipt.id;
    await insertRows(ctx.client, "penerimaan", [{
      dokumen_id: penerimaanId,
      po_id: po.id,
      gudang_id: ID.gudang.bahan,
      jenis: "PENUH",
      tanggal: receiptDate,
      created_by: ACTOR.gudang,
      created_at: stamp(receiptDate, 8),
      updated_by: ACTOR.gudang,
      updated_at: stamp(receiptDate, 8),
    }]);
    const penerimaanItemId = uuid(`penerimaan-item:${receipt.id}`);
    await insertRows(ctx.client, "penerimaan_item", [{
      id: penerimaanItemId,
      penerimaan_id: penerimaanId,
      po_item_id: poItemId,
      qty_diterima: qty,
      qty_lulus: qty,
      lokasi_pemisahan: null,
      created_by: ACTOR.gudang,
      created_at: stamp(receiptDate, 8),
      updated_by: ACTOR.gudang,
      updated_at: stamp(receiptDate, 8),
    }]);

    await stockIn(ctx, {
      produk: product,
      gudangId: ID.gudang.bahan,
      tanggal: stamp(receiptDate, 8),
      qty,
      harga,
      sumberTipe: "PENERIMAAN_BARANG",
      sumberId: penerimaanId,
      actor: ACTOR.gudang,
    });
    await createJournal(ctx, {
      tanggal: stamp(receiptDate, 8),
      tipe: "PENERIMAAN_BARANG",
      sumberId: penerimaanId,
      sumberNomor: receipt.nomor,
      pemicu: "QC_LULUS",
      lines: [["persediaan_bahan", dpp, 0], ["gr_ir", 0, dpp]],
      actor: ACTOR.accounting,
    });

    const invoice = await createDoc(ctx, {
      tipe: "INVOICE_PEMASOK",
      month: monthOf(invoiceDate),
      tanggal: stamp(invoiceDate, 10),
      status: "TERCATAT",
      actor: ACTOR.accounting,
      nominal: total,
      posted: true,
    });
    await insertRows(ctx.client, "invoice_pemasok", [{
      dokumen_id: invoice.id,
      penerimaan_id: penerimaanId,
      pemasok_id: supplier.id,
      nomor_invoice: `INV/${supplier.nama.split(" ").slice(-1)[0].toUpperCase()}/${monthOf(invoiceDate).replace("-", "")}/${String(index + 1).padStart(4, "0")}`,
      tanggal: invoiceDate,
      termin_hari: supplier.termin_hari,
      jatuh_tempo: addDays(invoiceDate, supplier.termin_hari),
      nomor_faktur_pajak: `020.000-${monthOf(invoiceDate).replace("-", "")}.${String(index + 1).padStart(6, "0")}`,
      dpp_total: dpp,
      ppn_nilai: ppn,
      total,
      catatan: null,
      jurnal_id: null,
      created_by: ACTOR.accounting,
      created_at: stamp(invoiceDate, 10),
      updated_by: ACTOR.accounting,
      updated_at: stamp(invoiceDate, 10),
    }]);
    await insertRows(ctx.client, "invoice_pemasok_item", [{
      id: uuid(`invoice-item:${invoice.id}`),
      invoice_id: invoice.id,
      penerimaan_item_id: penerimaanItemId,
      qty,
      harga_satuan_dpp: harga,
      urutan: 1,
      created_by: ACTOR.accounting,
      created_at: stamp(invoiceDate, 10),
      updated_by: ACTOR.accounting,
      updated_at: stamp(invoiceDate, 10),
    }]);

    const apJournal = await createJournal(ctx, {
      tanggal: stamp(invoiceDate, 10),
      tipe: "INVOICE_PEMASOK",
      sumberId: invoice.id,
      sumberNomor: invoice.nomor,
      pemicu: "SAHKAN",
      lines: [
        ["gr_ir", dpp, 0],
        ["ppn_masukan", ppn, 0],
        ["utang_usaha", 0, total],
      ],
      actor: ACTOR.accounting,
    });
    await ctx.client.query("update public.invoice_pemasok set jurnal_id = $1 where dokumen_id = $2", [apJournal, invoice.id]);

    const leaveUnpaid = index >= MATERIALS.length - 2;
    if (!leaveUnpaid) {
      const payDate = addDays(invoiceDate, 8);
      const payment = await createDoc(ctx, {
        tipe: "PEMBAYARAN_PEMASOK",
        month: monthOf(payDate),
        tanggal: stamp(payDate, 11),
        status: "DIPOSTING",
        actor: ACTOR.finance,
        nominal: total,
        posted: true,
      });
      await insertRows(ctx.client, "pembayaran_pemasok", [{
        dokumen_id: payment.id,
        pemasok_id: supplier.id,
        rekening_bank_id: ID.rekening.bca,
        nominal: total,
        tanggal: payDate,
        alasan_gagal: null,
        bukti_transfer_path: `bukti/${monthOf(payDate).replace("-", "")}/${payment.nomor.replaceAll("/", "-")}.png`,
        jurnal_id: null,
        diverifikasi_oleh: ACTOR.accounting,
        diverifikasi_pada: stamp(payDate, 15),
        created_by: ACTOR.finance,
        created_at: stamp(payDate, 11),
        updated_by: ACTOR.finance,
        updated_at: stamp(payDate, 15),
      }]);
      await insertRows(ctx.client, "pembayaran_pemasok_alokasi", [{
        id: uuid(`bayar-pemasok-alokasi:${payment.id}`),
        pembayaran_id: payment.id,
        invoice_id: invoice.id,
        nominal: total,
        urutan: 1,
        created_by: ACTOR.finance,
        created_at: stamp(payDate, 11),
        updated_by: ACTOR.finance,
        updated_at: stamp(payDate, 11),
      }]);
      const cashJournal = await createJournal(ctx, {
        tanggal: stamp(payDate, 11),
        tipe: "PEMBAYARAN_PEMASOK",
        sumberId: payment.id,
        sumberNomor: payment.nomor,
        pemicu: "POSTING",
        lines: [["utang_usaha", total, 0], ["kas_bank", 0, total]],
        actor: ACTOR.finance,
      });
      await ctx.client.query("update public.pembayaran_pemasok set jurnal_id = $1 where dokumen_id = $2", [cashJournal, payment.id]);
      await ctx.client.query(
        "update public.dokumen set status = $1, updated_at = $2 where id = $3",
        ["LUNAS", stamp(payDate, 15), invoice.id],
      );
    }
  }
}

export async function runProduction(ctx, month, monthIndex) {
  const boms = ctx.master.boms;
  const productionStaff = ctx.employees.filter((employee) => employee.tipe === "PRODUKSI");
  const overheadRate = 18_500;

  for (let index = 0; index < 15; index += 1) {
    const bom = boms[(monthIndex * 4 + index) % boms.length];
    const product = ctx.products.find((item) => item.id === bom.versi.produk_id);
    const target = 220 + ((index * 17 + monthIndex * 11) % 81);
    const day = 4 + (index % 18);
    const startDate = `${month}-${pad(day)}`;
    const finishDate = addDays(startDate, 6);

    const wo = await createDoc(ctx, {
      tipe: "WO",
      month,
      tanggal: stamp(startDate, 7),
      status: "SELESAI",
      actor: ACTOR.produksi,
      nominal: target,
      posted: false,
    });
    const woId = wo.id;

    // The schema still allows one SPK per BOM version. A new effective version
    // per work order is the documented workaround until that rule is relaxed.
    const liveVersiId = uuid(`bom-live:${woId}`);
    await insertRows(ctx.client, "bom_versi", [{
      id: liveVersiId,
      bom_id: bom.bom.id,
      produk_id: bom.versi.produk_id,
      versi: monthIndex * 12 + index + 2,
      berlaku_dari: startDate,
      toleransi_scrap: bom.versi.toleransi_scrap,
      toleransi_reject: bom.versi.toleransi_reject,
      created_by: ACTOR.produksi,
      created_at: stamp(startDate, 6),
      updated_by: ACTOR.produksi,
      updated_at: stamp(startDate, 6),
    }]);
    const liveKomponen = bom.komponen.map((component, order) => ({
      id: uuid(`komponen-live:${woId}:${order}`),
      versi_id: liveVersiId,
      komponen_produk_id: component.komponen_produk_id,
      satuan_id: component.satuan_id,
      qty_per_unit: component.qty_per_unit,
      urutan: order + 1,
      created_by: ACTOR.produksi,
      created_at: stamp(startDate, 6),
      updated_by: ACTOR.produksi,
      updated_at: stamp(startDate, 6),
    }));
    await insertRows(ctx.client, "produk_komponen", liveKomponen);

    await insertRows(ctx.client, "perintah_produksi", [{
      dokumen_id: woId,
      produk_id: product.id,
      bom_versi_id: liveVersiId,
      gudang_id: ID.gudang.utama,
      tanggal_perintah: startDate,
      tgl_target_selesai: finishDate,
      target_qty: target,
      keterangan: `Produksi ${product.nama} untuk pesanan bulan ${month}`,
      created_by: ACTOR.produksi,
      created_at: stamp(startDate, 7),
      updated_by: ACTOR.produksi,
      updated_at: stamp(startDate, 7),
    }]);

    let materialTotal = 0;
    const pengeluaranRows = [];
    for (const component of liveKomponen) {
      const material = ctx.products.find((item) => item.id === component.komponen_produk_id);
      const qty = Math.round(target * Number(component.qty_per_unit) * 1.02 * 100) / 100;
      const issue = await stockOut(ctx, {
        produk: material,
        gudangId: ID.gudang.bahan,
        tanggal: stamp(startDate, 8),
        qty,
        sumberTipe: "PEMAKAIAN_BAHAN",
        sumberId: woId,
        actor: ACTOR.gudang,
      });
      materialTotal += issue.nilai;
      pengeluaranRows.push({
        id: uuid(`pengeluaran:${woId}:${material.kode}`),
        wo_id: woId,
        produk_id: material.id,
        satuan_id: ID.satuan.kg,
        gudang_id: ID.gudang.bahan,
        mutasi_stok_id: issue.mutasiId,
        qty_keluar: qty,
        harga_satuan: Math.round(issue.harga * 10000) / 10000,
        nilai_keluar: issue.nilai,
        tanggal: stamp(startDate, 8),
        keterangan: `Kebutuhan ${product.nama}`,
        created_by: ACTOR.gudang,
        created_at: stamp(startDate, 8),
        updated_by: ACTOR.gudang,
        updated_at: stamp(startDate, 8),
      });
    }
    await insertRows(ctx.client, "pengeluaran_bahan", pengeluaranRows);

    const materialJournal = await createJournal(ctx, {
      tanggal: stamp(startDate, 8),
      tipe: "PEMAKAIAN_BAHAN",
      sumberId: woId,
      sumberNomor: wo.nomor,
      pemicu: "BAHAN",
      lines: [["barang_dalam_proses", Math.round(materialTotal), 0], ["persediaan_bahan", 0, Math.round(materialTotal)]],
      actor: ACTOR.accounting,
    });

    const laborRows = [];
    let laborTotal = 0;
    for (let staff = 0; staff < 3; staff += 1) {
      const employee = productionStaff[(index * 3 + staff + monthIndex) % productionStaff.length];
      for (let d = 0; d < 5; d += 1) {
        const date = addDays(startDate, d);
        const hours = 6;
        laborRows.push({
          id: uuid(`jam:${woId}:${staff}:${d}`),
          wo_id: woId,
          karyawan_id: employee.id,
          tanggal: date,
          jam_kerja: hours,
          tarif_per_jam: 35_000,
          keterangan: `Pengerjaan ${product.nama}`,
          created_by: ACTOR.produksi,
          created_at: stamp(date, 16),
          updated_by: ACTOR.produksi,
          updated_at: stamp(date, 16),
        });
        laborTotal += hours * 35_000;
      }
    }
    await insertRows(ctx.client, "kartu_jam_kerja", laborRows);

    const overheadTotal = 40 * overheadRate;
    const laborJournal = await createJournal(ctx, {
      tanggal: stamp(finishDate, 9),
      tipe: "PERINTAH_PRODUKSI",
      sumberId: woId,
      sumberNomor: wo.nomor,
      pemicu: "TKL",
      lines: [["barang_dalam_proses", laborTotal, 0], ["tenaga_kerja_langsung", 0, laborTotal]],
      actor: ACTOR.accounting,
    });
    const overheadJournal = await createJournal(ctx, {
      tanggal: stamp(finishDate, 9),
      tipe: "PERINTAH_PRODUKSI",
      sumberId: woId,
      sumberNomor: wo.nomor,
      pemicu: "OVERHEAD",
      lines: [["barang_dalam_proses", overheadTotal, 0], ["overhead_pabrik", 0, overheadTotal]],
      actor: ACTOR.accounting,
    });

    const rejectRate = index % 11 === 0 ? 0.03 : 0.01;
    const rejectQty = Math.round(target * rejectRate);
    const goodQty = target - rejectQty;
    const totalCost = Math.round(materialTotal) + laborTotal + overheadTotal;
    const unitCost = totalCost / target;
    const overTolerance = Math.max(0, rejectQty - target * 0.01);
    const loss = Math.round(overTolerance * unitCost);
    const goodCost = totalCost - loss;

    const resultDate = addDays(startDate, 5);
    const hasilId = uuid(`hasil:${woId}`);
    await insertRows(ctx.client, "hasil_produksi", [{
      id: hasilId,
      wo_id: woId,
      percobaan: 1,
      qty_diproses: target,
      tanggal: stamp(resultDate, 14),
      keterangan: `Hasil produksi ${product.nama}`,
      created_by: ACTOR.produksi,
      created_at: stamp(resultDate, 14),
      updated_by: ACTOR.produksi,
      updated_at: stamp(resultDate, 14),
    }]);
    await insertRows(ctx.client, "quality_check", [{
      id: uuid(`qc:${woId}`),
      hasil_produksi_id: hasilId,
      wo_id: woId,
      qty_lulus: goodQty,
      qty_rework: 0,
      qty_reject: rejectQty,
      keputusan: goodQty > 0 ? "QC_PASSED" : "REJECTED",
      catatan: rejectRate > 0.01 ? "Sebagian unit perlu perbaikan pada bagian tepi." : "Lolos pemeriksaan dimensi dan las.",
      created_by: ACTOR.qc,
      created_at: stamp(resultDate, 15),
      updated_by: ACTOR.qc,
      updated_at: stamp(resultDate, 15),
    }]);

    await stockIn(ctx, {
      produk: product,
      gudangId: ID.gudang.utama,
      tanggal: stamp(resultDate, 15),
      qty: goodQty,
      harga: Math.round((goodCost / goodQty) * 100) / 100,
      nilai: goodCost,
      sumberTipe: "PENERIMAAN_BARANG_JADI",
      sumberId: woId,
      actor: ACTOR.gudang,
    });
    const fgJournal = await createJournal(ctx, {
      tanggal: stamp(resultDate, 15),
      tipe: "PENERIMAAN_BARANG_JADI",
      sumberId: woId,
      sumberNomor: wo.nomor,
      pemicu: "SELESAI",
      lines: [["persediaan_barang_jadi", goodCost, 0], ["barang_dalam_proses", 0, goodCost]],
      actor: ACTOR.accounting,
    });
    let lossJournal = null;
    if (loss > 0) {
      lossJournal = await createJournal(ctx, {
        tanggal: stamp(resultDate, 15),
        tipe: "PERINTAH_PRODUKSI",
        sumberId: woId,
        sumberNomor: wo.nomor,
        pemicu: "KERUGIAN",
        lines: [["kerugian_produksi_abnormal", loss, 0], ["barang_dalam_proses", 0, loss]],
        actor: ACTOR.accounting,
      });
    }

    const events = [
      { jenis: "BAHAN", nominal: Math.round(materialTotal), jurnal: materialJournal, sumberTipe: "PEMAKAIAN_BAHAN" },
      { jenis: "TKL", nominal: laborTotal, jurnal: laborJournal, sumberTipe: "PERINTAH_PRODUKSI" },
      { jenis: "OVERHEAD", nominal: overheadTotal, jurnal: overheadJournal, sumberTipe: "PERINTAH_PRODUKSI" },
    ];
    if (loss > 0) events.push({ jenis: "KERUGIAN", nominal: loss, jurnal: lossJournal, sumberTipe: "PERINTAH_PRODUKSI" });
    await insertRows(ctx.client, "biaya_produksi_event", events.map((event, order) => ({
      id: uuid(`biaya:${woId}:${event.jenis}`),
      wo_id: woId,
      jenis: event.jenis,
      sumber_tipe: event.sumberTipe,
      sumber_id: woId,
      jurnal_id: event.jurnal,
      nominal: event.nominal,
      tanggal: stamp(resultDate, 15 + order),
      keterangan: `Biaya ${event.jenis} ${product.nama}`,
      created_by: ACTOR.accounting,
      created_at: stamp(resultDate, 16),
      updated_by: ACTOR.accounting,
      updated_at: stamp(resultDate, 16),
    })));
  }
}
