const { spawn } = require("node:child_process");
const child = spawn(
  process.execPath,
  ["--env-file=.env.supabase", "server.js"],
  {
    env: {
      ...process.env,
      PORT: 32992,
      NODE_ENV: "production",
      HOST: "127.0.0.1",
      DATA_DIR: "storage",
      ORIGIN: "https://seubeat.example",
      CHECKOUT_ENABLED: "no",
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
child.stdout.once("data", async () => {
  try {
    const r = await fetch("http://127.0.0.1:32992/api/state");
    const data = await r.json();
    console.log(r.status, data.mode, data.enabled, data.products?.length);
    if (!r.ok || data.mode !== "production" || data.enabled)
      process.exitCode = 1;
  } finally {
    child.kill();
  }
});
child.on("exit", (code) => {
  if (code) process.exitCode = code;
});
