import { readFileSync } from "node:fs";
import { ACTOR, ID } from "./config.mjs";
import { insertRows, jakarta, uuid } from "./lib.mjs";
import { emailKaryawan } from "./accounts.mjs";

const T0 = "2026-01-02T02:00:00Z";
const REF = "2026-01-01T00:00:00Z";

const UNITS = [
  ["PCS", "Pcs", "pcs"],
  ["LMB", "Lembar", "lembar"],
  ["KG", "Kilogram", "kg"],
  ["ROL", "Rol", "rol"],
  ["BTG", "Batang", "batang"],
];

const PRODUCTS = [
  ["WR-65", "Wire rod 6,5 mm", "bahan", "kg", "bahan", 12_500, 12_500],
  ["WR-80", "Wire rod 8 mm", "bahan", "kg", "bahan", 12_400, 12_400],
  ["WR-100", "Wire rod 10 mm", "bahan", "kg", "bahan", 12_300, 12_300],
  ["ZN-01", "Zinc coating", "bahan", "kg", "bahan", 38_000, 38_000],
  ["FL-01", "Flux las", "bahan", "kg", "bahan", 27_500, 27_500],
  ["PK-01", "Kawat pengikat", "bahan", "kg", "bahan", 18_000, 18_000],
  ["WIP-ANYAM", "Mesh anyam", "barang_dalam_proses", "lembar", "wip", 58_000, 41_000],
  ["WIP-LAS", "Mesh las", "barang_dalam_proses", "lembar", "wip", 64_000, 45_000],
  ["WIP-POTONG", "Potongan mesh", "barang_dalam_proses", "lembar", "wip", 49_000, 35_000],
  ["WM-M6-150", "Wiremesh M6 150x150", "barang_jadi", "lembar", "jadi", 92_000, 63_000],
  ["WM-M6-200", "Wiremesh M6 200x200", "barang_jadi", "lembar", "jadi", 105_000, 71_000],
  ["WM-M8-150", "Wiremesh M8 150x150", "barang_jadi", "lembar", "jadi", 118_000, 80_000],
  ["WM-M8-200", "Wiremesh M8 200x200", "barang_jadi", "lembar", "jadi", 132_000, 89_000],
  ["WM-M10-150", "Wiremesh M10 150x150", "barang_jadi", "lembar", "jadi", 145_000, 98_000],
  ["WM-M10-200", "Wiremesh M10 200x200", "barang_jadi", "lembar", "jadi", 160_000, 108_000],
  ["WM-M12-150", "Wiremesh M12 150x150", "barang_jadi", "lembar", "jadi", 178_000, 120_000],
  ["WM-M12-200", "Wiremesh M12 200x200", "barang_jadi", "lembar", "jadi", 195_000, 131_000],
  ["MK-KARI-01", "Mesh kari tipe 1", "barang_jadi", "lembar", "jadi", 88_000, 60_000],
  ["MK-KARI-02", "Mesh kari tipe 2", "barang_jadi", "lembar", "jadi", 96_000, 65_000],
  ["MK-KARI-03", "Mesh kari tipe 3", "barang_jadi", "lembar", "jadi", 112_000, 76_000],
  ["WM-BRC-01", "Wiremesh BRC tipe 1", "barang_jadi", "lembar", "jadi", 210_000, 142_000],
  ["WM-BRC-02", "Wiremesh BRC tipe 2", "barang_jadi", "lembar", "jadi", 235_000, 159_000],
  ["WM-GLV-01", "Wiremesh galvanis tipe 1", "barang_jadi", "lembar", "jadi", 225_000, 152_000],
  ["WM-GLV-02", "Wiremesh galvanis tipe 2", "barang_jadi", "lembar", "jadi", 248_000, 168_000],
];

