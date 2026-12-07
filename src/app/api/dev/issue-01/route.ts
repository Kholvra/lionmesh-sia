import { NextResponse } from "next/server";

import { hariIniJakarta } from "@/lib/format/date";
import { createAdminClient } from "@/lib/supabase/admin";
import { createFakturAction } from "@/modules/pendapatan/faktur/actions";

/**
 * Dev-only probe for issue 01: drives the real invoice action through the
 * session and tax guard. Never available in production; requires
 * ISSUE_VERIFY_PROBE=1.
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

  const { data: kandidat, error } = await supabase
    .from("faktur")
    .select(
      "id, pengiriman_id, nomor, total::text, sisa_piutang::text, status",
    )
    .eq("status", "DITERBITKAN")
    .order("tanggal_faktur", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { ok: false, message: error.message },
      { status: 500 },
    );
  }

  for (const row of kandidat ?? []) {
    if (Number(row.sisa_piutang) !== Number(row.total)) continue;

    const { data: alokasi } = await supabase
      .from("pembayaran_alokasi")
      .select("id")
      .eq("faktur_id", row.id)
      .limit(1);
    if (alokasi && alokasi.length > 0) continue;

    const { error: batalErr } = await supabase
      .from("faktur")
      .update({
        status: "DIBATALKAN",
        alasan_batal: "Uji verifikasi issue 01",
      })
      .eq("id", row.id);
    if (batalErr) {
      return NextResponse.json(
        { ok: false, message: batalErr.message },
        { status: 500 },
      );
    }

    const hasil = await createFakturAction({
      pengirimanId: String(row.pengiriman_id),
      tanggalFaktur: hariIniJakarta(),
      terminHari: 30,
      nomorFakturPajak: "PROBE-ISSUE-01",
    });

    return NextResponse.json({
      ok: hasil.ok,
      fakturLama: row.nomor,
      pengirimanId: row.pengiriman_id,
      hasil,
    });
  }

  return NextResponse.json(
    { ok: false, message: "Tidak ada faktur terbuka untuk diuji." },
    { status: 409 },
  );
}
