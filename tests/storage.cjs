const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const origin = "https://seubeat.example",
  rollback = Error("rollback");
Object.assign(process.env, {
  NODE_ENV: "production",
  HOST: "127.0.0.1",
  PORT: "0",
  DATA_DIR: "storage",
  ORIGIN: origin,
  CHECKOUT_ENABLED: "no",
});
const db = require("../database")(null),
  storage = require("../storage");
async function test() {
  await db.transaction(async () => {
    const user = async (role) => {
      const token = crypto.randomBytes(16).toString("hex");
      const { id } = await db.one(
        "INSERT INTO users(name,email,pass,role) VALUES(?,?,?,?) RETURNING id",
        token,
        token + "@example.invalid",
        "disabled",
        role,
      );
      await db.run(
        "INSERT INTO sessions VALUES(?,?,?)",
        crypto.createHash("sha256").update(token).digest("hex"),
        id,
        Date.now() + 120000,
      );
      return { id, cookie: "sb=" + token };
    };
    const seller = await user("Admin"),
      buyer = await user("Artista");
    const server = await require("../server")(db);
    await require("node:events").once(server, "listening");
    let product;
    try {
      const base = "http://127.0.0.1:" + server.address().port + "/api/";
      const preview = fs.readFileSync("public/assets/beat0.wav"),
        master = fs.readFileSync("public/assets/beat1.wav");
      const form = new FormData();
      for (const [k, v] of Object.entries({
        name: "Teste privado",
        genre: "Funk",
        type: "Beat",
        key: "Am",
        bpm: 120,
        price: 10,
        exclusive: 100,
        tags: "dance",
        rights: "Teste",
      }))
        form.append(k, v);
      form.append("preview", new Blob([preview]), "preview.wav");
      form.append("master", new Blob([master]), "master.wav");
      const upload = await fetch(base + "products", {
        method: "POST",
        headers: { cookie: seller.cookie, origin, "x-seubeat": "1" },
        body: form,
      });
      product = await db.one("SELECT * FROM products WHERE owner=?", seller.id);
      assert.equal(upload.status, 200, await upload.text());
      assert.equal(
        Number(product.storage_bytes),
        preview.length + master.length,
      );
      const r = await fetch(base + "audio/" + product.id, {
        headers: { Range: "bytes=128-511" },
      });
      assert.equal(r.status, 206);
      assert.ok(
        Buffer.from(await r.arrayBuffer()).equals(preview.subarray(128, 512)),
      );
      const code = crypto.randomUUID();
      await db.run(
        "INSERT INTO orders(code,batch,buyer,seller,pid,license,amount,fee,state,terms) VALUES(?,?,?,?,?,?,?,?,'Pago',?)",
        code,
        crypto.randomUUID(),
        buyer.id,
        seller.id,
        product.id,
        "Basic",
        1000,
        0,
        "Teste",
      );
      const url = base + "download/" + code;
      assert.equal((await fetch(url)).status, 401);
      assert.equal(
        (await fetch(url, { headers: { cookie: seller.cookie } })).status,
        403,
      );
      const paid = await fetch(url, { headers: { cookie: buyer.cookie } });
      assert.equal(paid.status, 200);
      assert.ok(Buffer.from(await paid.arrayBuffer()).equals(master));
      const direct = await fetch(
        "https://lwvikgedmdjkdqburvjs.supabase.co/storage/v1/object/public/seubeat-masters/" +
          product.file,
      );
      assert.ok(!direct.ok);
      console.log(
        "Upload, Range 206, bloqueio 401/403, compra autorizada e privacidade OK",
      );
    } finally {
      server.close();
      if (product)
        await Promise.all([
          storage.remove("preview", product.preview),
          storage.remove("master", product.file),
        ]);
    }
    throw rollback;
  });
}
test()
  .catch((e) => {
    if (e !== rollback) {
      console.error(e.message, e.code);
      process.exitCode = 1;
    }
  })
  .finally(db.close);
