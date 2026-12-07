-- ISSUE-04: dokumen ditandai diposting saat jurnalnya terbit.
--
-- Jurnal transaksi memakai id baris domain (faktur.id, pengiriman.id, ...),
-- sedangkan c010_daftar_setengah_posting membandingkan dengan dokumen.id.
-- Migrasi ini menambahkan tautan eksplisit jurnal -> dokumen dan menyalakan
-- diposting di transaksi yang sama dengan insert jurnal. Detektor kemudian
-- memakai tautan itu, bukan menebak dari sumber_id.
--
-- Jurnal lama tidak di-update karena trg_jurnal_immutable melarang perubahan.
-- Detektor memetakan jurnal lama lewat dokumen_untuk_jurnal().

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
        select case
                   when j.dokumen_id is not null then j.dokumen_id
                   when j.sumber_tipe = 'PEMBALIKAN' then null
                   else public.dokumen_untuk_jurnal(
                       j.sumber_tipe, j.sumber_id, j.jurnal_asal_id
                   )
               end
        into v_dokumen_id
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
        update public.dokumen d
        set diposting = true,
            diposting_at = coalesce(d.diposting_at, new.tanggal),
            updated_by = coalesce(new.created_by, d.updated_by),
            updated_at = now()
        where d.id = new.dokumen_id
          and not d.diposting
          and new.tanggal >= (d.periode::timestamp at time zone 'Asia/Jakarta')
          and new.tanggal < (
              (d.periode + interval '1 month')::timestamp
              at time zone 'Asia/Jakarta'
          );
    end if;
    return new;
end;
$$;

drop trigger if exists trg_jurnal_tandai_diposting on public.jurnal;
create trigger trg_jurnal_tandai_diposting
after insert on public.jurnal
for each row execute function public.trg_jurnal_tandai_diposting();

-- ---------------------------------------------------------------------------
-- Backfill hanya menyalakan dokumen yang punya jurnal; jurnal lama tidak
-- diubah. Dokumen yang sudah diposting dan tidak punya jurnal tetap dibiarkan
-- agar detektor dapat melaporkannya.
-- ---------------------------------------------------------------------------
update public.dokumen d
set diposting = true,
    diposting_at = coalesce(
        d.diposting_at,
        (
            select min(j.tanggal)
            from public.jurnal j
            where coalesce(
                j.dokumen_id,
                public.dokumen_untuk_jurnal(
                    j.sumber_tipe, j.sumber_id, j.jurnal_asal_id
                )
            ) = d.id
              and j.tanggal >= (
                  d.periode::timestamp at time zone 'Asia/Jakarta'
              )
              and j.tanggal < (
                  (d.periode + interval '1 month')::timestamp
                  at time zone 'Asia/Jakarta'
              )
        )
    )
where not d.diposting
  and exists (
      select 1
      from public.jurnal j
      where coalesce(
          j.dokumen_id,
          public.dokumen_untuk_jurnal(
              j.sumber_tipe, j.sumber_id, j.jurnal_asal_id
          )
      ) = d.id
        and j.tanggal >= (
            d.periode::timestamp at time zone 'Asia/Jakarta'
        )
        and j.tanggal < (
            (d.periode + interval '1 month')::timestamp
            at time zone 'Asia/Jakarta'
        )
  );

-- ---------------------------------------------------------------------------
-- Detektor setengah posting memakai tautan eksplisit dan jendela bulan
-- dokumen (D-68). Batas atas dihitung dari tanggal, bukan dari timestamptz
-- bergeser, agar 31 Desember tetap masuk Desember.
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
          where coalesce(
              j.dokumen_id,
              public.dokumen_untuk_jurnal(
                  j.sumber_tipe, j.sumber_id, j.jurnal_asal_id
              )
          ) = d.id
            and j.tanggal >= (
                make_date(p_tahun, p_bulan, 1)::timestamp
                at time zone 'Asia/Jakarta'
            )
            and j.tanggal < (
                (make_date(p_tahun, p_bulan, 1) + interval '1 month')::timestamp
                at time zone 'Asia/Jakarta'
            )
      )
    order by d.nomor;
$$;

