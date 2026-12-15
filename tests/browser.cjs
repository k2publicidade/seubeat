const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { spawn } = require("node:child_process");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-browser-")),
    server = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        PORT: 32985,
        DATA_DIR: dir,
        HOST: "127.0.0.1",
        NODE_ENV: "test",
        ORIGIN: "http://localhost:32985",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
  await require("events").once(server.stdout, "data");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    for (const width of [1440, 390]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        deviceScaleFactor: 0.7,
      });
      page.setDefaultTimeout(5000);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("http://localhost:32985");
      await page.waitForSelector(".hero");
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: width + ".png" });
      await page.locator(".hero .outline").click();
      await page
        .locator("#similar input")
        .setInputFiles("public/assets/beat2.wav");
      await page.getByText(/Ordenado por/).waitFor();
      assert.equal(
        await page.locator("#results .beatName").first().innerText(),
        "After Midnight",
      );
      await page.locator("#results .beatName").first().click();
      await page.getByText("Adicionar ao carrinho").click();
      await page.getByText("Entrar para continuar").click();
      await page.getByText("Criar minha conta").click();
      await page.fill("[name=name]", "Artista" + width);
      await page.fill("[name=email]", width + "@example.org");
      await page.fill("[name=password]", "test-seubeat-123");
      await page.locator("#entry .primary").click();
      await page.check("input[type=checkbox]");
      await page.click("#pay");
      await page.locator('a[download],a[href^="/api/download"]').waitFor();
      for (const p of [
        "market",
        "producers",
        "match",
        "live",
        "academy",
        "account",
        "studio",
        "samples",
        "plans",
        "opportunities",
        "finance",
        "cart",
        "membership",
        "projects",
        "connect",
        "protect",
        "partners",
        "help",
      ]) {
        await page.evaluate((p) => go(p), p);
        if (
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          errors.push("overflow " + width + " " + p);
      }
    }
    assert.deepEqual(errors, []);
    console.log("Chrome OK");
  } finally {
    await browser.close();
    const done = require("events").once(server, "exit");
    server.kill();
    await done;
    fs.rmSync(dir, { recursive: true, force: true });
  }
})();
