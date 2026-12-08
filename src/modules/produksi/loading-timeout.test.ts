import assert from "node:assert/strict";
import { test } from "node:test";

import { denganBatasMuat } from "./loading-timeout.ts";

test("pemuatan mengembalikan hasil atau meneruskan kegagalan", async () => {
  assert.equal(await denganBatasMuat(Promise.resolve("data"), 100), "data");
  await assert.rejects(denganBatasMuat(Promise.reject(new Error("network")), 100), /network/);
});

test("pemuatan yang tidak selesai gagal setelah batas waktu", async () => {
  await assert.rejects(denganBatasMuat(new Promise(() => {}), 5), /Waktu pemuatan habis/);
});
