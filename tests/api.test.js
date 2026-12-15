const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { spawn, execFileSync } = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
test("Produtor, artista, exclusividade, arquivo privado e administração", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-"));
  const port = 32984,
    origin = "http://localhost:" + port,
    env = {
      ...process.env,
      PORT: port,
      ORIGIN: origin,
      HOST: "127.0.0.1",
      DATA_DIR: dir,
      NODE_ENV: "test",
      ADMIN_EMAIL: "admin@example.org",
      ADMIN_PASSWORD: "password-test",
    };
  execFileSync(process.execPath, ["server.js", "admin"], { env });
  const server = spawn(process.execPath, ["server.js"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (server.exitCode === null) {
      const end = require("events").once(server, "exit");
      server.kill();
      await end;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await require("events").once(server.stdout, "data");
  function request(c, url, b) {
    return fetch(origin + "/api/" + url, {
      method: b ? "POST" : "GET",
      headers: {
        cookie: c,
        origin,
        "x-seubeat": "1",
        ...(b instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
      },
      body: b instanceof FormData ? b : JSON.stringify(b),
    });
  }
  async function login(name, role) {
    const r = await request("", "auth", {
      action: role ? "register" : "login",
      name,
      email: name + "@example.org",
      password: "password-test",
      role,
    });
    assert.equal(r.status, 200);
    return r.headers.get("set-cookie").split(";")[0];
  }
  const producer = await login("DJTest", "Produtor"),
    buyer = await login("Tester", "Artista"),
    other = await login("Other", "Artista"),
    admin = await login("admin");
  const state = (c) => request(c, "state").then((r) => r.json());
  const f = new FormData();
  for (const [k, v] of Object.entries({
    name: "Som",
    genre: "Funk",
    type: "Beat",
    key: "Am",
    bpm: "120",
    price: "10",
    exclusive: "100",
    tags: "dance",
    rights: "DJTest",
  }))
    f.append(k, v);
  for (const k of ["preview", "master"])
    f.append(
      k,
      new Blob([fs.readFileSync("public/assets/beat1.wav")]),
      "audio.wav",
    );
  assert.equal((await request(buyer, "products", f)).status, 403);
  assert.equal((await request(producer, "products", f)).status, 200);
  const s = await state(buyer),
    p = s.products.find((p) => p.name === "Som");
  assert.ok(p && !p.file);
  assert.equal(
    (await request(buyer, "action", { action: "fee", fee: 0 })).status,
    400,
  );
  assert.equal(
    (await request(admin, "action", { action: "fee", fee: 12 })).status,
    200,
  );
  assert.equal(
    (
      await request(buyer, "action", {
        action: "post",
        kind: "Mensagem",
        target: p.owner,
        title: "Olá",
        body: "Oi",
      })
    ).status,
    200,
  );
  assert.equal((await state(other)).posts.length, 0);
  assert.equal((await state(producer)).posts.length, 1);
  const buy = (c, amount) =>
    request(c, "checkout", {
      terms: s.terms,
      items: [{ id: p.id, amount, license: "Exclusive" }],
    });
  assert.equal((await buy(buyer, 10)).status, 400);
  const outcomes = await Promise.all([buy(buyer, 10000), buy(other, 10000)]);
  assert.equal(outcomes.filter((r) => r.ok).length, 1);
  const [winner, loser] = outcomes[0].ok ? [buyer, other] : [other, buyer];
  const order = (await state(winner)).orders[0];
  assert.equal(order.fee, 1200);
  assert.equal((await request(winner, "download/" + order.code)).status, 200);
  assert.equal((await request(loser, "download/" + order.code)).status, 403);
  assert.equal((await state(producer)).orders[0].state, "Pago");
  assert.equal(
    (await state(loser)).products.some((x) => x.id === p.id),
    false,
  );
  assert.equal((await fetch(origin + "/db.sqlite")).status, 404);
  assert.equal(
    (await fetch(origin + "/api/action", { method: "POST" })).status,
    403,
  );
});