const BOM = [
  ["WM-M6-150", [["WR-65", 3.4], ["ZN-01", 0.09], ["FL-01", 0.02], ["PK-01", 0.05]]],
  ["WM-M6-200", [["WR-65", 4.1], ["ZN-01", 0.1], ["FL-01", 0.02], ["PK-01", 0.05]]],
  ["WM-M8-150", [["WR-80", 4.3], ["ZN-01", 0.11], ["FL-01", 0.03], ["PK-01", 0.06]]],
  ["WM-M8-200", [["WR-80", 5.2], ["ZN-01", 0.12], ["FL-01", 0.03], ["PK-01", 0.06]]],
  ["WM-M10-150", [["WR-100", 5.4], ["ZN-01", 0.13], ["FL-01", 0.03], ["PK-01", 0.07]]],
  ["WM-M10-200", [["WR-100", 6.3], ["ZN-01", 0.15], ["FL-01", 0.04], ["PK-01", 0.07]]],
  ["WM-M12-150", [["WR-100", 5.9], ["ZN-01", 0.14], ["FL-01", 0.04], ["PK-01", 0.08]]],
  ["WM-M12-200", [["WR-100", 7.1], ["ZN-01", 0.16], ["FL-01", 0.04], ["PK-01", 0.08]]],
  ["MK-KARI-01", [["WR-65", 4.4], ["ZN-01", 0.11], ["FL-01", 0.03], ["PK-01", 0.06]]],
  ["MK-KARI-02", [["WR-65", 4.8], ["ZN-01", 0.12], ["FL-01", 0.03], ["PK-01", 0.06]]],
  ["MK-KARI-03", [["WR-65", 5.6], ["ZN-01", 0.14], ["FL-01", 0.04], ["PK-01", 0.07]]],
  ["WM-BRC-01", [["WR-80", 6.2], ["ZN-01", 0.14], ["FL-01", 0.04], ["PK-01", 0.09]]],
  ["WM-BRC-02", [["WR-80", 7.0], ["ZN-01", 0.16], ["FL-01", 0.05], ["PK-01", 0.1]]],
  ["WM-GLV-01", [["WR-100", 6.8], ["ZN-01", 0.32], ["FL-01", 0.05], ["PK-01", 0.09]]],
  ["WM-GLV-02", [["WR-100", 7.4], ["ZN-01", 0.36], ["FL-01", 0.05], ["PK-01", 0.1]]],
];

const CUSTOMERS = [
  ["PT Baja Karya Nusantara", "Karawang", 30, 500_000_000, "aktif"],
  ["CV Mitra Konstruksi Andalas", "Bekasi", 30, 250_000_000, "aktif"],
  ["PT Graha Beton Perkasa", "Jakarta", 45, 750_000_000, "aktif"],
  ["PT Pembangunan Jaya Beton", "Jakarta", 30, 400_000_000, "aktif"],
  ["CV Sinar Teknik Mandiri", "Bandung", 14, 100_000_000, "aktif"],
  ["PT Karya Logam Sejahtera", "Tangerang", 30, 300_000_000, "aktif"],
  ["PT Anugrah Bangun Sarana", "Bekasi", 30, 350_000_000, "aktif"],
  ["CV Tiga Putra Konstruksi", "Karawang", 14, 75_000_000, "aktif"],
  ["PT Nusa Raya Beton", "Jakarta", 45, 600_000_000, "aktif"],
  ["PT Cipta Struktur Indonesia", "Bogor", 30, 275_000_000, "aktif"],
  ["CV Bangun Karya Utama", "Subang", 14, 90_000_000, "aktif"],
  ["PT Mega Precast Indonesia", "Cikarang", 30, 425_000_000, "aktif"],
  ["PT Waringin Beton Mandiri", "Jakarta", 30, 200_000_000, "aktif"],
  ["CV Sumber Rejeki Bangunan", "Purwakarta", 14, 60_000_000, "aktif"],
  ["PT Kencana Beton Nusantara", "Tangerang", 45, 500_000_000, "aktif"],
  ["PT Adhi Sarana Beton", "Bekasi", 30, 325_000_000, "aktif"],
  ["CV Duta Teknik Sipil", "Bandung", 30, 150_000_000, "aktif"],
  ["PT Prima Panel Indonesia", "Cikarang", 30, 280_000_000, "aktif"],
  ["PT Rekayasa Beton Andalan", "Jakarta", 45, 650_000_000, "nonaktif"],
  ["CV Karya Mandiri Sentosa", "Karawang", 14, 80_000_000, "nonaktif"],
];

const SUPPLIERS = [
  ["PT Logam Mulia Sentosa", "Jakarta", 30, 0, 0],
  ["PT Kawat Baja Indonesia", "Cikarang", 30, 0.5, 0],
  ["PT Sinar Logam Abadi", "Tangerang", 14, 0, 0],
  ["PT Zinc Nusantara", "Bekasi", 30, 0, 0],
  ["CV Bahan Las Mandiri", "Karawang", 14, 0, 0],
  ["PT Kemasan Prima", "Karawang", 14, 0, 0],
  ["PT Baja Tulangan Nusantara", "Jakarta", 45, 1, 0],
  ["CV Sumber Kawat Jaya", "Bekasi", 30, 0, 0],
  ["PT Indah Logam Perkasa", "Tangerang", 30, 0.5, 0],
  ["PT Niaga Bahan Teknik", "Bandung", 30, 0, 0],
  ["CV Aneka Kemasan", "Purwakarta", 14, 0, 0],
  ["PT Trans Logistik Nusantara", "Karawang", 30, 0, 0],
];

