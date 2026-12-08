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
