import { NextResponse } from "next/server";

import { hariIniJakarta } from "@/lib/format/date";
import { createAdminClient } from "@/lib/supabase/admin";
import { createFakturAction } from "@/modules/pendapatan/faktur/actions";

/**
 * Dev-only probe for issue 01: builds one fixture shipment from an existing
 * shipped order, then drives the real invoice action through the session and
 * tax guard. Never available in production; requires ISSUE_VERIFY_PROBE=1.
 */
export async function POST() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.ISSUE_VERIFY_PROBE !== "1"
  ) {
    return NextResponse.json(
      { ok: false, message: "Tidak tersedia." },
      { status: 404 },
    );
  }

  const supabase = createAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, message: "Layanan basis data tidak tersedia." },
      { status: 500 },
    );
  }

  const { data: sumber, error: sumberErr } = await supabase
    .from("pengiriman")
    .select(
      "id, pesanan_id, pengiriman_item(pesanan_item_id, produk_id, gudang_id, qty::text)",
    )
    .eq("status", "DITERIMA")
    .order("tanggal_pengiriman", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sumberErr || !sumber) {
    return NextResponse.json(
      { ok: false, message: sumberErr?.message ?? "Pengiriman sumber tidak ada." },
      { status: 409 },
    );
  }

  const items = (sumber.pengiriman_item ?? []) as Array<{
    pesanan_item_id: string;
    produk_id: string;
    gudang_id: string;
    qty: string;
  }>;
  if (items.length === 0) {
    return NextResponse.json(
      { ok: false, message: "Pengiriman sumber tidak punya item." },
      { status: 409 },
    );
  }

  const tanggal = hariIniJakarta();
  const { data: baru, error: baruErr } = await supabase
    .from("pengiriman")
    .insert({
      nomor: `PROBE/SJ/${Date.now()}`,
      pesanan_id: sumber.pesanan_id,
      tanggal_pengiriman: tanggal,
      status: "DRAFT",
    })
    .select("id, nomor")
    .single();

  if (baruErr || !baru) {
    return NextResponse.json(
      { ok: false, message: baruErr?.message ?? "Gagal membuat fixture." },
      { status: 500 },
    );
  }

  const { error: itemErr } = await supabase.from("pengiriman_item").insert(
    items.map((item) => ({
      pengiriman_id: baru.id,
      pesanan_item_id: item.pesanan_item_id,
      produk_id: item.produk_id,
      gudang_id: item.gudang_id,
      qty: Number(item.qty),
    })),
  );

  if (itemErr) {
    return NextResponse.json(
      { ok: false, message: itemErr.message },
      { status: 500 },
    );
  }

  const { error: kirimErr } = await supabase
    .from("pengiriman")
    .update({
      status: "DITERIMA",
      tanggal_terima: tanggal,
      nama_penerima: "Probe Issue 01",
    })
    .eq("id", baru.id);

  if (kirimErr) {
    return NextResponse.json(
      { ok: false, message: kirimErr.message },
      { status: 500 },
    );
  }

  const hasil = await createFakturAction({
    pengirimanId: String(baru.id),
    tanggalFaktur: tanggal,
    terminHari: 30,
    nomorFakturPajak: "PROBE-ISSUE-01",
  });

  return NextResponse.json({
    ok: hasil.ok,
    pengirimanProbe: baru.nomor,
    hasil,
  });
}
