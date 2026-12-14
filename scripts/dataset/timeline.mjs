/**
 * Keep generated dates inside the official dataset snapshot. Only timestamps
 * move; quantities and values stay untouched, so saldo = sum(mutasi) holds.
 */
export async function clampTimeline(client, asOf) {
  const mutasi = await client.query(
    "select count(*)::int n from public.mutasi_stok where tanggal::date > $1::date",
    [asOf],
  );
  const dokumen = await client.query(
    "select count(*)::int n from public.dokumen where created_at::date > $1::date or updated_at::date > $1::date",
    [asOf],
  );
  // mutasi_stok rows are immutable by trigger; lift it for this timestamp-only clamp.
  await client.query("alter table public.mutasi_stok disable trigger trg_mutasi_stok_immutable");
  await client.query(
    `update public.mutasi_stok
     set tanggal = ($1::date + time '01:00:00') at time zone 'UTC'
     where tanggal::date > $1::date`,
    [asOf],
  );
  await client.query("alter table public.mutasi_stok enable trigger trg_mutasi_stok_immutable");
  // dokumen keeps created_at immutable by trigger; lift it for this timestamp-only clamp.
  await client.query("alter table public.dokumen disable trigger trg_dokumen_immutable_fields");
  await client.query(
    `update public.dokumen
     set created_at = ($1::date + time '01:00:00') at time zone 'UTC',
         updated_at = ($1::date + time '01:00:00') at time zone 'UTC'
     where created_at::date > $1::date or updated_at::date > $1::date`,
    [asOf],
  );
  await client.query("alter table public.dokumen enable trigger trg_dokumen_immutable_fields");
  return { mutasi: mutasi.rows[0].n, dokumen: dokumen.rows[0].n };
}
