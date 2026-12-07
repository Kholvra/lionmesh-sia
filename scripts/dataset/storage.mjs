import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { connect } from "./lib.mjs";
import { localStorageFallback } from "./storage-fallback.mjs";

const BUCKET = "bukti-transfer";
const FIXTURE = "scripts/dataset/fixtures/bukti-transfer.png";

function localEnv() {
  const output = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
    encoding: "utf8",
  });
  const read = (name) => output.match(new RegExp(`^${name}="([^"]+)"$`, "m"))?.[1];
  const url = read("API_URL");
  const key = read("SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Supabase Storage lokal tidak tersedia.");
  if (!["127.0.0.1", "localhost", "::1"].includes(new URL(url).hostname)) {
    throw new Error("Unggah lampiran hanya untuk stack lokal.");
  }
  return { url, key };
}

export async function uploadBuktiTransfer(client) {
  const { url, key } = localEnv();
  const storage = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  const buckets = await storage.listBuckets();
  if (buckets.error) throw new Error(`Bucket tidak terbaca: ${buckets.error.message}`);
  if (!buckets.data.some((bucket) => bucket.name === BUCKET)) {
    const created = await storage.createBucket(BUCKET, { public: false });
    if (created.error) throw new Error(`Bucket ${BUCKET} gagal dibuat: ${created.error.message}`);
  }

  const paths = (await client.query(
    "select distinct bukti_transfer_path from public.pembayaran_pemasok where bukti_transfer_path is not null order by 1",
  )).rows.map((row) => row.bukti_transfer_path);
  const body = readFileSync(FIXTURE);
  let uploaded = 0;
  const failed = [];
  let active = {
    upload: (path, data, options) => storage.from(BUCKET).upload(path, data, options),
  };
  let fallback = null;
  try {
    for (const path of paths) {
      let result = await active.upload(path, body, {
        contentType: "image/png",
        upsert: true,
      });
      if (result.error?.message.includes("42P10")) {
        if (!fallback) fallback = await localStorageFallback(key, BUCKET);
        active = fallback.storage;
        result = await active.upload(path, body, { contentType: "image/png" });
      }
      if (result.error) failed.push(`${path}: ${result.error.message}`);
      else uploaded += 1;
    }
  } finally {
    fallback?.close();
  }
  return { uploaded, failed, total: paths.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const client = await connect();
  try {
    const result = await uploadBuktiTransfer(client);
    process.stdout.write(`[dataset] lampiran ${result.uploaded}/${result.total}\n`);
    if (result.failed.length) {
      process.stderr.write(`[dataset] gagal: ${result.failed.join("; ")}\n`);
      process.exitCode = 1;
    }
  } finally {
    await client.end();
  }
}
