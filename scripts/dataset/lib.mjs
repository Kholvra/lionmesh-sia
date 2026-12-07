import { createHash } from "node:crypto";
import pg from "pg";
import { DB_URL, NAMESPACE, RNG_SEED } from "./config.mjs";

const NS_BYTES = Buffer.from(NAMESPACE.replaceAll("-", ""), "hex");

/** RFC 4122 v5-style UUID from a stable name. Same name always gives the same id. */
export function uuid(name) {
  const hash = createHash("sha1")
    .update(Buffer.concat([NS_BYTES, Buffer.from(String(name), "utf8")]))
    .digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Small deterministic PRNG. */
export function rng(seed = RNG_SEED) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(r, list) {
  return list[Math.floor(r() * list.length)];
}

export function int(r, min, max) {
  return min + Math.floor(r() * (max - min + 1));
}

export function money(value) {
  return Math.round(value);
}

export function jakarta(date, hour = 9) {
  return `${date}T${String(hour).padStart(2, "0")}:00:00+07:00`;
}

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function monthEnd(month) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export async function connect() {
  const client = new pg.Client({ connectionString: DB_URL });
  await client.connect();
  return client;
}

export async function insertRows(client, table, rows, chunkSize = 300) {
  if (!rows.length) return 0;
  const columns = Object.keys(rows[0]);
  for (const row of rows) {
    if (Object.keys(row).length !== columns.length) {
      throw new Error(`${table}: kolom tidak konsisten`);
    }
  }
  let inserted = 0;
  for (let offset = 0; offset < rows.length; offset += chunkSize) {
    const chunk = rows.slice(offset, offset + chunkSize);
    const values = [];
    const tuples = chunk.map((row) => {
      const marks = columns.map((column) => {
        values.push(row[column]);
        return `$${values.length}`;
      });
      return `(${marks.join(",")})`;
    });
    const text = `insert into public.${table} (${columns.join(",")}) values ${tuples.join(",")}`;
    await client.query(text, values);
    inserted += chunk.length;
  }
  return inserted;
}

export async function scalar(client, sql, params = []) {
  const result = await client.query(sql, params);
  return result.rows[0] ? Object.values(result.rows[0])[0] : null;
}
