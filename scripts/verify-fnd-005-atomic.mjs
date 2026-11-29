#!/usr/bin/env node
// FND-005 — bukti atomisitas dan idempotensi dengan DOKUMEN NYATA (bukan fixture sintetis).
//
// Jalankan dari root repo terhadap database lokal yang sudah dimigrasi + seed.
// Default Supabase lokal: postgresql://postgres:postgres@127.0.0.1:54322/postgres
//   node scripts/verify-fnd-005-atomic.mjs
//   SUPABASE_DB_URL=postgresql://...@127.0.0.1:<port>/<db> node scripts/verify-fnd-005-atomic.mjs
//
// Kredensial hanya dari environment (SUPABASE_DB_URL, fallback DB_URL dari lib/db-url.mjs);
// target dibatasi host lokal oleh validasiLokal. Fixture memakai UUID unik dan seluruh
// transaksi uji di-ROLLBACK, sehingga aman diulang pada database lokal standar.
//
// Jalur yang dibuktikan: `public.catat_qc_penerimaan` dipanggil oleh
// `catatQC()` di src/core/pengadaan/service.ts (Server Action QC penerimaan).
// Satu pemanggilan RPC = satu transaksi yang: mengubah qty_lulus item,
// memanggil `catat_mutasi_stok` (mutasi_stok + saldo_stok), `post_journal`,
// lalu `pindah_status_dokumen` (update dokumen + riwayat_status).
//
// Seluruh baris dibuat di dalam SATU transaksi uji dan di-ROLLBACK di akhir,
// sehingga skrip dapat diulang tanpa membersihkan tabel secara destruktif.

