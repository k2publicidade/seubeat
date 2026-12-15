const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { spawn, execFileSync } = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { once } = require("node:events"),
  { DatabaseSync } = require("node:sqlite");
test("Produção sem exemplos, checkout desligado e restauração", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-prod-"));
  const env = {
    ...process.env,
    PORT: "32986",
    NODE_ENV: "production",
    DB_PROVIDER: "sqlite-test",
    HOST: "127.0.0.1",
    ORIGIN: "https://seubeat.example",
    DATA_DIR: path.join(root, "private"),
    BACKUP_DIR: path.join(root, "backups"),
    CHECKOUT_ENABLED: "no",
    COMMISSION_PERCENT: "8",
    ADMIN_EMAIL: "admin@example.org",
    ADMIN_PASSWORD: "test-password",
  };
  const run = (cmd) =>
    execFileSync(process.execPath, ["server.js", cmd], {
      env,
      encoding: "utf8",
    });
  run("admin");
  const server = spawn(process.execPath, ["server.js"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (server.exitCode === null) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
    fs.rmSync(root, { recursive: true, force: true });
  });
  await once(server.stdout, "data");
  const base = "http://127.0.0.1:32986";
  const s = await (await fetch(base + "/api/state")).json();
  assert.equal(s.products.length, 0);
  assert.equal(s.enabled, false);
  assert.equal(s.fee, 8);
  assert.equal((await fetch(base + "/assets/beat0.wav")).status, 404);
  const r = await fetch(base + "/api/auth", {
    method: "POST",
    headers: {
      origin: env.ORIGIN,
      "content-type": "application/json",
      "x-seubeat": "1",
    },
    body: JSON.stringify({
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    }),
  });
  assert.match(r.headers.get("set-cookie"), /Secure/);
  const backup = run("backup").trim();
  const db = new DatabaseSync(path.join(backup, "db.sqlite"), {
    readOnly: true,
  });
  assert.equal(
    db.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.equal(db.prepare("SELECT role FROM users").get().role, "Admin");
  db.close();
});
