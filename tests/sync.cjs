const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto("http://localhost:3080");
    await p.waitForSelector(".sound.live canvas");
    await p.click("#playButton");
    await p.waitForFunction(() => envelope > 0.1);
    console.log(
      await p.evaluate(() => [
        visualContext.state,
        envelope,
        audio.currentTime,
        item(current).bpm,
      ]),
    );
    for (let id = 0; id < 2; id++) {
      if (id) await p.click('[aria-label="Próximo"]');
      await p.waitForFunction(
        (id) => current === id && audio.currentTime > 0.25 && !audio.paused,
        id,
      );
      await p.click("#playButton");
      await p.waitForFunction(() => audio.paused);
      await p.evaluate(() => (audio.currentTime = 1.25));
      await p.waitForFunction(() => !audio.seeking && envelope < 0.03);
      const result = await p.evaluate(() => [
        parseFloat(
          document.querySelector(".press").style.transform.split("rotate(")[1],
        ),
        audio.currentTime * item(current).bpm * 0.75 - 14,
      ]);
      console.log(result);
      assert.ok(Math.abs(result[0] - result[1]) < 0.05);
    }
    await p.click("#playButton");
    await p.waitForFunction(() => envelope > 0.08);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForFunction(
      () =>
        !document.querySelector(".sound canvas") &&
        !document.querySelector(".press").style.transform,
    );
    console.log("OK");
  } finally {
    await b.close();
  }
})();
