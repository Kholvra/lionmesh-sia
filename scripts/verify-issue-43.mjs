import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import ts from 'typescript';
const localRequire = createRequire(import.meta.url);
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (id, ...rest) {
  return originalResolve.call(this, id.startsWith('@/') ? `${process.cwd()}/src/${id.slice(2)}` : id, ...rest);
};
localRequire.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText, filename);
const { listBomVersi, listBiayaEvent, hitungHppProduksi } = localRequire('../src/core/produksi/queries.ts');
const { listPermintaanPembelianItems } = localRequire('../src/core/pengadaan/queries.ts');

function mockClient(tables, cap = 1000, failPage = false) {
  const calls = [];
  return {
    calls,
    from(table) {
      const orders = [];
      let filter;
      return {
        select() { return this; },
        in(column, ids) { filter = [column, ids]; return this; },
        order(column, options) { orders.push([column, options.ascending]); return this; },
        range(start, end) {
          calls.push({ table, start, filter });
          if (failPage && start > 0) return Promise.resolve({ data: null, count: null, error: { message: 'page failed' } });
          const rows = (tables[table] || []).filter(row => !filter || filter[1].includes(row[filter[0]]));
          rows.sort((a, b) => {
            for (const [key, ascending] of orders) {
              const cmp = typeof a[key] === 'number' ? a[key] - b[key] : String(a[key]).localeCompare(String(b[key]));
              if (cmp) return ascending ? cmp : -cmp;
            }
            return 0;
          });
          return Promise.resolve({ data: rows.slice(start, Math.min(end + 1, start + cap)), count: rows.length, error: null });
        },
      };
    },
  };
}
const row = (i) => ({ id: `event-${String(i).padStart(5, '0')}`, wo_id: 'wo', jenis: 'BAHAN', sumber_tipe: 'x', sumber_id: 's', jurnal_id: 'j', nominal: '1', tanggal: '2026-01-01', keterangan: null, created_at: '2026-01-01' });
const version = (i) => ({ id: `version-${String(i).padStart(4, '0')}`, bom_id: 'bom', produk_id: 'product', versi: i, berlaku_dari: `2020-01-${String(i % 28 + 1).padStart(2, '0')}`, toleransi_scrap: '0', toleransi_reject: '0', created_by: null, created_at: '2020-01-01' });
(async () => {
  for (const n of [0, 999, 1000, 1001, 2000]) {
    const client = mockClient({ biaya_produksi_event: Array.from({ length: n }, (_, i) => row(i)) }, 600);
    const result = await listBiayaEvent(client, ['wo']);
    assert.equal(result.ok, true);
    assert.equal(result.data.length, n);
    assert.equal(new Set(result.data.map(x => x.id)).size, n);
  }
  const failed = await listBiayaEvent(mockClient({ biaya_produksi_event: Array.from({ length: 1001 }, (_, i) => row(i)) }, 1000, true), ['wo']);
  assert.deepEqual(failed, { ok: false, message: 'page failed' });
  const versions = Array.from({ length: 1001 }, (_, i) => version(i));
  const components = Array.from({ length: 1001 }, (_, i) => ({
    id: `component-${String(i).padStart(4, '0')}`, versi_id: versions[i].id,
    komponen_produk_id: 'bahan', satuan_id: 'satuan', qty_per_unit: '1', urutan: 1,
  }));
  const result = await listBomVersi(mockClient({ bom_versi: versions, produk_komponen: components }, 600));
  assert.equal(result.ok, true);
  assert.equal(result.data.length, 1001);
  assert.equal(new Set(result.data.map(x => x.id)).size, 1001);
  assert.equal(result.data.flatMap(x => x.komponen).length, 1001);
  const event = [
    { ...row(1), jenis: 'BAHAN', nominal: '100' },
    { ...row(2), jenis: 'TKL', nominal: '30' },
    { ...row(3), jenis: 'KERUGIAN', nominal: '5' },
    { ...row(4), jenis: 'PENYESUAIAN_HPP', sumber_tipe: 'PEMAKAIAN_BAHAN', nominal: '7' },
  ];
  const hpp = hitungHppProduksi({ dokumen_id: 'wo', nomor: 'SPK', status: 'BERJALAN' }, event,
    [{ qc: { qty_lulus: '8' } }]);
  assert.equal(hpp.total, '118.00');
  assert.equal(hpp.hppPerUnit, '14.75');
  const dataset120 = versions.slice(0, 120);
  const localShape = mockClient({ bom_versi: dataset120, produk_komponen: components.slice(0, 120) });
  const bom120 = await listBomVersi(localShape);
  assert.equal(bom120.ok, true);
  assert.equal(bom120.data.length, 120);
  assert.equal(localShape.calls.length, 3);
  const ids = Array.from({ length: 201 }, (_, i) => `wo-${i}`);
  const client = mockClient({ biaya_produksi_event: [] });
  assert.equal((await listBiayaEvent(client, ids)).ok, true);
  assert.equal(client.calls.length, 3);
  const duplicate = mockClient({ biaya_produksi_event: [{ ...row(0), wo_id: 'wo-0' }] });
  const deduplicated = await listBiayaEvent(duplicate, [...ids, 'wo-0']);
  assert.equal(deduplicated.ok, true);
  assert.equal(deduplicated.data.length, 1);
  const purchases = Array.from({ length: 1001 }, (_, i) => ({
    id: `item-${String(i).padStart(4, '0')}`, permintaan_id: 'pr-0', produk_id: 'p', satuan_id: 's', qty: '1', urutan: i,
  }));
  const purchaseClient = mockClient({ permintaan_pembelian_item: purchases }, 600);
  const purchaseItems = await listPermintaanPembelianItems(purchaseClient, ['pr-0']);
  assert.equal(purchaseItems.ok, true);
  assert.equal(purchaseItems.data.length, 1001);
  assert.equal(new Set(purchaseItems.data.map(x => x.id)).size, 1001);
  const purchaseError = await listPermintaanPembelianItems(mockClient({ permintaan_pembelian_item: purchases }, 600, true), ['pr-0']);
  assert.equal(purchaseError.ok, false);
  console.log('PASS: 0/999/1000/1001/2000 rows, server cap 600, page failure, 1001 BOM and components, HPP, 120 BOM in 3 queries, 201 IDs in 3 batches, 1001 purchase items and page error');
})().catch(error => { console.error(error); process.exitCode = 1; });
