-- GJ-007 / D-77: account 603 is the single cross-cycle rounding account for
-- three-way match (PG-008) and payroll (GJ-007). The placeholder role name
-- `selisih_harga_pembelian` is finalized as `selisih_pembulatan`; both items
-- journal to the same account instead of creating cycle-specific accounts.
-- Idempotent: a fresh seed already uses the final role.

update public.akun
set nama = 'Selisih pembulatan',
    peran = 'selisih_pembulatan'
where nomor = '603'
  and peran = 'selisih_harga_pembelian';
