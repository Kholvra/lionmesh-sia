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
  await client.query(
    `update public.mutasi_stok
     set tanggal = ($1::date + time '01:00:00') at time zone 'UTC'
     where tanggal::date > $1::date`,
    [asOf],
  );
  await client.query(
    `update public.dokumen
     set created_at = ($1::date + time '01:00:00') at time zone 'UTC',
         updated_at = ($1::date + time '01:00:00') at time zone 'UTC'
     where created_at::date > $1::date or updated_at::date > $1::date`,
    [asOf],
  );
  return { mutasi: mutasi.rows[0].n, dokumen: dokumen.rows[0].n };
}
