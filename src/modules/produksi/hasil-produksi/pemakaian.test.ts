import assert from "node:assert/strict";
import test from "node:test";

import { pilihPengeluaranAktif, perluKonfirmasiPemakaian } from "./pemakaian.ts";

test("pemakaian terkonfirmasi tetap bisa dipilih untuk resume hasil", () => {
  const terpilih = pilihPengeluaranAktif(
    [{ id: "p1", sudahDikonfirmasi: true }],
    "",
  );
  assert.equal(terpilih?.id, "p1");
  assert.equal(perluKonfirmasiPemakaian(terpilih!), false);
});

test("pemakaian belum dikonfirmasi tetap diprioritaskan", () => {
  const terpilih = pilihPengeluaranAktif(
    [
      { id: "p1", sudahDikonfirmasi: true },
      { id: "p2", sudahDikonfirmasi: false },
    ],
    "p1",
  );
  assert.equal(terpilih?.id, "p2");
  assert.equal(perluKonfirmasiPemakaian(terpilih!), true);
});
