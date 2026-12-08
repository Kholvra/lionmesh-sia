-- ISSUE-21: tarif payroll (TER, BPJS, lembur, parameter perusahaan) sebagai
-- data berversi di database, bukan konstanta di kode.
--
-- Setiap baris menyimpan versi, tanggal berlaku, sumber, dan nilai JSON.
-- Perhitungan memilih versi terbaru yang berlaku sampai akhir periode.

create table if not exists public.tarif_payroll (
    id uuid primary key default gen_random_uuid(),
    jenis text not null,
    versi text not null,
    berlaku_dari date not null,
    sumber text not null,
    contoh boolean not null default false,
    nilai jsonb not null,
    created_by uuid,
    created_at timestamptz not null default now(),
    updated_by uuid,
    updated_at timestamptz not null default now(),
    constraint uq_tarif_payroll_jenis_versi unique (jenis, versi),
    constraint uq_tarif_payroll_jenis_mulai unique (jenis, berlaku_dari),
    constraint ck_tarif_payroll_jenis check (jenis in ('ter', 'bpjs', 'lembur', 'perusahaan'))
);

create index if not exists idx_tarif_payroll_jenis_mulai
on public.tarif_payroll (jenis, berlaku_dari desc);

alter table public.tarif_payroll enable row level security;
revoke all on public.tarif_payroll from public, anon, authenticated;
grant select on public.tarif_payroll to authenticated;
grant all on public.tarif_payroll to service_role;

drop policy if exists tarif_payroll_baca on public.tarif_payroll;
create policy tarif_payroll_baca on public.tarif_payroll
for select to authenticated using (true);

insert into public.tarif_payroll (jenis, versi, berlaku_dari, sumber, contoh, nilai) values
    ('ter', 'TER-2024-01', '2024-01-01', 'Lampiran PP 58/2023 huruf A, B, C', false, '{"A":[[5400000,0],[5650000,0.25],[5950000,0.5],[6300000,0.75],[6750000,1],[7500000,1.25],[8550000,1.5],[9650000,1.75],[10050000,2],[10350000,2.25],[10700000,2.5],[11050000,3],[11600000,3.5],[12500000,4],[13750000,5],[15100000,6],[16950000,7],[19750000,8],[24150000,9],[26450000,10],[28000000,11],[30050000,12],[32400000,13],[35400000,14],[39100000,15],[43850000,16],[47800000,17],[51400000,18],[56300000,19],[62200000,20],[68600000,21],[77500000,22],[89000000,23],[103000000,24],[125000000,25],[157000000,26],[206000000,27],[337000000,28],[454000000,29],[550000000,30],[695000000,31],[910000000,32],[1400000000,33],[null,34]],"B":[[6200000,0],[6500000,0.25],[6850000,0.5],[7300000,0.75],[9200000,1],[10750000,1.5],[11250000,2],[11600000,2.5],[12600000,3],[13600000,4],[14950000,5],[16400000,6],[18450000,7],[21850000,8],[26000000,9],[27700000,10],[29350000,11],[31450000,12],[33950000,13],[37100000,14],[41100000,15],[45800000,16],[49500000,17],[53800000,18],[58500000,19],[64000000,20],[71000000,21],[80000000,22],[93000000,23],[109000000,24],[129000000,25],[163000000,26],[211000000,27],[374000000,28],[459000000,29],[555000000,30],[704000000,31],[957000000,32],[1405000000,33],[null,34]],"C":[[6600000,0],[6950000,0.25],[7350000,0.5],[7800000,0.75],[8850000,1],[9800000,1.25],[10950000,1.5],[11200000,1.75],[12050000,2],[12950000,3],[14150000,4],[15550000,5],[17050000,6],[19500000,7],[22700000,8],[26600000,9],[28100000,10],[30100000,11],[32600000,12],[35400000,13],[38900000,14],[43000000,15],[47400000,16],[51200000,17],[55800000,18],[60400000,19],[66700000,20],[74500000,21],[83200000,22],[95600000,23],[110000000,24],[134000000,25],[169000000,26],[221000000,27],[390000000,28],[463000000,29],[561000000,30],[709000000,31],[965000000,32],[1419000000,33],[null,34]]}'::jsonb),
    ('bpjs', 'BPJS-2025-03', '2025-03-01', 'JHT 2%: PP 46/2015 Pasal 16; JP 1%: PP 45/2015; Kesehatan 1% dan batas Rp12.000.000: Perpres 64/2020 Pasal 30 dan 32; batas JP Rp10.547.400 (Maret 2025)', false, '{"jhtPekerjaPersen":2,"jpPekerjaPersen":1,"jpBatasUpah":10547400,"kesehatanPekerjaPersen":1,"kesehatanBatasUpah":12000000}'::jsonb),
    ('bpjs', 'BPJS-2026-03', '2026-03-01', 'JHT 2%: PP 46/2015 Pasal 16; JP 1%: PP 45/2015; Kesehatan 1% dan batas Rp12.000.000: Perpres 64/2020 Pasal 30 dan 32; batas JP Rp11.086.300 sejak Maret 2026 (SE BPJS Ketenagakerjaan B/1226/022026)', false, '{"jhtPekerjaPersen":2,"jpPekerjaPersen":1,"jpBatasUpah":11086300,"kesehatanPekerjaPersen":1,"kesehatanBatasUpah":12000000}'::jsonb),
    ('lembur', 'LEMBUR-HK-2021', '2021-02-02', 'PP 35/2021 Pasal 31 ayat (1) dan Pasal 32: upah sejam 1/173 upah sebulan; jam pertama 1,5 kali, jam berikutnya 2 kali', false, '{"pembagiUpahSejam":173,"pengaliJamPertama":1.5,"pengaliJamBerikutnya":2}'::jsonb),
    ('perusahaan', 'PERUSAHAAN-CONTOH-2026', '2026-01-01', 'Data contoh prototipe; nilai kebijakan perusahaan belum diisi tech lead', true, '{"tunjanganTetapPerJabatan":{"OPERATOR":500000,"OPERATOR_SENIOR":750000,"STAF_ADMINISTRASI":600000,"STAF_PENJUALAN":600000,"STAF_GUDANG":500000},"tunjanganKehadiranPerHari":25000}'::jsonb)
on conflict (jenis, versi) do nothing;