import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { assertGagal, buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
validasiLokal(
  DB_URL,
  "Verifikasi FND-005 atomic hanya boleh memakai endpoint database lokal.",
);

const client = new Client({ connectionString: DB_URL });
await client.connect();

const laporan = buatLaporan({
  gaya: "kurung",
  sertakanDetailPass: true,
  stderrSaatGagal: true,
});
const assert = assertGagal;
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

async function q(sql, params = []) {
  const hasil = await client.query(sql, params);
  return hasil.rows;
}

// Karena satu pernyataan yang gagal membatalkan seluruh transaksi, setiap
// kegagalan yang diharapkan diisolasi dengan savepoint sebelum di-rollback.
async function harusGagal(jalankan, potongan) {
  await q("savepoint fnd005_harapan_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await q("rollback to savepoint fnd005_harapan_gagal");
  assert(
    pesan.includes(potongan),
    `harap gagal dengan "${potongan}", dapat "${pesan || "<tanpa pesan>"}"`,
  );
  return pesan;
}

// SET tidak menerima parameter bind; UUID di sini berasal dari randomUUID().
function pakaiSesi(id) {
  return q(`set local request.jwt.claim.sub = '${id}'`);
}
function tanpaSesi() {
  return q("set local request.jwt.claim.sub = ''");
}

const unik = randomUUID().slice(0, 8).toUpperCase();
const TANGGAL_DOKUMEN = "2031-01-20";
const TANGGAL_BUTUH = "2031-02-01";
const JAM_QC = "2031-01-20 10:30:00 Asia/Jakarta";

async function buatUser(peran, label) {
  const id = randomUUID();
  const email = `fnd005atomic-${label}-${unik}@lionmesh.test`;
  await q(
    `insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', $1, 'authenticated', 'authenticated',
      $2, '', now(), '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('display_name', $3::text), now(), now(), '', '', '', ''
    )`,
    [id, email, label],
  );
  await q("update public.profiles set peran = $1, aktif = true where id = $2", [
    peran,
    id,
  ]);
  return id;
}

async function dokumen(dokumenId) {
  const [baris] = await q(
    `select id, status, versi::bigint as versi, nomor from public.dokumen where id = $1`,
    [dokumenId],
  );
  assert(baris, `dokumen ${dokumenId} tidak ditemukan`);
  return { ...baris, versi: Number(baris.versi) };
}

async function jalankanPr({ actor, baris, gudangId }) {
  const [barisHasil] = await q(
    `select public.ajukan_pr($1, $2, $3, $4::jsonb, $5, $6, $7) as hasil`,
    [
      actor,
      gudangId,
      TANGGAL_BUTUH,
      JSON.stringify(
        baris.map((item) => ({
          produk_id: item.produkId,
          satuan_id: item.satuanId,
          qty: item.qty,
        })),
      ),
      null,
      null,
      TANGGAL_DOKUMEN,
    ],
  );
  return barisHasil.hasil;
}

async function bangunPenerimaan({ master, aktor, qty, harga }) {
  const pr = await jalankanPr({
    actor: aktor.gudang,
    gudangId: master.gudang,
    baris: [
      { produkId: master.produk, satuanId: master.satuan, qty: String(qty) },
    ],
  });

  const prSebelum = await dokumen(pr.permintaan_id);
  await q("select public.periksa_pr($1, $2, $3)", [
    pr.permintaan_id,
    prSebelum.versi,
    aktor.purchasing,
  ]);
  const prSiap = await dokumen(pr.permintaan_id);
  await q("select public.setujui_dokumen($1, $2, $3)", [
    pr.permintaan_id,
    prSiap.versi,
    aktor.manajemen,
  ]);

  const prDisetujui = await dokumen(pr.permintaan_id);
  const [poHasil] = await q(
    `select public.buat_po($1, $2, $3, $4::jsonb, $5, $6) as hasil`,
    [
      pr.permintaan_id,
      prDisetujui.versi,
      master.pemasok,
      JSON.stringify([
        {
          produk_id: master.produk,
          qty: String(qty),
          harga_satuan: String(harga),
          ppn_persen: "0",
        },
      ]),
      TANGGAL_DOKUMEN,
      aktor.purchasing,
    ],
  );
  const po = poHasil.hasil;

  const [poItem] = await q(
    `select id from public.po_item where po_id = $1 order by urutan`,
    [po.po_id],
  );
  assert(poItem, "PO uji tidak memiliki baris");

  const poSebelum = await dokumen(po.po_id);
  const [terimaHasil] = await q(
    `select public.catat_penerimaan($1, $2, $3, $4, $5::jsonb, $6, $7) as hasil`,
    [
      po.po_id,
      poSebelum.versi,
      master.gudang,
      "PENUH",
      JSON.stringify([{ po_item_id: poItem.id, qty_diterima: String(qty) }]),
      TANGGAL_DOKUMEN,
      aktor.gudang,
    ],
  );
  const penerimaan = terimaHasil.hasil;

  const [item] = await q(
    `select id, qty_diterima::text as qty from public.penerimaan_item
      where penerimaan_id = $1 order by id`,
    [penerimaan.penerimaan_id],
  );
  assert(item, "penerimaan uji tidak memiliki baris");
  return {
    id: penerimaan.penerimaan_id,
    itemId: item.id,
    qtyDiterima: item.qty,
  };
}

async function qc({ penerimaanId, versi, baris, actor }) {
  const [hasil] = await q(
    `select public.catat_qc_penerimaan($1, $2, $3::jsonb, $4::timestamptz, $5) as hasil`,
    [
      penerimaanId,
      versi,
      JSON.stringify(baris),
      JAM_QC,
      actor,
    ],
  );
  return hasil.hasil;
}

async function snapshot(dokumenId, master) {
  const [baris] = await q(
    `select
      (select status from public.dokumen where id = $1) as status,
      (select versi::bigint from public.dokumen where id = $1) as versi,
      (select count(*)::int from public.mutasi_stok
        where sumber_tipe = 'PENERIMAAN_BARANG' and sumber_id = $1) as mutasi,
      (select coalesce(sum(qty), 0)::text from public.mutasi_stok
        where sumber_tipe = 'PENERIMAAN_BARANG' and sumber_id = $1) as qty_mutasi,
      (select coalesce(qty, 0)::text from public.saldo_stok
        where produk_id = $2 and gudang_id = $3) as qty_saldo,
      (select count(*)::int from public.jurnal
        where sumber_tipe = 'PENERIMAAN_BARANG' and sumber_id = $1) as jurnal,
      (select count(*)::int from public.riwayat_status
        where dokumen_id = $1 and aksi = 'QC') as riwayat_qc,
      (select coalesce(qty_lulus, 0)::text from public.penerimaan_item
        where penerimaan_id = $1) as qty_lulus`,
    [dokumenId, master.produk, master.gudang],
  );
  return { ...baris, versi: Number(baris.versi) };
}

try {
  await client.query("begin");
  const [versiDb] = await q("select version()");
  console.log("=== FND-005 — atomisitas & idempotensi dokumen nyata ===");
  console.log(`Database: ${versiDb.version}\n`);

  // Pastikan RPC nyata tersedia (bukan fixture).
  const [rpc] = await q(
    `select to_regprocedure(
      'public.catat_qc_penerimaan(uuid,bigint,jsonb,timestamptz,uuid)'
    ) as ada`,
  );
  assert(rpc.ada, "migrasi C-013/FND-005 belum terpasang pada database uji.");

  const aktor = {
    gudang: await buatUser("Gudang", "gudang"),
    purchasing: await buatUser("Purchasing", "purchasing"),
    manajemen: await buatUser("Manajemen", "manajemen"),
    qc: await buatUser("QC", "qc"),
    penjualan: await buatUser("Penjualan", "palsu"),
  };

  const [satuan] = await q(
    `insert into public.satuan (kode, nama) values ($1, $2) returning id`,
    [`F5A-SAT-${unik}`, "Satuan uji FND-005 atomic"],
  );
  const [produk] = await q(
    `insert into public.produk (kode, nama, satuan_dasar_id, aktif, tipe)
     values ($1, $2, $3, true, 'bahan') returning id`,
    [`F5A-PROD-${unik}`, "Produk uji FND-005 atomic", satuan.id],
  );
  const [gudang] = await q(
    `insert into public.gudang (kode, nama, aktif) values ($1, $2, true) returning id`,
    [`F5A-GDG-${unik}`, "Gudang uji FND-005 atomic"],
  );
  const [pemasok] = await q(
    `insert into public.pemasok (nama, termin_hari, aktif)
     values ($1, 30, true) returning id`,
    [`PT FND005 Atomic ${unik}`],
  );
  const master = {
    satuan: satuan.id,
    produk: produk.id,
    gudang: gudang.id,
    pemasok: pemasok.id,
  };

  console.log(
    `[SETUP] dokumen nyata tipe PENERIMAAN_BARANG, aktor QC ${aktor.qc} (dari sesi), aktor palsu ${aktor.penjualan}.\n`,
  );

  // ── (b) Peran salah, dokumen tidak sah, payload dipalsukan ──────────────
  const penerimaanA = await bangunPenerimaan({
    master,
    aktor,
    qty: "10",
    harga: "16",
  });
  const dokA = await dokumen(penerimaanA.id);
  assert(dokA.status === "DITERIMA", "fixture penerimaan harus berstatus DITERIMA");

  await catat(
    "AC-06/PRE-01",
    "peran klien (authenticated) ditolak memanggil catat_qc_penerimaan",
    async () => {
      await q("set local role authenticated");
      const pesan = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokA.versi,
            baris: [
              {
                penerimaan_item_id: penerimaanA.itemId,
                qty_lulus: penerimaanA.qtyDiterima,
              },
            ],
            actor: aktor.qc,
          }),
        "permission denied",
      );
      await q("reset role");
      return pesan.split("\n")[0];
    },
  );

  await catat(
    "PRE-01/B-01",
    "aktor bukan QC tanpa sesi ditolak oleh pengadaan_assert_peran",
    async () => {
      await tanpaSesi();
      const pesan = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokA.versi,
            baris: [
              {
                penerimaan_item_id: penerimaanA.itemId,
                qty_lulus: penerimaanA.qtyDiterima,
              },
            ],
            actor: aktor.penjualan,
          }),
        "Peran Anda tidak berwenang",
      );
      return pesan;
    },
  );

  await catat(
    "PRE-02/B-01",
    "dokumen tidak sah, versi basi, baris asing, dan qty lulus berlebih ditolak",
    async () => {
      const docAsing = randomUUID();
      const m1 = await harusGagal(
        () =>
          qc({
            penerimaanId: docAsing,
            versi: 0,
            baris: [{ penerimaan_item_id: penerimaanA.itemId, qty_lulus: "1" }],
            actor: aktor.qc,
          }),
        "Penerimaan tidak ditemukan",
      );
      const m2 = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokA.versi + 1,
            baris: [
              {
                penerimaan_item_id: penerimaanA.itemId,
                qty_lulus: penerimaanA.qtyDiterima,
              },
            ],
            actor: aktor.qc,
          }),
        "sudah diproses oleh pengguna lain",
      );
      const m3 = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokA.versi,
            baris: [{ penerimaan_item_id: randomUUID(), qty_lulus: "1" }],
            actor: aktor.qc,
          }),
        "bukan milik penerimaan ini",
      );
      const m4 = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokA.versi,
            baris: [{ penerimaan_item_id: penerimaanA.itemId, qty_lulus: "99" }],
            actor: aktor.qc,
          }),
        "melebihi qty diterima",
      );
      return [m1, m2, m3, m4].map((m) => m.split("\n")[0]).join(" | ");
    },
  );

  const sebelumSah = await snapshot(penerimaanA.id, master);
  assert(
    sebelumSah.status === "DITERIMA" && sebelumSah.mutasi === 0,
    "penolakan tidak boleh mengubah dokumen atau membuat mutasi",
  );

  // ── (a) Jalur sah: aktor berasal dari SES, payload actor dipalsukan ─────
  await catat(
    "AC-05/POST-01/PRE-01",
    "satu RPC mengubah status dokumen + mutasi + saldo + jurnal secara atomik; aktor dari sesi",
    async () => {
      await pakaiSesi(aktor.qc);
      const hasil = await qc({
        penerimaanId: penerimaanA.id,
        versi: dokA.versi,
        baris: [
          {
            penerimaan_item_id: penerimaanA.itemId,
            qty_lulus: penerimaanA.qtyDiterima,
          },
        ],
        actor: aktor.penjualan, // palsu: harus dikalahkan auth.uid()
      });
      const sesudah = await snapshot(penerimaanA.id, master);
      assert(sesudah.status === "QC_LULUS", `status ${sesudah.status}`);
      assert(sesudah.versi === dokA.versi + 1, "versi dokumen harus naik 1");
      assert(sesudah.mutasi === 1, `mutasi ${sesudah.mutasi}`);
      assert(sesudah.qty_mutasi === "10.0000", `qty_mutasi ${sesudah.qty_mutasi}`);
      assert(sesudah.qty_saldo === "10.0000", `qty_saldo ${sesudah.qty_saldo}`);
      assert(sesudah.jurnal === 1, `jurnal ${sesudah.jurnal}`);
      assert(sesudah.riwayat_qc === 1, `riwayat QC ${sesudah.riwayat_qc}`);
      assert(sesudah.qty_lulus === "10.0000", `qty_lulus ${sesudah.qty_lulus}`);

      const [audit] = await q(
        `select created_by::text as created_by from public.mutasi_stok
          where sumber_tipe = 'PENERIMAAN_BARANG' and sumber_id = $1`,
        [penerimaanA.id],
      );
      assert(
        audit.created_by === aktor.qc,
        `actor mutasi ${audit.created_by} bukan actor sesi ${aktor.qc}`,
      );
      const [jmlJurnal] = await q(
        `select count(*)::int as n from public.jurnal
          where sumber_tipe = 'PENERIMAAN_BARANG' and sumber_id = $1
            and created_by = $2`,
        [penerimaanA.id, aktor.qc],
      );
      assert(jmlJurnal.n === 1, "jurnal harus memakai actor sesi");
      assert(hasil.total_nilai === "160.00", `total_nilai ${hasil.total_nilai}`);
      return `status DITERIMA→QC_LULUS; mutasi+saldo 10; jurnal 160.00; actor=${aktor.qc}`;
    },
  );

  // ── (c) Permintaan ulang / replay ───────────────────────────────────────
  const sesudahSah = await snapshot(penerimaanA.id, master);
  await catat(
    "IDEM-01",
    "replay dengan versi lama ditolak; tidak ada mutasi/jurnal ganda",
    async () => {
      await pakaiSesi(aktor.qc);
      const pesan = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokA.versi,
            baris: [
              {
                penerimaan_item_id: penerimaanA.itemId,
                qty_lulus: penerimaanA.qtyDiterima,
              },
            ],
            actor: aktor.qc,
          }),
        "sudah diproses oleh pengguna lain",
      );
      const kini = await snapshot(penerimaanA.id, master);
      assert(
        JSON.stringify(kini) === JSON.stringify(sesudahSah),
        "replay mengubah keadaan dokumen/stok",
      );
      return pesan.split("\n")[0];
    },
  );

  await catat(
    "IDEM-02",
    "replay dengan versi terbaru ditolak oleh guard status; stok tetap",
    async () => {
      await pakaiSesi(aktor.qc);
      const dokTerbaru = await dokumen(penerimaanA.id);
      const pesan = await harusGagal(
        () =>
          qc({
            penerimaanId: penerimaanA.id,
            versi: dokTerbaru.versi,
            baris: [
              {
                penerimaan_item_id: penerimaanA.itemId,
                qty_lulus: penerimaanA.qtyDiterima,
              },
            ],
            actor: aktor.qc,
          }),
        "QC hanya bisa dicatat pada penerimaan berstatus DITERIMA",
      );
      const kini = await snapshot(penerimaanA.id, master);
      assert(
        JSON.stringify(kini) === JSON.stringify(sesudahSah),
        "replay dengan versi terbaru menggandakan mutasi",
      );
      return pesan.split("\n")[0];
    },
  );

  console.log(
    "[FINDING] IDEM-03: tidak ada kunci idempotensi eksplisit pada catat_qc_penerimaan/\n" +
    "          catat_mutasi_stok. Idempotensi bersifat state-based (status DITERIMA + versi\n" +
    "          + SELECT ... FOR UPDATE pada penerimaan): retry gagal dengan error, bukan no-op.\n" +
    "          Putusan tech lead diperlukan untuk retry otomatis (error vs no-op).\n",
  );

  // ── (a) Rollback: kegagalan di tengah/rakhir tidak menyisakan efeksemi ──
  await tanpaSesi();
  const penerimaanB = await bangunPenerimaan({
    master,
    aktor,
    qty: "7",
    harga: "20",
  });
  const dokB = await dokumen(penerimaanB.id);
  await pakaiSesi(aktor.qc);
  const sebelumB = await snapshot(penerimaanB.id, master);

  await q(
    `create function pg_temp.fnd005_fail() returns trigger language plpgsql as $$
      begin raise exception 'fnd005 gagal disengaja'; end $$`,
  );

  for (const tabel of ["mutasi_stok", "jurnal", "riwayat_status"]) {
    await q(
      `create trigger fnd005_fail before insert on public.${tabel}
        for each row execute function pg_temp.fnd005_fail()`,
    );
    await catat(
      `AC-05/ROLLBACK-${tabel.toUpperCase()}`,
      `gagal saat insert ${tabel}: status, mutasi, saldo, jurnal, dan riwayat tidak berubah`,
      async () => {
        const pesan = await harusGagal(
          () =>
            qc({
              penerimaanId: penerimaanB.id,
              versi: dokB.versi,
              baris: [
                {
                  penerimaan_item_id: penerimaanB.itemId,
                  qty_lulus: penerimaanB.qtyDiterima,
                },
              ],
              actor: aktor.qc,
            }),
          "fnd005 gagal disengaja",
        );
        const kini = await snapshot(penerimaanB.id, master);
        assert(
          JSON.stringify(kini) === JSON.stringify(sebelumB),
          `perubahan parsial terdeteksi setelah gagal di ${tabel}: ${JSON.stringify(kini)}`,
        );
        return pesan.split("\n")[0];
      },
    );
    await q(`drop trigger fnd005_fail on public.${tabel}`);
  }

  console.log(
    "[FINDING] ATOM-04: trigger riwayat_status gagal SETelah UPDATE dokumen; \n" +
    "          rollback mengembalikan status ke DITERIMA dan menghapus mutasi+jurnal.\n" +
    "          Ini membuktikan status dokumen dan mutasi berada dalam satu transaksi \n" +
    "          pada jalur RPC catat_qc_penerimaan.\n",
  );
  console.log(
    "[FINDING] ATOM-05: jalur Server Action catatQcReturAction (retur penjualan)\n" +
    "          tidak memakai satu transaksi: catatMutasi, postJournal, dan\n" +
    "          pindahStatusDokumen dipanggil terpisah. Tidak dibuktikan oleh skrip ini;\n" +
    "          perlu keputusan tech lead untuk menyatukannya.\n",
  );

  console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus. Semua baris uji di-rollback.\n`);
} catch (error) {
  process.exitCode = 1;
  console.error(
    "\n[FAILED] verifikasi FND-005 atomic:",
    error instanceof Error ? error.message : String(error),
    "\n",
  );
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}