const DEPARTMENTS = [
  ["PRODUKSI", "Produksi"],
  ["ADMINISTRASI", "Administrasi"],
  ["PENJUALAN", "Penjualan"],
  ["GUDANG", "Gudang"],
];

const POSITIONS = [
  ["OPERATOR", "Operator produksi", "PRODUKSI", "PRODUKSI", 5_950_000],
  ["OPERATOR_SENIOR", "Operator senior", "PRODUKSI", "PRODUKSI", 8_200_000],
  ["SUPERVISOR_PRODUKSI", "Supervisor produksi", "PRODUKSI", "PRODUKSI", 11_500_000],
  ["STAF_ADMINISTRASI", "Staf administrasi", "ADMINISTRASI", "NON_PRODUKSI", 6_800_000],
  ["MANAJER_KEUANGAN", "Manajer keuangan", "ADMINISTRASI", "NON_PRODUKSI", 19_500_000],
  ["STAF_PENJUALAN", "Staf penjualan", "PENJUALAN", "NON_PRODUKSI", 7_200_000],
  ["SUPERVISOR_PENJUALAN", "Supervisor penjualan", "PENJUALAN", "NON_PRODUKSI", 11_000_000],
  ["MANAJER_OPERASIONAL", "Manajer operasional", "PENJUALAN", "NON_PRODUKSI", 18_500_000],
  ["STAF_GUDANG", "Staf gudang", "GUDANG", "NON_PRODUKSI", 6_500_000],
  ["SUPERVISOR_GUDANG", "Supervisor gudang", "GUDANG", "NON_PRODUKSI", 10_500_000],
];

const NAMES = [
  "Agus Setiawan", "Siti Nurhaliza", "Rina Kartika", "Doni Pratama", "Budi Santoso",
  "Dewi Lestari", "Hendra Gunawan", "Yuni Astuti", "Rudi Hartono", "Maya Sari",
  "Fajar Nugroho", "Nur Aisyah", "Bayu Saputra", "Intan Permata", "Eko Prasetyo",
  "Sri Wahyuni", "Andi Wijaya", "Fitri Handayani", "Joko Susilo", "Ratna Dewi",
  "Ahmad Fauzi", "Lina Marlina", "Dedi Kurniawan", "Wulan Puspita", "Rizky Ramadhan",
  "Nadia Safitri", "Yusuf Maulana", "Sari Indah", "Taufik Hidayat", "Mega Puspasari",
];

const EMPLOYEE_PLAN = [
  ...Array(12).fill("OPERATOR"),
  ...Array(6).fill("OPERATOR_SENIOR"),
  ...Array(2).fill("SUPERVISOR_PRODUKSI"),
  ...Array(2).fill("STAF_ADMINISTRASI"),
  "MANAJER_KEUANGAN",
  ...Array(2).fill("STAF_PENJUALAN"),
  "SUPERVISOR_PENJUALAN",
  "MANAJER_OPERASIONAL",
  ...Array(2).fill("STAF_GUDANG"),
  "SUPERVISOR_GUDANG",
];

const PTKP = [
  ["TK/0", "Tidak kawin, tanpa tanggungan"],
  ["TK/1", "Tidak kawin, 1 tanggungan"],
  ["TK/2", "Tidak kawin, 2 tanggungan"],
  ["TK/3", "Tidak kawin, 3 tanggungan"],
  ["K/0", "Kawin, tanpa tanggungan"],
  ["K/1", "Kawin, 1 tanggungan"],
  ["K/2", "Kawin, 2 tanggungan"],
  ["K/3", "Kawin, 3 tanggungan"],
];

const BANKS = ["BCA", "BRI", "Mandiri", "BNI"];

function runFile(client, path) {
  return client.query(readFileSync(path, "utf8"));
}

