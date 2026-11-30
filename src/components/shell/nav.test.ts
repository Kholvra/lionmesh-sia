import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  NAV_ALIASES,
  NAV_CYCLES,
  NAV_LEAVES,
  NAV_UTILITY,
  type NavItem,
} from "./nav.ts";

const APP_DIR = fileURLToPath(new URL("../../app/(app)/", import.meta.url));

function kumpulkanRute(direktori: string, awalan = "/"): string[] {
  return readdirSync(direktori, { withFileTypes: true }).flatMap((entri) => {
    if (entri.isDirectory()) {
      return kumpulkanRute(
        `${direktori}/${entri.name}`,
        `${awalan}${entri.name}/`,
      );
    }
    return entri.name === "page.tsx" ? [awalan] : [];
  });
}

const RUTE = kumpulkanRute(APP_DIR);

/** A dynamic segment such as [laporan] resolves any one concrete segment. */
function ruteMengarah(rute: string, href: string): boolean {
  const bagianRute = rute.split("/").filter(Boolean);
  const bagianHref = href.split("/").filter(Boolean);
  return (
    bagianRute.length === bagianHref.length &&
    bagianRute.every((bagian, indeks) =>
      /^\[.+\]$/.test(bagian)
        ? bagianHref[indeks].length > 0
        : bagian === bagianHref[indeks],
    )
  );
}

function punyaHalaman(item: NavItem): boolean {
  const kandidat = [item.href, ...(NAV_ALIASES[item.href] ?? [])];
  return kandidat.some((href) => RUTE.some((rute) => ruteMengarah(rute, href)));
}

// Cycle rows are accordion headers (D-69), not navigable pages; only their
// children and the leaf/utility links are expected to resolve to a page.tsx.
const NAV_TAUTAN: readonly NavItem[] = [
  ...NAV_CYCLES.flatMap((cycle) => cycle.children),
  ...NAV_LEAVES,
  ...NAV_UTILITY,
];

test("setiap item nav tersedia memiliki route nyata", () => {
  for (const item of NAV_TAUTAN.filter((kandidat) => kandidat.tersedia)) {
    assert.ok(
      punyaHalaman(item),
      `${item.label} (${item.href}) bertanda tersedia tetapi tidak memiliki page.tsx`,
    );
  }
});

test("tujuh layar F03 tersedia dan memakai slug implementasi", () => {
  const tersedia = NAV_TAUTAN.filter((item) => item.tersedia).map((item) => item.href);
  for (const href of [
    "/pengeluaran/purchase-order",
    "/pengeluaran/penerimaan",
    "/pengeluaran/invoice-pemasok",
    "/penggajian/presensi",
    "/penggajian/periode",
    "/penggajian/payroll",
    "/penggajian/pembayaran",
  ]) {
    assert.ok(tersedia.includes(href), `${href} harus tersedia di nav`);
  }

  for (const slugLama of [
    "/pengeluaran/po",
    "/pengeluaran/faktur",
    "/penggajian/hitung",
  ]) {
    assert.ok(
      !NAV_TAUTAN.some((item) => item.href === slugLama),
      `${slugLama} adalah slug lama yang tidak boleh dipakai lagi`,
    );
  }
});

test("penggajian menampilkan semua pintu masuk layar yang sudah ada", () => {
  const tersedia = NAV_TAUTAN.filter((item) => item.tersedia).map((item) => item.href);
  for (const href of [
    "/penggajian/rekap",
    "/penggajian/lembur",
    "/penggajian/slip",
    "/penggajian/impor",
  ]) {
    assert.ok(tersedia.includes(href), `${href} harus tersedia di nav`);
  }

  assert.ok(
    !NAV_TAUTAN.some((item) => item.href === "/penggajian/daftar-gaji"),
    "Daftar gaji tidak punya route dan tidak boleh tampil di nav",
  );
});
