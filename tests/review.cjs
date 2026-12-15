const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 1366, height: 860 },
      deviceScaleFactor: 0.6,
    });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://localhost:3080");
    await p.hover(".hero");
    await p.waitForTimeout(750);
    assert.ok(
      await p.locator(".platter").evaluate((n) => n.getAnimations().length),
    );
    await p.screenshot({ path: "review.png" });
    await p.click(".genre");
    await p.waitForSelector(".beat");
    await p.click(".brand");
    await p.waitForSelector(".hero");
    await p.locator(".artPlay").first().click();
    await p.waitForSelector(".listening .selectedTrack");
    await p.click("#playButton");
    await p.waitForSelector(".listening", { state: "detached" });
    await p.locator(".beatName").first().click();
    await p.waitForSelector("[role=dialog]");
    await p.keyboard.press("Escape");
    assert.ok(
      await p
        .locator(".beatName")
        .first()
        .evaluate((n) => n === document.activeElement),
    );
    await p.click(".brand");
    console.log(
      "WebGL",
      await p.evaluate(
        () => !!document.createElement("canvas").getContext("webgl2"),
      ),
    );
    await p.waitForTimeout(900);
    console.log("mesh", await p.locator(".modeled").count());
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await p
        .locator(".platter")
        .evaluate((n) => n.getAnimations({ subtree: true }).length),
      0,
    );
    for (const width of [320, 390, 768]) {
      await p.setViewportSize({ width, height: 820 });
      await p.click('[aria-label="Abrir menu"]');
      await p.waitForSelector("#sidebar");
      await p.keyboard.press("Escape");
      await p.waitForSelector("#sidebar", { state: "hidden" });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    assert.deepEqual(errors, []);
    console.log("OK");
  } finally {
    await browser.close();
  }
})();
