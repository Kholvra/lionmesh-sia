-- QC must read the result it is asked to inspect. The page also needs the
-- material issue/usage rows that produced that result, so all four SELECT
-- policies gain QC. Write policies and RPC authorization stay unchanged.
drop policy if exists "K10 hasil produksi read per MATRIKS_IZIN" on public.hasil_produksi;
create policy "K10 hasil produksi read per MATRIKS_IZIN"
on public.hasil_produksi for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);

drop policy if exists "K10 QC read per MATRIKS_IZIN" on public.quality_check;
create policy "K10 QC read per MATRIKS_IZIN"
on public.quality_check for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);

drop policy if exists "K10 pengeluaran bahan read per MATRIKS_IZIN" on public.pengeluaran_bahan;
create policy "K10 pengeluaran bahan read per MATRIKS_IZIN"
on public.pengeluaran_bahan for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);

drop policy if exists "K10 pemakaian bahan read per MATRIKS_IZIN" on public.pemakaian_bahan;
create policy "K10 pemakaian bahan read per MATRIKS_IZIN"
on public.pemakaian_bahan for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);
