-- ISSUE-04: dokumen ditandai diposting saat jurnalnya terbit.
--
-- Jurnal transaksi memakai id baris domain (faktur.id, pengiriman.id, ...),
-- sedangkan c010_daftar_setengah_posting membandingkan dengan dokumen.id.
-- Migrasi ini menambahkan tautan eksplisit jurnal -> dokumen dan menyalakan
-- diposting di transaksi yang sama dengan insert jurnal. Detektor kemudian
-- memakai tautan itu, bukan menebak dari sumber_id.

alter table public.jurnal
    add column if not exists dokumen_id uuid references public.dokumen (id);

create index if not exists idx_jurnal_dokumen
    on public.jurnal (dokumen_id, tanggal);

-- ---------------------------------------------------------------------------
-- Pemetaan sumber jurnal ke dokumen. Sebagian sumber sudah memakai dokumen.id
-- (pengadaan, produksi, payroll); sebagian memakai id baris domain.
-- ---------------------------------------------------------------------------
create or replace function public.dokumen_untuk_jurnal(
    p_sumber_tipe text,
    p_sumber_id uuid,
    p_jurnal_asal_id uuid
)
returns uuid
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
    v_dokumen_id uuid;
begin
    if p_sumber_tipe = 'PEMBALIKAN' and p_jurnal_asal_id is not null then
        select j.dokumen_id into v_dokumen_id
        from public.jurnal j
        where j.id = p_jurnal_asal_id;
        return v_dokumen_id;
    end if;

    -- Pengadaan, produksi, dan payroll sudah mengirim dokumen.id.
    select d.id into v_dokumen_id
    from public.dokumen d
    where d.id = p_sumber_id;
    if found then
        return v_dokumen_id;
    end if;

    case p_sumber_tipe
        when 'FAKTUR' then
            select f.dokumen_id into v_dokumen_id
            from public.faktur f where f.id = p_sumber_id;
        when 'PENGIRIMAN' then
            select p.dokumen_id into v_dokumen_id
            from public.pengiriman p where p.id = p_sumber_id;
        when 'PENERIMAAN' then
            select b.dokumen_id into v_dokumen_id
            from public.pembayaran b where b.id = p_sumber_id;
        when 'RETUR' then
            select r.dokumen_id into v_dokumen_id
            from public.retur_penjualan r where r.id = p_sumber_id;
        when 'HASIL_PRODUKSI' then
            -- wo_id adalah perintah_produksi.dokumen_id.
            select h.wo_id into v_dokumen_id
            from public.hasil_produksi h where h.id = p_sumber_id;
        else
            v_dokumen_id := null;
    end case;

    return v_dokumen_id;
end;
$$;

revoke all on function public.dokumen_untuk_jurnal(text, uuid, uuid)
from public, anon, authenticated;
grant execute on function public.dokumen_untuk_jurnal(text, uuid, uuid)
to service_role;

create or replace function public.trg_jurnal_isi_dokumen()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    if new.dokumen_id is null then
        new.dokumen_id := public.dokumen_untuk_jurnal(
            new.sumber_tipe,
            new.sumber_id,
            new.jurnal_asal_id
        );
    end if;
    return new;
end;
$$;

drop trigger if exists trg_jurnal_isi_dokumen on public.jurnal;
create trigger trg_jurnal_isi_dokumen
before insert on public.jurnal
for each row execute function public.trg_jurnal_isi_dokumen();

create or replace function public.trg_jurnal_tandai_diposting()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    if new.dokumen_id is not null then
        update public.dokumen
        set diposting = true,
            diposting_at = coalesce(diposting_at, new.tanggal),
            updated_by = coalesce(new.created_by, updated_by),
            updated_at = now()
        where id = new.dokumen_id
          and not diposting;
    end if;
    return new;
end;
$$;

drop trigger if exists trg_jurnal_tandai_diposting on public.jurnal;
create trigger trg_jurnal_tandai_diposting
after insert on public.jurnal
for each row execute function public.trg_jurnal_tandai_diposting();

-- ---------------------------------------------------------------------------
-- Backfill jurnal lama, lalu selaraskan flag dokumen dengan keberadaan jurnal.
-- ---------------------------------------------------------------------------
update public.jurnal j
set dokumen_id = public.dokumen_untuk_jurnal(
    j.sumber_tipe,
    j.sumber_id,
    j.jurnal_asal_id
)
where j.dokumen_id is null;

update public.dokumen d
set diposting = exists (
        select 1 from public.jurnal j where j.dokumen_id = d.id
    ),
    diposting_at = (
        select min(j.tanggal) from public.jurnal j where j.dokumen_id = d.id
    );

-- ---------------------------------------------------------------------------
-- Detektor setengah posting memakai tautan eksplisit.
-- ---------------------------------------------------------------------------
create or replace function public.c010_daftar_setengah_posting(
    p_tahun integer,
    p_bulan integer
)
returns table (nomor text, tipe text)
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
    select d.nomor, d.tipe
    from public.dokumen d
    where d.periode = make_date(p_tahun, p_bulan, 1)
      and d.diposting <> exists (
          select 1
          from public.jurnal j
          where j.dokumen_id = d.id
            and j.tanggal >= make_timestamptz(
                p_tahun, p_bulan, 1, 0, 0, 0, 'Asia/Jakarta'
            )
            and j.tanggal < make_timestamptz(
                p_tahun, p_bulan, 1, 0, 0, 0, 'Asia/Jakarta'
            ) + interval '1 month'
      )
    order by d.nomor;
$$;
