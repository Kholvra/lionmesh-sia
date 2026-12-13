/** Deterministic employee login emails: first.last@lionmesh.test. */
export function slugNama(nama) {
  return String(nama)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

/**
 * Collisions are resolved by NIK order: the lowest NIK keeps the plain slug,
 * the next gets `2`, then `3`, and so on.
 */
export function emailKaryawan(employees) {
  const urut = [...employees].sort((a, b) => a.nik.localeCompare(b.nik));
  const dipakai = new Set();
  const hasil = new Map();
  for (const karyawan of urut) {
    const dasar = slugNama(karyawan.nama) || "karyawan";
    let slug = dasar;
    let urutan = 2;
    while (dipakai.has(slug)) {
      slug = `${dasar}${urutan}`;
      urutan += 1;
    }
    dipakai.add(slug);
    hasil.set(karyawan.nik, `${slug}@lionmesh.test`);
  }
  return hasil;
}
