const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ deviceScaleFactor: 0.7 });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    for (const width of [1440, 390, 320, 768, 1024]) {
      await p.setViewportSize({ width, height: 960 });
      if (width === 1440) await p.goto("http://localhost:3080");
      await p.waitForSelector("#dial");
      await p.waitForTimeout(1200);
      console.log(
        width,
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelector("#dial").offsetWidth,
        ]),
      );
      if ([1440, 390].includes(width))
        await p.screenshot({ path: width + ".png" });
      await p.click('[aria-label="Abrir menu"]');
      await p.waitForSelector("#sidebar");
      await p.keyboard.press("Escape");
      await p.waitForSelector("#sidebar", { state: "hidden" });
    }
    await p.click('[data-station="0"]');
    await p.locator("#dial").press("ArrowRight");
    await p.locator("#dial").press("Enter");
    await p.waitForSelector(".listening");
    await p.fill("#homeSearch", "Night");
    await p.press("#homeSearch", "Enter");
    await p.waitForSelector(".beatName");
    await p.click(".brand");
    await p.waitForSelector(".stage");
    await p.goto("http://localhost:3081");
    await p.waitForSelector(".cue");
    await p.click(".cue");
    await p.waitForURL("**/#studio");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
