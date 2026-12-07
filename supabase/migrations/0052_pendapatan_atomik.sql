-- ISSUE-03: alur Pendapatan atomik per aksi.
--
-- Kirim barang, terbitkan faktur, dan verifikasi pembayaran sebelumnya menulis
-- stok, jurnal, status, dan piutang lewat beberapa round-trip TypeScript.
-- Fungsi di bawah ini menjalankan seluruh tulisan dalam satu transaksi database:
-- bila satu langkah gagal, tidak ada mutasi, jurnal, atau status yang tersisa.

-- ---------------------------------------------------------------------------
-- Helper: lepas alokasi stok untuk qty yang dikirim.
-- Memindahkan logika lepasAlokasiItemSebagian dari TypeScript ke database agar
-- ikut rollback bersama mutasi dan jurnal.
-- ---------------------------------------------------------------------------
create or replace function public.lepas_alokasi_item(
    p_pesanan_item_id uuid,
    p_gudang_id uuid,
    p_qty numeric,
    p_aktor_id uuid
)
returns numeric
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_sisa numeric(18, 4) := p_qty;
    v_total numeric(18, 4) := 0;
    v_baris record;
    v_sisa_teralokasi numeric(18, 4);
begin
    if p_qty is null or p_qty <= 0 then
        return 0;
    end if;

    for v_baris in
        select id, pesanan_id, produk_id, qty
        from public.alokasi_stok
        where pesanan_item_id = p_pesanan_item_id
          and gudang_id = p_gudang_id
          and status = 'teralokasi'
        order by created_at, id
        for update
    loop
        exit when v_sisa <= 0;

        if v_baris.qty <= v_sisa + 0.0001 then
            update public.alokasi_stok
            set status = 'dilepas',
                updated_by = p_aktor_id,
                updated_at = now()
            where id = v_baris.id;

            v_sisa := round(v_sisa - v_baris.qty, 4);
            v_total := v_total + v_baris.qty;
        else
            v_sisa_teralokasi := round(v_baris.qty - v_sisa, 4);

            update public.alokasi_stok
            set qty = v_sisa_teralokasi,
                updated_by = p_aktor_id,
                updated_at = now()
            where id = v_baris.id;

            insert into public.alokasi_stok (
                pesanan_id, pesanan_item_id, produk_id, gudang_id, qty,
                status, created_by, updated_by
            ) values (
                v_baris.pesanan_id, p_pesanan_item_id, v_baris.produk_id,
                p_gudang_id, v_sisa, 'dilepas', p_aktor_id, p_aktor_id
            );

            v_total := v_total + v_sisa;
            v_sisa := 0;
        end if;
    end loop;

    return v_total;
end;
$$;

revoke all on function public.lepas_alokasi_item(uuid, uuid, numeric, uuid)
from public, anon, authenticated;
grant execute on function public.lepas_alokasi_item(uuid, uuid, numeric, uuid)
to service_role;