export async function seedReference(client) {
  await runFile(client, "supabase/seed.sql");
  for (const file of [
    "0009_fnd_003_akun_uji.sql",
    "0010_fnd_004_aturan_approval.sql",
    "0011_fnd_006_coa.sql",
    "0012_c011_mata_uang.sql",
    "0018_pg010_konfigurasi_rekonsiliasi.sql",
    "0019_ppn_tarif_default.sql",
    "0020_pg008_akun_ppn_selisih.sql",
  ]) {
    await runFile(client, `supabase/seeds/${file}`);
  }
  await client.query(
    `insert into public.jenis_sumber_jurnal (kode, nama, peran_berhak)
     values ('SALDO_AWAL', 'Saldo awal', array['Accounting'])
     on conflict (kode) do nothing`,
  );
  for (const [tipe, nama, status] of [
    ["PRESENSI", "Presensi harian", "MENUNGGU_VALIDASI_SUPERVISOR"],
    ["LEMBUR", "Pengajuan lembur (SPL)", "MENUNGGU_VALIDASI_SUPERVISOR"],
  ]) {
    await client.query(
      `select public.daftarkan_jenis_dokumen(
         $1, $2, $3,
         array['MENUNGGU_VALIDASI_SUPERVISOR','TERVALIDASI','DIBATALKAN'],
         false, null, $4
       )`,
      [tipe, nama, status, ACTOR.manajemen],
    );
  }
}

