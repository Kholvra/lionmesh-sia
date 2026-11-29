-- GJ-007: jurnal akrual payroll saat disetujui, jurnal pembayaran per karyawan
-- saat dibayar, jurnal pembalik, dan laporan payroll yang membaca buku besar.
-- Nomor 0045 menunggu persetujuan tech lead (D-09). Semua jurnal lewat
-- post_journal() core ledger (D-07); modul tidak menulis tabel jurnal.
--   Akrual   : Dr tenaga_kerja_langsung / beban_gaji_admin; Kr utang_bpjs, utang_pph21, utang_gaji
--   Bayar    : Dr utang_gaji; Kr kas_bank (satu per transfer berhasil)
--   Selisih  : peran akun 603 (D-77), hanya bila debit dan kredit berbeda
--   DIPOSTING: akrual dan semua jurnal pembayaran selesai (D-60 a)
-- Akun utang_bpjs dan utang_pph21 ada di seed 0021 dengan nomor placeholder.

insert into public.jenis_sumber_jurnal (kode, nama, peran_berhak) values
    ('PAYROLL', 'Payroll disetujui', array['Direksi']),
    ('PEMBAYARAN_GAJI', 'Pembayaran gaji', array['Finance'])
on conflict (kode) do nothing;

-- ---------------------------------------------------------------------------
-- Penyusun jurnal akrual dari komponen draft (nilai sudah dibulatkan per komponen).