-- ---------------------------------------------------------------------------
-- Kirim pengiriman: status, mutasi stok, saldo, alokasi, jurnal HPP, dan
-- status dokumen/pesanan dalam satu transaksi.
-- ---------------------------------------------------------------------------
create or replace function public.kirim_pengiriman(
    p_pengiriman_id uuid,
    p_aktor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_kirim public.pengiriman;
    v_item record;
    v_mutasi jsonb;
    v_total_hpp numeric(18, 2) := 0;
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_dok public.dokumen;
    v_pes public.pesanan;
    v_pes_dok public.dokumen;
    v_semua_terkirim boolean := true;
    v_terkirim numeric(18, 4);
    v_status_pesanan text;
begin
    if p_aktor_id is null then
        raise exception 'Aktor wajib diisi.';
    end if;

    select * into v_kirim
    from public.pengiriman
    where id = p_pengiriman_id
    for update;

    if not found then
        raise exception 'Pengiriman tidak ditemukan.';
    end if;
    if v_kirim.status <> 'DRAFT' then
        raise exception 'Pengiriman sudah diproses. Muat ulang halaman.';
    end if;

    for v_item in
        select *
        from public.pengiriman_item
        where pengiriman_id = p_pengiriman_id
        order by produk_id, gudang_id, id
    loop
        v_mutasi := public.catat_mutasi_stok(
            v_item.produk_id,
            v_item.gudang_id,
            v_kirim.tanggal_pengiriman::timestamptz,
            'KELUAR',
            v_item.qty,
            null,
            'PENGIRIMAN',
            p_pengiriman_id,
            null,
            p_aktor_id
        );

        v_total_hpp := round(
            v_total_hpp + (v_mutasi ->> 'nilai')::numeric,
            2
        );

        perform public.lepas_alokasi_item(
            v_item.pesanan_item_id,
            v_item.gudang_id,
            v_item.qty,
            p_aktor_id
        );
    end loop;

    if v_total_hpp > 0 then
        v_jurnal := public.post_journal(
            v_kirim.tanggal_pengiriman::timestamptz,
            'PENGIRIMAN',
            p_pengiriman_id,
            v_kirim.nomor,
            'KIRIM_PENGIRIMAN',
            jsonb_build_array(
                jsonb_build_object(
                    'akun_peran', 'hpp',
                    'debit', v_total_hpp::text,
                    'kredit', '0.00'
                ),
                jsonb_build_object(
                    'akun_peran', 'persediaan_barang_jadi',
                    'debit', '0.00',
                    'kredit', v_total_hpp::text
                )
            ),
            'IDR',
            p_aktor_id,
            null
        );
        v_jurnal_id := (v_jurnal ->> 'jurnal_id')::uuid;
    end if;

    update public.pengiriman
    set status = 'DIKIRIM',
        jurnal_hpp_id = v_jurnal_id,
        updated_by = p_aktor_id,
        updated_at = now()
    where id = p_pengiriman_id;

    if v_kirim.dokumen_id is not null then
        select * into v_dok
        from public.dokumen
        where id = v_kirim.dokumen_id
        for update;

        perform public.pindah_status_dokumen(
            v_dok.id, v_dok.versi, 'DIKIRIM', 'KIRIM',
            p_aktor_id, null, false, null
        );
    end if;

    select * into v_pes
    from public.pesanan
    where id = v_kirim.pesanan_id
    for update;

    if found then
        for v_item in
            select id, qty
            from public.pesanan_item
            where pesanan_id = v_pes.id
        loop
            select coalesce(sum(pi.qty), 0)
            into v_terkirim
            from public.pengiriman_item pi
            join public.pengiriman p on p.id = pi.pengiriman_id
            where pi.pesanan_item_id = v_item.id
              and p.status in ('DIKIRIM', 'DITERIMA');

            if v_terkirim + 0.0001 < v_item.qty then
                v_semua_terkirim := false;
                exit;
            end if;
        end loop;

        v_status_pesanan := case
            when v_semua_terkirim then 'TERKIRIM'
            else 'TERKIRIM_SEBAGIAN'
        end;

        if v_pes.status <> v_status_pesanan and v_pes.dokumen_id is not null then
            select * into v_pes_dok
            from public.dokumen
            where id = v_pes.dokumen_id
            for update;

            perform public.pindah_status_dokumen(
                v_pes_dok.id, v_pes_dok.versi, v_status_pesanan, 'KIRIM',
                p_aktor_id, null, false, null
            );

            update public.pesanan
            set status = v_status_pesanan,
                updated_by = p_aktor_id
            where id = v_pes.id;
        end if;
    end if;

    return jsonb_build_object(
        'status', 'DIKIRIM',
        'jurnal_id', v_jurnal_id,
        'total_hpp', v_total_hpp::text,
        'pesanan_status', v_status_pesanan
    );
end;
$$;

revoke all on function public.kirim_pengiriman(uuid, uuid)
from public, anon, authenticated;
grant execute on function public.kirim_pengiriman(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Terbitkan faktur: jurnal piutang/penjualan/PPN, status dokumen, sisa
-- piutang, dan status pesanan dalam satu transaksi.
-- ---------------------------------------------------------------------------
create or replace function public.terbitkan_faktur(
    p_faktur_id uuid,
    p_nomor_faktur_pajak text,
    p_aktor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_faktur public.faktur;
    v_dok public.dokumen;
    v_pes public.pesanan;
    v_pes_dok public.dokumen;
    v_sj record;
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_baris jsonb;
    v_semua_faktur boolean := true;
begin
    if p_aktor_id is null then
        raise exception 'Aktor wajib diisi.';
    end if;
    if p_nomor_faktur_pajak is null or length(btrim(p_nomor_faktur_pajak)) = 0 then
        raise exception 'Nomor faktur pajak wajib diisi sebelum faktur diterbitkan.';
    end if;

    select * into v_faktur
    from public.faktur
    where id = p_faktur_id
    for update;

    if not found then
        raise exception 'Faktur tidak ditemukan.';
    end if;
    if v_faktur.status <> 'DRAFT' then
        raise exception 'Faktur ini sudah diproses dan tidak berstatus DRAFT.';
    end if;

    v_baris := jsonb_build_array(
        jsonb_build_object(
            'akun_peran', 'piutang_usaha',
            'debit', v_faktur.total::text,
            'kredit', '0.00'
        ),
        jsonb_build_object(
            'akun_peran', 'penjualan',
            'debit', '0.00',
            'kredit', v_faktur.dpp::text
        )
    );

    if v_faktur.ppn > 0 then
        v_baris := v_baris || jsonb_build_array(
            jsonb_build_object(
                'akun_peran', 'ppn_keluaran',
                'debit', '0.00',
                'kredit', v_faktur.ppn::text
            )
        );
    end if;

    v_jurnal := public.post_journal(
        v_faktur.tanggal_faktur::timestamptz,
        'FAKTUR',
        p_faktur_id,
        v_faktur.nomor,
        'TERBITKAN_FAKTUR',
        v_baris,
        'IDR',
        p_aktor_id,
        null
    );
    v_jurnal_id := (v_jurnal ->> 'jurnal_id')::uuid;

    if v_faktur.dokumen_id is not null then
        select * into v_dok
        from public.dokumen
        where id = v_faktur.dokumen_id
        for update;

        perform public.pindah_status_dokumen(
            v_dok.id, v_dok.versi, 'DITERBITKAN', 'TERBITKAN',
            p_aktor_id, null, false, null
        );
    end if;

    update public.faktur
    set status = 'DITERBITKAN',
        nomor_faktur_pajak = btrim(p_nomor_faktur_pajak),
        sisa_piutang = total,
        jurnal_id = v_jurnal_id,
        updated_by = p_aktor_id,
        updated_at = now()
    where id = p_faktur_id;

    select * into v_pes
    from public.pesanan
    where id = v_faktur.pesanan_id
    for update;

    if found and v_pes.status = 'TERKIRIM' then
        for v_sj in
            select id
            from public.pengiriman
            where pesanan_id = v_pes.id
              and status in ('DIKIRIM', 'DITERIMA')
        loop
            if not exists (
                select 1
                from public.faktur f
                where f.pengiriman_id = v_sj.id
                  and f.status in ('DITERBITKAN', 'SEBAGIAN_LUNAS', 'LUNAS')
            ) then
                v_semua_faktur := false;
                exit;
            end if;
        end loop;

        if v_semua_faktur and v_pes.dokumen_id is not null then
            select * into v_pes_dok
            from public.dokumen
            where id = v_pes.dokumen_id
            for update;

            perform public.pindah_status_dokumen(
                v_pes_dok.id, v_pes_dok.versi, 'DIFAKTURKAN', 'FAKTURKAN',
                p_aktor_id, null, false, null
            );

            update public.pesanan
            set status = 'DIFAKTURKAN',
                updated_by = p_aktor_id
            where id = v_pes.id;
        end if;
    end if;

    return jsonb_build_object(
        'status', 'DITERBITKAN',
        'jurnal_id', v_jurnal_id,
        'sisa_piutang', v_faktur.total::text
    );
end;
$$;

revoke all on function public.terbitkan_faktur(uuid, text, uuid)
from public, anon, authenticated;
grant execute on function public.terbitkan_faktur(uuid, text, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Verifikasi pembayaran: jurnal kas, alokasi FIFO, sisa piutang, status
-- faktur/pesanan, dan status BKM dalam satu transaksi.
-- ---------------------------------------------------------------------------
create or replace function public.verifikasi_pembayaran(
    p_pembayaran_id uuid,
    p_aktor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_bayar public.pembayaran;
    v_faktur record;
    v_pes record;
    v_dok public.dokumen;
    v_pes_dok public.dokumen;
    v_sisa numeric(18, 2);
    v_alokasi numeric(18, 2);
    v_total_alokasi numeric(18, 2) := 0;
    v_status_baru text;
    v_baris jsonb;
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_alokasi_json jsonb := '[]'::jsonb;
begin
    if p_aktor_id is null then
        raise exception 'Aktor wajib diisi.';
    end if;

    select * into v_bayar
    from public.pembayaran
    where id = p_pembayaran_id
    for update;

    if not found then
        raise exception 'Penerimaan tidak ditemukan.';
    end if;
    if v_bayar.status <> 'DICATAT' then
        raise exception 'Penerimaan ini tidak dalam status yang bisa diverifikasi.';
    end if;
    if v_bayar.created_by = p_aktor_id then
        raise exception 'Pencatat penerimaan tidak dapat memverifikasi penerimaannya sendiri.';
    end if;

    v_sisa := v_bayar.nominal;

    for v_faktur in
        select id, dokumen_id, pesanan_id, total, sisa_piutang, status
        from public.faktur
        where pelanggan_id = v_bayar.pelanggan_id
          and status in ('DITERBITKAN', 'SEBAGIAN_LUNAS')
          and sisa_piutang > 0
        order by tanggal_faktur, id
        for update
    loop
        exit when v_sisa <= 0.001;

        v_alokasi := least(v_sisa, v_faktur.sisa_piutang);

        insert into public.pembayaran_alokasi (
            pembayaran_id, faktur_id, nominal
        ) values (
            p_pembayaran_id, v_faktur.id, v_alokasi
        );

        v_status_baru := case
            when round(v_faktur.sisa_piutang - v_alokasi, 2) <= 0 then 'LUNAS'
            when round(v_faktur.sisa_piutang - v_alokasi, 2)
                 < round(v_faktur.total, 2) then 'SEBAGIAN_LUNAS'
            else 'DITERBITKAN'
        end;

        update public.faktur
        set sisa_piutang = round(v_faktur.sisa_piutang - v_alokasi, 2),
            status = v_status_baru,
            updated_by = p_aktor_id,
            updated_at = now()
        where id = v_faktur.id;

        if v_faktur.dokumen_id is not null then
            select * into v_dok
            from public.dokumen
            where id = v_faktur.dokumen_id
            for update;

            -- Dokumen hanya bergerak maju. Pembatalan penerimaan saat ini
            -- mengembalikan status baris faktur tanpa mengembalikan dokumen,
            -- jadi transisi ke status yang sama atau ke belakang harus dilewati.
            if v_dok.status in ('DITERBITKAN', 'SEBAGIAN_LUNAS', 'LUNAS')
               and (
                   case v_status_baru
                       when 'DITERBITKAN' then 1
                       when 'SEBAGIAN_LUNAS' then 2
                       when 'LUNAS' then 3
                       else 0
                   end
                   >
                   case v_dok.status
                       when 'DITERBITKAN' then 1
                       when 'SEBAGIAN_LUNAS' then 2
                       when 'LUNAS' then 3
                       else 0
                   end
               ) then
                perform public.pindah_status_dokumen(
                    v_dok.id, v_dok.versi, v_status_baru, 'BAYAR',
                    p_aktor_id,
                    'Alokasi penerimaan ' || v_bayar.nomor,
                    false,
                    null
                );
            end if;
        end if;

        v_alokasi_json := v_alokasi_json || jsonb_build_array(
            jsonb_build_object(
                'faktur_id', v_faktur.id,
                'nominal', v_alokasi::text,
                'status', v_status_baru
            )
        );

        v_total_alokasi := v_total_alokasi + v_alokasi;
        v_sisa := round(v_sisa - v_alokasi, 2);
    end loop;

    if v_total_alokasi + 0.01 < v_bayar.nominal then
        raise exception 'Nominal pembayaran melebihi total tagihan terbuka pelanggan. Kelebihan bayar belum didukung.';
    end if;

    v_baris := jsonb_build_array(
        jsonb_build_object(
            'akun_peran', 'kas_bank',
            'debit', v_bayar.nominal::text,
            'kredit', '0.00'
        ),
        jsonb_build_object(
            'akun_peran', 'piutang_usaha',
            'debit', '0.00',
            'kredit', v_bayar.nominal::text
        )
    );

    v_jurnal := public.post_journal(
        v_bayar.tanggal::timestamptz,
        'PENERIMAAN',
        p_pembayaran_id,
        v_bayar.nomor,
        'VERIFIKASI_PEMBAYARAN',
        v_baris,
        'IDR',
        p_aktor_id,
        null
    );
    v_jurnal_id := (v_jurnal ->> 'jurnal_id')::uuid;

    for v_pes in
        select distinct p.id, p.dokumen_id, p.status
        from public.pesanan p
        join public.faktur f on f.pesanan_id = p.id
        join public.pembayaran_alokasi a on a.faktur_id = f.id
        where a.pembayaran_id = p_pembayaran_id
    loop
        if v_pes.status = 'DIFAKTURKAN'
           and not exists (
               select 1
               from public.faktur f2
               where f2.pesanan_id = v_pes.id
                 and f2.status not in ('LUNAS', 'DIBATALKAN')
           )
           and v_pes.dokumen_id is not null then
            select * into v_pes_dok
            from public.dokumen
            where id = v_pes.dokumen_id
            for update;

            perform public.pindah_status_dokumen(
                v_pes_dok.id, v_pes_dok.versi, 'SELESAI', 'SELESAI',
                p_aktor_id, null, false, null
            );

            update public.pesanan
            set status = 'SELESAI',
                updated_by = p_aktor_id
            where id = v_pes.id;
        end if;
    end loop;

    if v_bayar.dokumen_id is not null then
        select * into v_dok
        from public.dokumen
        where id = v_bayar.dokumen_id
        for update;

        perform public.pindah_status_dokumen(
            v_dok.id, v_dok.versi, 'TERVERIFIKASI', 'VERIFIKASI',
            p_aktor_id, null, false, null
        );
    end if;

    update public.pembayaran
    set status = 'TERVERIFIKASI',
        jurnal_id = v_jurnal_id,
        diverifikasi_oleh = p_aktor_id,
        diverifikasi_at = now(),
        updated_by = p_aktor_id,
        updated_at = now()
    where id = p_pembayaran_id;

    return jsonb_build_object(
        'status', 'TERVERIFIKASI',
        'jurnal_id', v_jurnal_id,
        'alokasi', v_alokasi_json
    );
end;
$$;

revoke all on function public.verifikasi_pembayaran(uuid, uuid)
from public, anon, authenticated;
grant execute on function public.verifikasi_pembayaran(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Terima pengiriman: status dokumen dan baris pengiriman dalam satu transaksi.
-- Termasuk aksi kebalikan yang sebelumnya menulis dua round-trip terpisah.
-- ---------------------------------------------------------------------------
create or replace function public.terima_pengiriman(
    p_pengiriman_id uuid,
    p_tanggal_terima date,
    p_nama_penerima text,
    p_aktor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_kirim public.pengiriman;
    v_dok public.dokumen;
begin
    if p_aktor_id is null then
        raise exception 'Aktor wajib diisi.';
    end if;
    if p_tanggal_terima is null
       or p_nama_penerima is null
       or length(btrim(p_nama_penerima)) = 0 then
        raise exception 'Tanggal terima dan nama penerima wajib diisi.';
    end if;

    select * into v_kirim
    from public.pengiriman
    where id = p_pengiriman_id
    for update;

    if not found then
        raise exception 'Pengiriman tidak ditemukan.';
    end if;
    if v_kirim.status <> 'DIKIRIM' then
        raise exception 'Bukti terima hanya dapat dicatat untuk pengiriman berstatus DIKIRIM.';
    end if;

    if v_kirim.dokumen_id is not null then
        select * into v_dok
        from public.dokumen
        where id = v_kirim.dokumen_id
        for update;

        perform public.pindah_status_dokumen(
            v_dok.id, v_dok.versi, 'DITERIMA', 'TERIMA',
            p_aktor_id,
            'Diterima oleh ' || btrim(p_nama_penerima)
                || ' pada ' || p_tanggal_terima::text,
            false,
            null
        );
    end if;

    update public.pengiriman
    set status = 'DITERIMA',
        tanggal_terima = p_tanggal_terima,
        nama_penerima = btrim(p_nama_penerima),
        updated_by = p_aktor_id,
        updated_at = now()
    where id = p_pengiriman_id;

    return jsonb_build_object('status', 'DITERIMA');
end;
$$;

revoke all on function public.terima_pengiriman(uuid, date, text, uuid)
from public, anon, authenticated;
grant execute on function public.terima_pengiriman(uuid, date, text, uuid)
to service_role;
