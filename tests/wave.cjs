const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 0.75,
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await p.goto("http://localhost:3080");
    for (const w of [1440, 390]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.waitForSelector(".sound.live canvas", { timeout: 4000 });
      await p.waitForTimeout(1100);
      await p.locator(".hero").screenshot({ path: "wave" + w + ".png" });
      console.log(
        await p.evaluate(async () => {
          const u = await import("/waves.js");
          return document.querySelector(".sound canvas").width;
        }),
      );
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForSelector(".sound canvas", {
      state: "detached",
      timeout: 2000,
    });
  } finally {
    await b.close();
  }
})();