export async function seedMaster(client) {
  await insertRows(client, "satuan", UNITS.map(([kode, nama, key]) => ({
    id: ID.satuan[key],
    kode,
    nama,
    created_by: ACTOR.manajemen,
    created_at: REF,
    updated_at: REF,
  })));

  await insertRows(client, "gudang", [
    { id: ID.gudang.utama, kode: "GDG-01", nama: "Gudang Barang Jadi", kategori: "JADI", created_by: ACTOR.manajemen, created_at: REF },
    { id: ID.gudang.bahan, kode: "GDG-02", nama: "Gudang Bahan Baku", kategori: "BAHAN", created_by: ACTOR.manajemen, created_at: REF },
  ].map((row) => ({ ...row, updated_at: REF })));

  await insertRows(client, "kategori_produk", [
    { id: ID.kategori.bahan, kode: "BHN", nama: "Bahan baku", created_by: ACTOR.manajemen, created_at: REF, updated_at: REF },
    { id: ID.kategori.wip, kode: "WIP", nama: "Barang dalam proses", created_by: ACTOR.manajemen, created_at: REF, updated_at: REF },
    { id: ID.kategori.jadi, kode: "FG", nama: "Barang jadi", created_by: ACTOR.manajemen, created_at: REF, updated_at: REF },
  ]);

  const products = PRODUCTS.map(([kode, nama, tipe, satuan, kategori, hargaJual, hargaPokok]) => ({
    id: uuid(`produk:${kode}`),
    kode,
    nama,
    tipe,
    satuan_dasar_id: ID.satuan[satuan],
    kategori_id: ID.kategori[kategori],
    hargaJual,
    hargaPokok,
    created_by: ACTOR.manajemen,
    created_at: REF,
    updated_at: REF,
  }));

  await insertRows(client, "produk", products.map(({ hargaJual, hargaPokok, ...row }) => row));

  await insertRows(client, "departemen", DEPARTMENTS.map(([kode, nama]) => ({
    id: uuid(`departemen:${kode}`),
    kode,
    nama,
    // Satu akun Supervisor Lapangan memegang semua departemen, seperti seed GJ-003:
    // tanpa penugasan ini supervisor tidak punya departemen dan rekap presensi 403.
    supervisor_id: ACTOR.supervisor,
    created_by: ACTOR.manajemen,
    created_at: REF,
    updated_at: REF,
  })));

  await insertRows(client, "jabatan", POSITIONS.map(([kode, nama]) => ({
    id: uuid(`jabatan:${kode}`),
    kode,
    nama,
    created_by: ACTOR.manajemen,
    created_at: REF,
    updated_at: REF,
  })));

  await insertRows(client, "kategori_ptkp", PTKP.map(([kode, nama]) => ({
    id: uuid(`ptkp:${kode}`),
    kode,
    nama,
    created_by: ACTOR.manajemen,
    created_at: REF,
    updated_at: REF,
  })));

  const customerRows = CUSTOMERS.map(([nama, kota, termin, batas, status], index) => ({
    id: uuid(`pelanggan:${index}`),
    nama,
    termin_hari: termin,
    batas_kredit: batas,
    npwp: `0${index + 1}.${String(234 + index).padStart(3, "0")}.${String(567 + index).padStart(3, "0")}.8-901.000`,
    alamat: `Jl. Industri ${index + 1}, ${kota}`,
    telepon: `0${index % 2 === 0 ? "21" : "267"}-${String(5550000 + index * 137).slice(0, 8)}`,
    email: `purchasing${index + 1}@mitra-konstruksi.co.id`,
    status,
    created_by: ACTOR.penjualan,
    created_at: REF,
    updated_at: REF,
  }));
  await insertRows(client, "pelanggan", customerRows);

  const supplierRows = SUPPLIERS.map(([nama, kota, termin, toleransiPersen, toleransiNominal], index) => ({
    id: uuid(`pemasok:${index}`),
    nama,
    alamat: `Jl. Raya Logam ${index + 1}, ${kota}`,
    npwp: `0${index + 1}.${String(321 + index).padStart(3, "0")}.${String(654 + index).padStart(3, "0")}.8-901.000`,
    kontak_perusahaan: `0${index % 2 === 0 ? "21" : "267"}-${String(5560000 + index * 211).slice(0, 8)}`,
    kontak_pic_nama: NAMES[(index + 5) % NAMES.length],
    kontak_pic_telepon: `08${String(1200000000 + index * 731).slice(0, 10)}`,
    termin_hari: termin,
    toleransi_persen: toleransiPersen,
    toleransi_nominal: toleransiNominal,
    aktif: true,
    created_by: ACTOR.purchasing,
    created_at: REF,
    updated_at: REF,
  }));
  await insertRows(client, "pemasok", supplierRows);

  const employees = EMPLOYEE_PLAN.map((positionKode, index) => {
    const position = POSITIONS.find(([kode]) => kode === positionKode);
    const [, , departmentKode, tipe, gaji] = position;
    const joinYear = 2019 + (index % 7);
    return {
      id: uuid(`karyawan:${index}`),
      nik: `321601${String(index + 1).padStart(10, "0")}`,
      nama: NAMES[index],
      departemen_id: uuid(`departemen:${departmentKode}`),
      jabatan_id: uuid(`jabatan:${positionKode}`),
      kategori_ptkp_id: uuid(`ptkp:${PTKP[index % PTKP.length][0]}`),
      tipe,
      tanggal_masuk: `${joinYear}-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 27) + 1).padStart(2, "0")}`,
      status: "AKTIF",
      rekening_nama_bank: BANKS[index % BANKS.length],
      rekening_nomor: `7720${String(551101 + index).padStart(6, "0")}`,
      rekening_nama_pemilik: NAMES[index],
      gaji,
      created_by: ACTOR.hr,
      created_at: REF,
      updated_at: REF,
    };
  });

  await insertRows(client, "karyawan", employees.map(({ gaji, ...row }) => row));

  // Each employee gets a deterministic local login, separate from the 13 staff
  // accounts. The insert is idempotent: an existing email wins and its actual
  // auth id is used for the profile link.
  const emailByNik = emailKaryawan(employees);
  const waktuAkun = "2026-01-01T00:00:00Z";
  for (const employee of employees) {
    const email = emailByNik.get(employee.nik);
    const authId = uuid(`auth-karyawan:${employee.nik}`);
    await client.query(
      `insert into auth.users (
         instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
         raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
         confirmation_token, recovery_token, email_change_token_new, email_change
       ) values (
         '00000000-0000-0000-0000-000000000000'::uuid, $1, 'authenticated', 'authenticated', $2,
         extensions.crypt(current_setting('lionmesh.test_password'), extensions.gen_salt('bf')),
         $3::timestamptz,
         '{"provider":"email","providers":["email"]}'::jsonb,
         jsonb_build_object('display_name', $4::text),
         $3::timestamptz, $3::timestamptz, '', '', '', ''
       ) on conflict do nothing`,
      [authId, email, waktuAkun, employee.nama],
    );
    const akun = await client.query(
      "select id from auth.users where email = $1 limit 1",
      [email],
    );
    const userId = akun.rows[0]?.id ?? authId;
    await client.query(
      `insert into auth.identities (
         id, provider_id, user_id, identity_data, provider, created_at, updated_at
       ) values (
         $1, $1::uuid::text, $1,
         -- $1 must stay uuid for id/user_id; convert to text only at the text use sites.
         jsonb_build_object('sub', $1::uuid::text, 'email', $3::text, 'email_verified', true),
         'email', $2::timestamptz, $2::timestamptz
       ) on conflict do nothing`,
      [userId, waktuAkun, email],
    );
    await client.query(
      `insert into public.profiles (id, display_name, peran, karyawan_id, created_at, updated_at)
       values ($1, $2, 'Karyawan', $3, $4::timestamptz, $4::timestamptz)
       on conflict (id) do update
       set display_name = excluded.display_name,
           peran = 'Karyawan',
           karyawan_id = excluded.karyawan_id,
           updated_at = excluded.updated_at`,
      [userId, employee.nama, employee.id, waktuAkun],
    );
  }

  await insertRows(client, "gaji_pokok_histori", employees.flatMap((employee, index) => {
    const rows = [{
      id: uuid(`gaji:${index}:2026-01`),
      karyawan_id: employee.id,
      nominal: employee.gaji,
      tanggal_berlaku: "2026-01-01",
      created_by: ACTOR.hr,
      created_at: REF,
      updated_at: REF,
    }];
    if (index % 3 === 0) {
      rows.push({
        id: uuid(`gaji:${index}:2026-07`),
        karyawan_id: employee.id,
        nominal: Math.round((employee.gaji * 1.06) / 1000) * 1000,
        tanggal_berlaku: "2026-07-01",
        created_by: ACTOR.hr,
        created_at: "2026-07-01T02:00:00Z",
        updated_at: "2026-07-01T02:00:00Z",
      });
    }
    return rows;
  }));

  await insertRows(client, "karyawan_riwayat_status", employees.map((employee, index) => ({
    id: uuid(`karyawan-riwayat:${index}`),
    karyawan_id: employee.id,
    aksi: "BUAT",
    status_lama: null,
    status_baru: "AKTIF",
    actor_id: ACTOR.hr,
    created_at: REF,
  })));

  await insertRows(client, "rekening_bank", [
    { id: ID.rekening.bca, nama_bank: "BCA", nomor: "1234567890", nama_pemilik: "PT Lionmesh Prima Tbk", aktif: true, created_by: ACTOR.finance, created_at: REF, updated_at: REF },
    { id: ID.rekening.mandiri, nama_bank: "Mandiri", nomor: "9876543210", nama_pemilik: "PT Lionmesh Prima Tbk", aktif: true, created_by: ACTOR.finance, created_at: REF, updated_at: REF },
  ]);

  const productByCode = new Map(products.map((product) => [product.kode, product]));

  const boms = BOM.map(([fg, components], index) => {
    const bomId = uuid(`bom:${fg}`);
    const versiId = uuid(`bom-versi:${fg}:1`);
    return {
      bom: {
        id: bomId,
        produk_id: productByCode.get(fg).id,
        keterangan: `BOM ${productByCode.get(fg).nama}`,
        created_by: ACTOR.produksi,
        created_at: REF,
        updated_at: REF,
      },
      versi: {
        id: versiId,
        bom_id: bomId,
        produk_id: productByCode.get(fg).id,
        versi: 1,
        berlaku_dari: "2025-01-01",
        toleransi_scrap: 2,
        toleransi_reject: 1,
        created_by: ACTOR.produksi,
        created_at: REF,
        updated_at: REF,
      },
      komponen: components.map(([kode, qty], urutan) => ({
        id: uuid(`komponen:${fg}:${kode}`),
        versi_id: versiId,
        komponen_produk_id: productByCode.get(kode).id,
        satuan_id: ID.satuan.kg,
        qty_per_unit: qty,
        urutan: urutan + 1,
        created_by: ACTOR.produksi,
        created_at: REF,
        updated_at: REF,
      })),
      index,
    };
  });

  await insertRows(client, "bom", boms.map((item) => item.bom));
  await insertRows(client, "bom_versi", boms.map((item) => item.versi));
  await insertRows(client, "produk_komponen", boms.flatMap((item) => item.komponen));

  await insertRows(client, "tarif_overhead", [{
    id: uuid("tarif-overhead:2026"),
    berlaku_dari: "2026-01-01",
    tarif: 18_500,
    kapasitas_normal: 4200,
    keterangan: "Tarif overhead pabrik per jam mesin",
    created_by: ACTOR.accounting,
    created_at: REF,
    updated_at: REF,
  }]);

  await client.query(
    `update public.profiles set karyawan_id = $1 where id = $2`,
    [employees[0].id, ACTOR.karyawan],
  );

  return { products, productByCode, employees, boms, customers: customerRows, suppliers: supplierRows };
}