create or replace function public.gj007_susun_akrual(p_periode_gaji_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
declare
    v record;
    v_baris jsonb := '[]'::jsonb;
    v_debit numeric;
    v_kredit numeric;
    v_selisih numeric;
    -- D-77: akun 603 menampung selisih pembulatan semua siklus. Perannya di COA
    -- masih bernama selisih_harga_pembelian (seed PG-008).
    c_peran_selisih constant text := 'selisih_harga_pembelian';
begin
    with per as (
        select b.karyawan_id, kar.tipe,
               sum(case when k.jenis = 'tambah' then k.nilai else 0 end)
                 - sum(case when k.kode = 'POTONGAN_KETIDAKHADIRAN' then k.nilai else 0 end) as beban,
               sum(case when k.kode in ('BPJS_JHT', 'BPJS_JP', 'BPJS_KESEHATAN') then k.nilai else 0 end) as bpjs,
               sum(case when k.kode = 'PPH21' then k.nilai else 0 end) as pph,
               sum(case when k.jenis = 'tambah' then k.nilai else -k.nilai end) as neto
        from public.draft_payroll dp
        join public.baris_gaji b on b.draft_payroll_id = dp.id
        join public.komponen_gaji k on k.baris_gaji_id = b.id
        join public.karyawan kar on kar.id = b.karyawan_id
        where dp.periode_gaji_id = p_periode_gaji_id
        group by b.karyawan_id, kar.tipe
    )
    select coalesce(sum(beban) filter (where tipe = 'PRODUKSI'), 0) as beban_produksi,
           coalesce(sum(beban) filter (where tipe = 'NON_PRODUKSI'), 0) as beban_admin,
           coalesce(sum(bpjs), 0) as bpjs,
           coalesce(sum(pph), 0) as pph,
           coalesce(sum(neto), 0) as neto
    into v
    from per;

    v_debit := v.beban_produksi + v.beban_admin;
    v_kredit := v.bpjs + v.pph + v.neto;
    v_selisih := v_kredit - v_debit;

    if v.beban_produksi > 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', 'tenaga_kerja_langsung', 'debit', v.beban_produksi, 'kredit', 0);
    end if;
    if v.beban_admin > 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', 'beban_gaji_admin', 'debit', v.beban_admin, 'kredit', 0);
    end if;
    if v.bpjs > 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', 'utang_bpjs', 'debit', 0, 'kredit', v.bpjs);
    end if;
    if v.pph > 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', 'utang_pph21', 'debit', 0, 'kredit', v.pph);
    end if;
    if v.neto > 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', 'utang_gaji', 'debit', 0, 'kredit', v.neto);
    end if;
    -- D-51(b): sisa pembulatan masuk akun selisih agar jurnal balance (AC-15).
    if v_selisih > 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', c_peran_selisih, 'debit', v_selisih, 'kredit', 0);
    elsif v_selisih < 0 then
        v_baris := v_baris || jsonb_build_object('akun_peran', c_peran_selisih, 'debit', 0, 'kredit', -v_selisih);
    end if;
    return v_baris;
end;
$$;

-- AC-01, AC-06: satu jurnal akrual per payroll, dalam transaksi persetujuan.
create or replace function public.gj007_posting_akrual(p_periode_gaji_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_nomor text;
    v_ada record;
    v_baris jsonb;
    v_hasil jsonb;
begin
    select d.nomor into v_nomor
    from public.periode_gaji p join public.dokumen d on d.id = p.dokumen_id
    where p.id = p_periode_gaji_id;
    if v_nomor is null then
        raise exception 'Periode tidak ditemukan.';
    end if;

    select id, sumber_nomor into v_ada from public.jurnal
    where sumber_tipe = 'PAYROLL' and sumber_id = p_periode_gaji_id and jurnal_asal_id is null;
    if found then
        raise exception 'Jurnal akrual untuk payroll % sudah ada (%).', v_nomor, v_ada.sumber_nomor;
    end if;

    v_baris := public.gj007_susun_akrual(p_periode_gaji_id);
    if jsonb_array_length(v_baris) < 2 then
        raise exception 'Payroll % tidak memuat nilai yang bisa dijurnal.', v_nomor;
    end if;

    v_hasil := public.post_journal(now(), 'PAYROLL', p_periode_gaji_id, v_nomor, 'Payroll disetujui Direksi', v_baris);
    return (v_hasil ->> 'jurnal_id')::uuid;
end;
$$;

-- AC-11, AC-12, AC-13: satu jurnal per percobaan transfer yang berhasil.
create or replace function public.gj007_posting_pembayaran(p_percobaan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
    v_ada record;
    v_hasil jsonb;
begin
    select pc.id, pc.status, t.nominal, t.periode_gaji_id, k.nik, k.nama, d.nomor
    into v
    from public.percobaan_transfer_gaji pc
    join public.transfer_gaji t on t.id = pc.transfer_gaji_id
    join public.karyawan k on k.id = t.karyawan_id
    join public.periode_gaji p on p.id = t.periode_gaji_id
    join public.dokumen d on d.id = p.dokumen_id
    where pc.id = p_percobaan_id;
    if not found or v.status <> 'DIBAYAR' then
        raise exception 'Jurnal pembayaran hanya untuk transfer berstatus DIBAYAR.';
    end if;

    select id, sumber_nomor into v_ada from public.jurnal
    where sumber_tipe = 'PEMBAYARAN_GAJI' and sumber_id = p_percobaan_id and jurnal_asal_id is null;
    if found then
        raise exception 'Pembayaran ini sudah dijurnal (%).', v_ada.sumber_nomor;
    end if;
    if v.nominal <= 0 then
        return null;                                   -- gaji bersih nol tidak punya jurnal kas
    end if;

    v_hasil := public.post_journal(
        now(), 'PEMBAYARAN_GAJI', p_percobaan_id, v.nomor || '/' || v.nik,
        'Transfer ' || v.nama || ' berhasil',
        jsonb_build_array(
            jsonb_build_object('akun_peran', 'utang_gaji', 'debit', v.nominal, 'kredit', 0),
            jsonb_build_object('akun_peran', 'kas_bank', 'debit', 0, 'kredit', v.nominal)
        )
    );
    return (v_hasil ->> 'jurnal_id')::uuid;
end;
$$;

-- D-60(a): DIPOSTING bila akrual ada dan setiap transfer berhasil sudah dijurnal.
create or replace function public.gj007_selesaikan_posting(p_periode_gaji_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
begin
    select d.id, d.status, d.versi into v
    from public.periode_gaji p join public.dokumen d on d.id = p.dokumen_id
    where p.id = p_periode_gaji_id;
    if v.status is distinct from 'DIBAYAR' then
        return;
    end if;
    if not exists (
        select 1 from public.jurnal
        where sumber_tipe = 'PAYROLL' and sumber_id = p_periode_gaji_id and jurnal_asal_id is null
    ) then
        return;
    end if;
    if exists (
        select 1
        from public.transfer_gaji t
        join public.percobaan_transfer_gaji pc on pc.transfer_gaji_id = t.id and pc.status = 'DIBAYAR'
        where t.periode_gaji_id = p_periode_gaji_id and t.status = 'DIBAYAR' and t.nominal > 0
          and not exists (
              select 1 from public.jurnal j
              where j.sumber_tipe = 'PEMBAYARAN_GAJI' and j.sumber_id = pc.id and j.jurnal_asal_id is null
          )
    ) then
        return;
    end if;
    perform public.pindah_status_dokumen(
        v.id, v.versi, 'DIPOSTING', 'POSTING', auth.uid(),
        'Jurnal akrual dan seluruh jurnal pembayaran diposting', true
    );
end;
$$;

-- Fungsi dari 0020 dan 0021 diganti: persetujuan dan pembayaran kini membuat jurnal.

create or replace function public.setujui_payroll(p_periode_gaji_id uuid, p_catatan text default null)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
begin
    perform public.gj_assert_peran('Direksi');
    select * into v from public.gj005_siapkan(p_periode_gaji_id, 'DIPERIKSA');
    -- D-60(d), J-07: yang diperiksa adalah periode akuntansi tempat jurnal akrual
    -- dibuat, yaitu bulan persetujuan; post_journal menolak lagi sebagai pengaman.
    if exists (
        select 1 from public.periode_akuntansi
        where tahun = extract(year from (now() at time zone 'Asia/Jakarta'))::int
          and bulan = extract(month from (now() at time zone 'Asia/Jakarta'))::int
          and status = 'kunci'
    ) then
        raise exception 'Persetujuan ditolak: periode akuntansi % sudah ditutup.', to_char(now() at time zone 'Asia/Jakarta', 'MM/YYYY');
    end if;
    -- setujui_dokumen memeriksa peran per level dan mengunci pada level terakhir.
    perform public.setujui_dokumen(
        v.dokumen_id, v.versi, auth.uid(),
        coalesce(nullif(btrim(p_catatan), ''), 'Disetujui dan dikunci')
    );
    -- GJ-007 AC-01: jurnal akrual dalam transaksi yang sama dengan persetujuan (D-43, D-49).
    perform public.gj007_posting_akrual(p_periode_gaji_id);
end;
$$;

create or replace function public.kirim_batch_gaji(
    p_periode_gaji_id uuid,
    p_bukti_path text,
    p_bukti_nama text,
    p_bukti_tipe text,
    p_bukti_ukuran integer,
    p_hasil jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_batch uuid;
    v_hasil jsonb;
    v_karyawan uuid;
    v_transfer uuid;
    v_neto numeric;
    v_rek record;
    v_percobaan uuid;
begin
    perform public.gj006_siapkan_bayar(p_periode_gaji_id);
    if p_bukti_path is null or length(btrim(p_bukti_path)) = 0 then
        raise exception 'Bukti transfer wajib diunggah.';
    end if;
    if jsonb_typeof(p_hasil) <> 'array' or jsonb_array_length(p_hasil) = 0 then
        raise exception 'Tidak ada karyawan yang bisa masuk batch.';
    end if;

    insert into public.batch_transfer_gaji (
        periode_gaji_id, bukti_path, bukti_nama, bukti_tipe, bukti_ukuran, ulang, jumlah_karyawan, created_by
    ) values (
        p_periode_gaji_id, p_bukti_path, p_bukti_nama, p_bukti_tipe, p_bukti_ukuran, false, jsonb_array_length(p_hasil), auth.uid()
    ) returning id into v_batch;

    for v_hasil in select * from jsonb_array_elements(p_hasil) loop
        v_karyawan := (v_hasil ->> 'karyawan_id')::uuid;
        if v_hasil ->> 'status' not in ('DIBAYAR', 'GAGAL_TRANSFER') then
            raise exception 'Hasil transfer tidak valid.';
        end if;
        if exists (select 1 from public.transfer_gaji where periode_gaji_id = p_periode_gaji_id and karyawan_id = v_karyawan) then
            raise exception 'Karyawan ini sudah masuk batch; pembayaran kedua ditolak.' using errcode = '23505';
        end if;
        select rekening_nama_bank, rekening_nomor, rekening_nama_pemilik, nama into v_rek from public.karyawan where id = v_karyawan;
        if v_rek.rekening_nama_bank is null or btrim(v_rek.rekening_nama_bank) = ''
            or v_rek.rekening_nomor !~ '^[0-9]+$' or btrim(v_rek.rekening_nama_pemilik) = '' then
            raise exception 'Rekening % tidak lengkap; pembayarannya ditunda.', v_rek.nama;
        end if;
        v_neto := public.gj006_neto(p_periode_gaji_id, v_karyawan);
        if v_neto is null then
            raise exception 'Karyawan tidak ada di draft payroll periode ini.';
        end if;

        insert into public.transfer_gaji (periode_gaji_id, karyawan_id, nominal, status, created_by, updated_by)
        values (p_periode_gaji_id, v_karyawan, v_neto, v_hasil ->> 'status', auth.uid(), auth.uid())
        returning id into v_transfer;
        insert into public.percobaan_transfer_gaji (transfer_gaji_id, batch_id, status, referensi, actor_id)
        values (v_transfer, v_batch, v_hasil ->> 'status', nullif(btrim(v_hasil ->> 'referensi'), ''), auth.uid())
        returning id into v_percobaan;

        -- GJ-007: setiap transfer berhasil langsung dijurnal (D-49).
        if v_hasil ->> 'status' = 'DIBAYAR' then
            perform public.gj007_posting_pembayaran(v_percobaan);
        end if;
    end loop;

    perform public.gj006_perbarui_status(p_periode_gaji_id);
    perform public.gj007_selesaikan_posting(p_periode_gaji_id);
    return v_batch;
end;
$$;

create or replace function public.ulang_transfer_gaji(
    p_periode_gaji_id uuid,
    p_karyawan_id uuid,
    p_status text,
    p_referensi text,
    p_alasan text,
    p_bukti_path text,
    p_bukti_nama text,
    p_bukti_tipe text,
    p_bukti_ukuran integer
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_transfer record;
    v_batch uuid;
    v_percobaan uuid;
begin
    perform public.gj006_siapkan_bayar(p_periode_gaji_id);
    if p_alasan is null or length(btrim(p_alasan)) = 0 then
        raise exception 'Alasan percobaan ulang wajib diisi.';
    end if;
    if p_bukti_path is null or length(btrim(p_bukti_path)) = 0 then
        raise exception 'Bukti transfer wajib diunggah.';
    end if;
    if p_status not in ('DIBAYAR', 'GAGAL_TRANSFER') then
        raise exception 'Pilih hasil transfer.';
    end if;
    select * into v_transfer from public.transfer_gaji
    where periode_gaji_id = p_periode_gaji_id and karyawan_id = p_karyawan_id
    for update;
    if not found then
        raise exception 'Karyawan ini belum masuk batch.';
    end if;
    if v_transfer.status = 'DIBAYAR' then
        raise exception 'Karyawan ini sudah dibayar; pembayaran kedua ditolak.';
    end if;

    insert into public.batch_transfer_gaji (
        periode_gaji_id, bukti_path, bukti_nama, bukti_tipe, bukti_ukuran, ulang, jumlah_karyawan, created_by
    ) values (
        p_periode_gaji_id, p_bukti_path, p_bukti_nama, p_bukti_tipe, p_bukti_ukuran, true, 1, auth.uid()
    ) returning id into v_batch;
    update public.transfer_gaji set status = p_status, updated_by = auth.uid(), updated_at = now() where id = v_transfer.id;
    insert into public.percobaan_transfer_gaji (transfer_gaji_id, batch_id, status, referensi, alasan, actor_id)
    values (v_transfer.id, v_batch, p_status, nullif(btrim(p_referensi), ''), btrim(p_alasan), auth.uid())
    returning id into v_percobaan;

    -- GJ-007: percobaan ulang yang berhasil juga dijurnal.
    if p_status = 'DIBAYAR' then
        perform public.gj007_posting_pembayaran(v_percobaan);
    end if;

    perform public.gj006_perbarui_status(p_periode_gaji_id);
    perform public.gj007_selesaikan_posting(p_periode_gaji_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- AC-09: koreksi hanya lewat jurnal pembalik (Accounting). Jurnal asli tidak berubah.

create or replace function public.balik_jurnal_payroll(p_jurnal_id uuid, p_alasan text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
    v_hasil jsonb;
begin
    perform public.gj_assert_peran('Accounting');
    if p_alasan is null or length(btrim(p_alasan)) = 0 then
        raise exception 'Alasan jurnal pembalik wajib diisi.';
    end if;
    select id, sumber_tipe, sumber_nomor, jurnal_asal_id into v from public.jurnal where id = p_jurnal_id;
    if not found or v.sumber_tipe not in ('PAYROLL', 'PEMBAYARAN_GAJI') or v.jurnal_asal_id is not null then
        raise exception 'Hanya jurnal akrual atau pembayaran gaji yang bisa dibalik di sini.';
    end if;
    v_hasil := public.reverse_journal(
        p_jurnal_id, now(), p_jurnal_id, 'BALIK/' || v.sumber_nomor,
        'Dibalik: ' || btrim(p_alasan), auth.uid()
    );
    return (v_hasil ->> 'jurnal_id')::uuid;
end;
$$;

-- ---------------------------------------------------------------------------
-- View baca. Laporan membaca buku besar (D-43); rincian per departemen dan per
-- karyawan datang dari draft yang disetujui, karena jurnal tidak membawa dimensi itu.

create or replace view public.jurnal_payroll_baris
with (security_barrier = true)
as
with sumber as (
    select j.id, j.tanggal, j.sumber_tipe, j.sumber_nomor, j.sumber_pemicu, j.jurnal_asal_id,
           case j.sumber_tipe
               when 'PAYROLL' then j.sumber_id
               when 'PEMBAYARAN_GAJI' then (
                   select t.periode_gaji_id from public.percobaan_transfer_gaji pc
                   join public.transfer_gaji t on t.id = pc.transfer_gaji_id where pc.id = j.sumber_id)
           end as periode_asal
    from public.jurnal j
    where j.sumber_tipe in ('PAYROLL', 'PEMBAYARAN_GAJI')
)
select s.id as jurnal_id, s.periode_asal as periode_gaji_id, s.tanggal, s.sumber_tipe as jenis,
       s.sumber_nomor, s.sumber_pemicu, s.jurnal_asal_id, null::uuid as dibalik_oleh_id,
       a.nomor as akun_nomor, a.nama as akun_nama, a.peran as akun_peran,
       d.debit::text as debit, d.kredit::text as kredit, d.id as urut
from sumber s
join public.detail_jurnal d on d.jurnal_id = s.id
join public.akun a on a.id = d.akun_id
where public.current_peran() = 'Accounting'
union all
select pb.id, s.periode_asal, pb.tanggal, 'PEMBALIKAN', pb.sumber_nomor, pb.sumber_pemicu, pb.jurnal_asal_id, null::uuid,
       a.nomor, a.nama, a.peran, d.debit::text, d.kredit::text, d.id
from public.jurnal pb
join sumber s on s.id = pb.jurnal_asal_id
join public.detail_jurnal d on d.jurnal_id = pb.id
join public.akun a on a.id = d.akun_id
where pb.sumber_tipe = 'PEMBALIKAN' and public.current_peran() = 'Accounting';

-- Total per akun peran dari buku besar untuk satu periode payroll, termasuk pembalik.
create or replace view public.laporan_payroll_ledger
with (security_barrier = true)
as
with jr as (
    select j.id, j.sumber_tipe,
           case j.sumber_tipe
               when 'PAYROLL' then j.sumber_id
               when 'PEMBAYARAN_GAJI' then (
                   select t.periode_gaji_id from public.percobaan_transfer_gaji pc
                   join public.transfer_gaji t on t.id = pc.transfer_gaji_id where pc.id = j.sumber_id)
           end as periode_asal
    from public.jurnal j
    where j.sumber_tipe in ('PAYROLL', 'PEMBAYARAN_GAJI')
    union all
    select pb.id, 'PEMBALIKAN', x.periode_asal
    from public.jurnal pb
    join (select j2.id,
                 case j2.sumber_tipe
                     when 'PAYROLL' then j2.sumber_id
                     when 'PEMBAYARAN_GAJI' then (
                         select t.periode_gaji_id from public.percobaan_transfer_gaji pc
                         join public.transfer_gaji t on t.id = pc.transfer_gaji_id where pc.id = j2.sumber_id)
                 end as periode_asal
          from public.jurnal j2 where j2.sumber_tipe in ('PAYROLL', 'PEMBAYARAN_GAJI')) x on x.id = pb.jurnal_asal_id
    where pb.sumber_tipe = 'PEMBALIKAN'
)
select jr.periode_asal as periode_gaji_id, a.peran as akun_peran, a.nomor as akun_nomor, a.nama as akun_nama,
       sum(d.debit)::text as debit, sum(d.kredit)::text as kredit,
       sum(case when jr.sumber_tipe = 'PAYROLL' then d.debit else 0 end)::text as debit_akrual,
       sum(case when jr.sumber_tipe = 'PAYROLL' then d.kredit else 0 end)::text as kredit_akrual
from jr
join public.detail_jurnal d on d.jurnal_id = jr.id
join public.akun a on a.id = d.akun_id
where public.current_peran() in ('HR', 'Accounting', 'Direksi')
group by jr.periode_asal, a.peran, a.nomor, a.nama;

-- AC-16: saldo kewajiban terbuka di buku besar (penyetoran BPJS dan PPh 21 di luar cakupan, D-60 b).
create or replace view public.saldo_kewajiban_payroll
with (security_barrier = true)
as
select a.peran as akun_peran, a.nomor as akun_nomor, a.nama as akun_nama,
       (coalesce(sum(d.kredit), 0) - coalesce(sum(d.debit), 0))::text as saldo
from public.akun a
left join public.detail_jurnal d on d.akun_id = a.id
where a.peran in ('utang_bpjs', 'utang_pph21', 'utang_gaji')
  and public.current_peran() in ('HR', 'Accounting', 'Direksi')
group by a.peran, a.nomor, a.nama;

-- Rincian per departemen dan tipe (HR, Accounting, Direksi): agregat tanpa data pribadi.
create or replace view public.laporan_payroll_departemen
with (security_barrier = true)
as
select dp.periode_gaji_id, b.departemen, kar.tipe, count(distinct b.id)::int as jumlah_karyawan,
       coalesce(sum(k.nilai) filter (where k.jenis = 'tambah'), 0)::text as bruto,
       coalesce(sum(k.nilai) filter (where k.jenis = 'kurang'), 0)::text as potongan,
       coalesce(sum(case when k.jenis = 'tambah' then k.nilai else -k.nilai end), 0)::text as neto,
       (coalesce(sum(k.nilai) filter (where k.jenis = 'tambah'), 0)
          - coalesce(sum(k.nilai) filter (where k.kode = 'POTONGAN_KETIDAKHADIRAN'), 0))::text as beban
from public.draft_payroll dp
join public.periode_gaji p on p.id = dp.periode_gaji_id
join public.dokumen dk on dk.id = p.dokumen_id and dk.status in ('DISETUJUI', 'DIBAYAR', 'GAGAL_TRANSFER', 'DIPOSTING')
join public.baris_gaji b on b.draft_payroll_id = dp.id
join public.karyawan kar on kar.id = b.karyawan_id
join public.komponen_gaji k on k.baris_gaji_id = b.id
where public.current_peran() in ('HR', 'Accounting', 'Direksi')
group by dp.periode_gaji_id, b.departemen, kar.tipe;

-- Rincian per karyawan (HR dan Accounting saja).
create or replace view public.laporan_payroll_karyawan
with (security_barrier = true)
as
select dp.periode_gaji_id, b.karyawan_id, b.nama, b.nik, b.departemen, kar.tipe,
       coalesce(sum(k.nilai) filter (where k.jenis = 'tambah'), 0)::text as bruto,
       coalesce(sum(k.nilai) filter (where k.jenis = 'kurang'), 0)::text as potongan,
       coalesce(sum(case when k.jenis = 'tambah' then k.nilai else -k.nilai end), 0)::text as neto
from public.draft_payroll dp
join public.periode_gaji p on p.id = dp.periode_gaji_id
join public.dokumen dk on dk.id = p.dokumen_id and dk.status in ('DISETUJUI', 'DIBAYAR', 'GAGAL_TRANSFER', 'DIPOSTING')
join public.baris_gaji b on b.draft_payroll_id = dp.id
join public.karyawan kar on kar.id = b.karyawan_id
join public.komponen_gaji k on k.baris_gaji_id = b.id
where public.current_peran() in ('HR', 'Accounting')
group by dp.periode_gaji_id, b.karyawan_id, b.nama, b.nik, b.departemen, kar.tipe;

revoke all on public.jurnal_payroll_baris, public.laporan_payroll_ledger, public.saldo_kewajiban_payroll,
    public.laporan_payroll_departemen, public.laporan_payroll_karyawan from public, anon;
grant select on public.jurnal_payroll_baris, public.laporan_payroll_ledger, public.saldo_kewajiban_payroll,
    public.laporan_payroll_departemen, public.laporan_payroll_karyawan to authenticated;

revoke all on function public.gj007_susun_akrual(uuid) from public, anon, authenticated;
revoke all on function public.gj007_posting_akrual(uuid) from public, anon, authenticated;
revoke all on function public.gj007_posting_pembayaran(uuid) from public, anon, authenticated;
revoke all on function public.gj007_selesaikan_posting(uuid) from public, anon, authenticated;
revoke all on function public.balik_jurnal_payroll(uuid, text) from public, anon;
grant execute on function public.balik_jurnal_payroll(uuid, text) to authenticated;
