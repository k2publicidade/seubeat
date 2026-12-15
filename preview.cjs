Object.assign(process.env, {
  NODE_ENV: "production",
  PORT: "3081",
  HOST: "127.0.0.1",
  ORIGIN: "http://localhost:3081",
  CHECKOUT_ENABLED: "no",
  DATA_DIR: "storage",
});
require("./server")().catch((err) => {
  console.error(err.code || err.message);
  process.exitCode = 1;
});
