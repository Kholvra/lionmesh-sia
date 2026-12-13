-- Gudang is the only role that receives finished goods after QC. The page must
-- read the result, its QC verdict, and the material usage behind it. Add Gudang
-- to the SELECT policies using the same pattern as 0068; write policies and
-- RPC authorization stay unchanged.
drop policy if exists "K10 hasil produksi read per MATRIKS_IZIN" on public.hasil_produksi;
create policy "K10 hasil produksi read per MATRIKS_IZIN"
on public.hasil_produksi for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Gudang', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);

drop policy if exists "K10 QC read per MATRIKS_IZIN" on public.quality_check;
create policy "K10 QC read per MATRIKS_IZIN"
on public.quality_check for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Gudang', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);

drop policy if exists "K10 pengeluaran bahan read per MATRIKS_IZIN" on public.pengeluaran_bahan;
create policy "K10 pengeluaran bahan read per MATRIKS_IZIN"
on public.pengeluaran_bahan for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Gudang', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);

drop policy if exists "K10 pemakaian bahan read per MATRIKS_IZIN" on public.pemakaian_bahan;
create policy "K10 pemakaian bahan read per MATRIKS_IZIN"
on public.pemakaian_bahan for select to authenticated
using (
    ((select public.current_peran()) in ('Produksi', 'QC', 'Gudang', 'Accounting', 'Manajemen')
        and public.is_session_current())
    or (created_by = (select auth.uid()) and public.is_session_current())
);
