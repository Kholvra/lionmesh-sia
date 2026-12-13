import assert from "node:assert/strict";
import test from "node:test";

import { seedMaster } from "./master.mjs";

test("pelanggan seed uses the database default for generated codes", async () => {
  const calls = [];
  const client = { query: async (sql, values) => { calls.push({ sql, values }); return { rows: [] }; } };
  const result = await seedMaster(client);
  const pelangganInsert = calls.find(({ sql }) => sql.startsWith("insert into public.pelanggan "));
  assert.ok(pelangganInsert);
  assert.equal(result.customers.length, 20);
  assert.doesNotMatch(pelangganInsert.sql.split(" values ")[0], /kode_pelanggan/);
});

import { emailKaryawan, slugNama } from "./accounts.mjs";

test("email karyawan deterministik dan tabrakan slug diberi sufiks NIK-order", () => {
  assert.equal(slugNama("Siti Nurhaliza"), "siti.nurhaliza");
  const emails = emailKaryawan([
    { nik: "3216010000000002", nama: "Siti Nurhaliza" },
    { nik: "3216010000000001", nama: "Siti Nurhaliza" },
    { nik: "3216010000000003", nama: "Siti Nurhaliza" },
  ]);
  assert.equal(emails.get("3216010000000001"), "siti.nurhaliza@lionmesh.test");
  assert.equal(emails.get("3216010000000002"), "siti.nurhaliza2@lionmesh.test");
  assert.equal(emails.get("3216010000000003"), "siti.nurhaliza3@lionmesh.test");
});

import { AS_OF } from "./config.mjs";
import { clampTimeline } from "./timeline.mjs";

test("clamp timeline hanya menggeser tanggal, tanpa menghapus mutasi", async () => {
  const calls = [];
  const client = {
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (sql.startsWith("select count")) return { rows: [{ n: 3 }] };
      return { rows: [] };
    },
  };
  const hasil = await clampTimeline(client, AS_OF);
  assert.deepEqual(hasil, { mutasi: 3, dokumen: 3 });
  const updates = calls.filter(({ sql }) => sql.startsWith("update"));
  assert.equal(updates.length, 2);
  assert.ok(updates.every(({ values }) => values[0] === AS_OF));
});