-- ---------------------------------------------------------------------------
-- Pembatalan dokumen terposting hanya boleh bila jurnal pembalik sudah ada.
-- Tanpa ini, alur reverse-then-cancel yang sudah ada akan selalu ditolak.
-- ---------------------------------------------------------------------------
create or replace function public.catat_transisi_dokumen_internal(
    p_dokumen_id uuid,
    p_versi bigint,
    p_status_tujuan text,
    p_aksi text,
    p_aktor_id uuid,
    p_alasan text default null,
    p_level smallint default null,
    p_diposting boolean default false,
    p_snapshot jsonb default null,
    p_reset_approval boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor_id uuid := public.validasi_aktor_dokumen(p_aktor_id);
    v_dokumen public.dokumen;
    v_butuh_alasan boolean;
    v_snapshot jsonb;
    v_siklus integer;
    v_status_asal text;
    v_riwayat_id uuid;
begin
    select * into v_dokumen from public.dokumen where id = p_dokumen_id;
    if not found then
        raise exception 'Dokumen tidak ditemukan.';
    end if;

    if v_dokumen.versi <> p_versi then
        raise exception 'Dokumen ini sudah diproses oleh pengguna lain. Muat ulang untuk melihat status terbaru.';
    end if;

    if v_dokumen.diposting
       and p_aksi in ('BATAL', 'REVISI', 'REVISI_SELESAI')
       and not exists (
           select 1
           from public.jurnal j
           where j.sumber_tipe = 'PEMBALIKAN'
             and coalesce(
                 j.dokumen_id,
                 public.dokumen_untuk_jurnal(
                     j.sumber_tipe, j.sumber_id, j.jurnal_asal_id
                 )
             ) = v_dokumen.id
       ) then
        raise exception 'Dokumen sudah diposting. Batalkan lewat jurnal pembalik.';
    end if;

    select butuh_alasan into v_butuh_alasan
    from public.transisi_dokumen_sah
    where dari_status = v_dokumen.status
      and ke_status = p_status_tujuan
      and aksi = p_aksi;

    if not found then
        raise exception 'Status % tidak bisa diubah menjadi %.', v_dokumen.status, p_status_tujuan;
    end if;

    if v_butuh_alasan and (p_alasan is null or length(btrim(p_alasan)) = 0) then
        if p_aksi = 'BATAL' then
            raise exception 'Isi alasan untuk membatalkan dokumen.';
        elsif p_aksi = 'TOLAK' then
            raise exception 'Isi alasan untuk menolak dokumen.';
        else
            raise exception 'Isi alasan untuk tindakan ini.';
        end if;
    end if;

    if not exists (
        select 1 from public.jenis_dokumen_status
        where tipe = v_dokumen.tipe and status = p_status_tujuan
    ) then
        raise exception 'Status % tidak tersedia untuk jenis dokumen %.', p_status_tujuan, v_dokumen.tipe;
    end if;

    if p_snapshot is not null and jsonb_typeof(p_snapshot) <> 'array' then
        raise exception 'Snapshot approval tidak valid.';
    end if;

    v_status_asal := v_dokumen.status;
    v_siklus := v_dokumen.siklus_approval;
    v_snapshot := v_dokumen.approval_snapshot;
    if p_reset_approval then
        v_siklus := v_siklus + 1;
        v_snapshot := '[]'::jsonb;
    elsif p_snapshot is not null then
        v_snapshot := p_snapshot;
    end if;

    update public.dokumen set
        status = p_status_tujuan,
        versi = versi + 1,
        siklus_approval = v_siklus,
        approval_snapshot = v_snapshot,
        diposting = coalesce(diposting, false) or p_diposting,
        diposting_at = case
            when p_diposting then coalesce(diposting_at, now())
            else diposting_at
        end,
        updated_by = v_aktor_id,
        updated_at = now()
    where id = p_dokumen_id and versi = p_versi
    returning * into v_dokumen;

    if not found then
        raise exception 'Dokumen ini sudah diproses oleh pengguna lain. Muat ulang untuk melihat status terbaru.';
    end if;

    insert into public.riwayat_status (
        dokumen_id, tipe_dokumen, aksi, status_asal, status_tujuan,
        level, alasan, siklus_approval, actor_id, created_by, updated_by
    ) values (
        v_dokumen.id, v_dokumen.tipe, p_aksi, v_status_asal, p_status_tujuan,
        p_level, nullif(btrim(p_alasan), ''), v_siklus, v_aktor_id, v_aktor_id, v_aktor_id
    ) returning id into v_riwayat_id;

    return jsonb_build_object(
        'dokumen', public.dokumen_json(v_dokumen),
        'riwayat_id', v_riwayat_id
    );
end;
$$;
