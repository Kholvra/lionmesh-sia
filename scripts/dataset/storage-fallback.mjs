import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const image = "ghcr.io/supabase/storage-api:v1.96.0";

function docker(args) {
  return execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

// The local storage-api image can lag the database schema (error 42P10).
// A temporary container on the same volume and network is the documented
// fallback used by the previous seed tooling.
export async function localStorageFallback(key, bucket) {
  if (!/^[a-z0-9-]+$/.test(bucket)) throw new Error("Nama bucket tidak valid.");
  const workdir = process.env.SIAP_SUPABASE_WORKDIR ?? ".";
  const config = await readFile(join(workdir, "supabase/config.toml"), "utf8");
  const project = config.match(/^project_id\s*=\s*"([a-zA-Z0-9_-]+)"/m)?.[1];
  if (!project) throw new Error("ID proyek Supabase lokal tidak ditemukan.");
  try {
    docker(["image", "inspect", image]);
  } catch {
    throw new Error("Image storage fallback belum tersedia; jalankan docker pull.");
  }
  let original;
  try {
    original = JSON.parse(docker(["inspect", `supabase_storage_${project}`]))[0];
  } catch {
    throw new Error("Kontainer Storage lokal tidak ditemukan.");
  }
  const volume = original.Mounts.find(
    (mount) => mount.Destination === "/mnt" && mount.Type === "volume",
  )?.Name;
  const network = Object.keys(original.NetworkSettings.Networks)[0];
  if (!volume || !network) throw new Error("Volume atau jaringan Storage tidak ditemukan.");
  const name = `siap-seed-storage-${randomUUID().slice(0, 8)}`;
  const dir = await mkdtemp(join(tmpdir(), "siap-storage-"));
  let running = false;
  try {
    const envFile = join(dir, "env");
    await writeFile(envFile, `${original.Config.Env.join("\n")}\n`, { mode: 0o600 });
    docker([
      "run", "-d", "--name", name, "--network", network, "--env-file", envFile,
      "-v", `${volume}:/mnt`, "-p", "127.0.0.1::5000", image,
    ]);
    running = true;
    const port = docker(["port", name, "5000/tcp"]).match(/:(\d+)$/)?.[1];
    if (!port) throw new Error("Port Storage sementara tidak ditemukan.");
    const base = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      try {
        const response = await fetch(`${base}/status`);
        if (response.status < 500) {
          ready = true;
          break;
        }
      } catch {
        // Wait for the local process to bind its port.
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!ready) throw new Error("Storage sementara tidak siap.");
    return {
      storage: {
        async upload(path, body, options) {
          const response = await fetch(`${base}/object/${bucket}/${path}`, {
            method: "POST",
            headers: {
              authorization: `Bearer ${key}`,
              apikey: key,
              "content-type": options.contentType,
              "x-upsert": "true",
            },
            body,
          });
          return { error: response.ok ? null : { message: `HTTP ${response.status}` } };
        },
      },
      close() {
        try {
          docker(["rm", "-f", name]);
        } catch {
          process.stderr.write(`[dataset] Hapus kontainer sementara ${name} manual.\n`);
        }
      },
    };
  } catch (error) {
    if (running) {
      try {
        docker(["rm", "-f", name]);
      } catch {
        // Preserve the original failure.
      }
    }
    throw error;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
