const { openAsBlob } = require("node:fs");
const { pipeline } = require("node:stream/promises");
const types = { wav: "audio/wav", mp3: "audio/mpeg", zip: "application/zip" };
const buckets = { preview: "seubeat-previews", master: "seubeat-masters" };
const base = "https://lwvikgedmdjkdqburvjs.supabase.co/storage/v1/";
function request(path, options = {}) {
  const apikey = process.env.SB_STORAGE_KEY;
  if (!apikey?.startsWith("sb_secret_"))
    throw Error("Configure SB_STORAGE_KEY");
  return fetch(base + path, {
    redirect: "error",
    signal: AbortSignal.timeout(180000),
    ...options,
    headers: { apikey, ...options.headers },
  });
}
async function provision() {
  for (const [kind, id] of Object.entries(buckets)) {
    const config = {
      id,
      name: id,
      public: false,
      file_size_limit: kind === "preview" ? 15000000 : 50000000,
      allowed_mime_types:
        kind === "preview" ? [types.wav, types.mp3] : Object.values(types),
    };
    const all = await request("bucket");
    if (!all.ok) throw Error("Storage " + all.status);
    if (!(await all.json()).some((x) => x.id === id)) {
      const result = await request("bucket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (!result.ok) throw Error("Bucket " + result.status);
    }
    const actual = await (await request("bucket/" + id)).json();
    if (
      actual.public !== false ||
      Number(actual.file_size_limit) !== config.file_size_limit
    )
      throw Error("Configuração inesperada " + id);
    console.log(id, "privado", actual.file_size_limit);
  }
}
function mime(key) {
  if (!/^[a-f0-9-]{36}\.(mp3|wav|zip)$/.test(key))
    throw Error("Arquivo inválido");
  return types[key.split(".").pop()];
}
async function put(kind, file) {
  const key = file.filename;
  const r = await request("object/" + buckets[kind] + "/" + key, {
    method: "POST",
    headers: { "Content-Type": mime(key), "x-upsert": "false" },
    body: await openAsBlob(file.path),
  });
  if (!r.ok) throw Error("Storage upload " + r.status);
  await r.body.cancel();
}
async function remove(kind, key) {
  mime(key);
  const r = await request("object/" + buckets[kind], {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [key] }),
  });
  if (!r.ok) throw Error("Storage cleanup " + r.status);
  await r.body.cancel();
}
async function deliver(req, res, kind, key, download) {
  const type = mime(key);
  const headers = {};
  if (req.headers.range) {
    if (!/^bytes=(?:\d+-\d*|-\d+)$/.test(req.headers.range))
      return res.sendStatus(416);
    headers.Range = req.headers.range;
  }
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  try {
    const r = await request(
      "object/authenticated/" + buckets[kind] + "/" + key,
      {
        headers,
        method: req.method === "HEAD" ? "HEAD" : "GET",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(180000),
        ]),
      },
    );
    if (!r.ok) {
      await r.body?.cancel();
      return res.sendStatus(r.status === 416 ? 416 : 502);
    }
    res
      .status(r.status)
      .set({
        "Content-Type": type,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store",
        "Cross-Origin-Resource-Policy": "same-origin",
      });
    if (download) res.attachment(download);
    for (const h of ["content-length", "content-range"])
      if (r.headers.has(h)) res.set(h, r.headers.get(h));
    if (!r.body) return res.end();
    await pipeline(r.body, res);
  } catch (err) {
    if (!res.destroyed) throw err;
  }
}
module.exports = { put, remove, deliver, provision };
if (require.main === module)
  provision().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
