const { AsyncLocalStorage } = require("node:async_hooks");
const fs = require("node:fs");
module.exports = function database(sqlite) {
  const scope = new AsyncLocalStorage();
  const pool = sqlite
    ? null
    : new (require("pg").Pool)({
        host: process.env.SB_DB_HOST,
        port: 5432,
        database: "postgres",
        user: process.env.SB_DB_USER,
        password: process.env.SB_DB_PASSWORD,
        ssl: {
          rejectUnauthorized: true,
          ...(process.env.SB_CA_FILE
            ? { ca: fs.readFileSync(process.env.SB_CA_FILE) }
            : {}),
        },
        max: 5,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 20000,
        allowExitOnIdle: true,
      });
  pool?.on("error", (e) => console.error("PostgreSQL", e.code));
  async function query(q, ...args) {
    if (sqlite) {
      const stmt = sqlite.prepare(q);
      if (/^SELECT|RETURNING id/i.test(q)) return stmt.all(...args);
      stmt.run(...args);
      return [];
    }
    let i = 0;
    const sql = q
      .replace(
        /\b(FROM|JOIN|INTO|UPDATE) (users|sessions|config|products|posts|orders|library|audit)\b/gi,
        "$1 seubeat.$2",
      )
      .replaceAll("?", () => "$" + ++i);
    return (await (scope.getStore() || pool).query(sql, args)).rows;
  }
  async function transaction(fn) {
    if (sqlite) {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const r = await fn();
        sqlite.exec("COMMIT");
        return r;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await scope.run(client, fn);
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return {
    one: async (...a) => (await query(...a))[0],
    list: query,
    run: query,
    transaction,
    lock: pool ? " FOR UPDATE" : "",
    close: () => pool?.end(),
  };
};
