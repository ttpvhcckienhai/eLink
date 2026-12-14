import { mkdir, readdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { randomToken, seal, unseal } from "./security.mjs";

const root = () => process.env.LOCAL_DATA_DIR || join(process.cwd(), ".local-data");
function local() {
  if (process.env.VERCEL && process.env.STORAGE_DRIVER === "local")
    throw Error("Local storage forbidden on Vercel");
  return process.env.STORAGE_DRIVER === "local";
}
function safe(p) {
  if (!/^[a-z]+\/[a-f0-9]+\.enc$/.test(p)) throw Error("Invalid storage path");
  return p;
}
async function blob() {
  return import("@vercel/blob");
}
export async function read(p) {
  safe(p);
  let raw;
  if (local()) {
    try {
      raw = await readFile(join(root(), p), "utf8");
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  } else {
    const r = await (await blob()).get(p, { access: "private", useCache: false });
    if (!r) return null;
    if (r.statusCode !== 200) throw Error("Blob read failed");
    raw = await new Response(r.stream).text();
  }
  return unseal(raw, p);
}
export async function write(p, v, create = false) {
  safe(p);
  const raw = seal(v, p);
  if (local()) {
    const f = join(root(), p);
    await mkdir(dirname(f), { recursive: true });
    if (create) {
      await writeFile(f, raw, { flag: "wx", mode: 0o600 });
    } else {
      const tmp = `${f}.${randomToken()}`;
      await writeFile(tmp, raw, { mode: 0o600 });
      await rename(tmp, f);
    }
  } else
    await (await blob()).put(p, raw, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: !create,
      contentType: "application/octet-stream",
    });
}
export async function remove(p) {
  safe(p);
  if (local()) {
    try {
      await unlink(join(root(), p));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  } else {
    const b = await blob();
    const r = await b.get(p, { access: "private", useCache: false });
    if (r) await b.del(r.blob.url);
  }
}
export async function scan(prefix) {
  let paths = [];
  if (local()) {
    try {
      paths = (await readdir(join(root(), prefix)))
        .filter((x) => /^[a-f0-9]+\.enc$/.test(x))
        .map((x) => `${prefix}/${x}`);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  } else {
    let cursor;
    do {
      const r = await (await blob()).list({ prefix: `${prefix}/`, cursor, limit: 100 });
      paths.push(...r.blobs.map((x) => x.pathname));
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
  }
  const out = [];
  for (let i = 0; i < paths.length; i += 10)
    out.push(...(await Promise.all(paths.slice(i, i + 10).map(read))));
  return out.filter(Boolean);
}
