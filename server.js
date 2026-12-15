const express = require("express"),
  multer = require("multer"),
  { rateLimit } = require("express-rate-limit");
const { DatabaseSync } = require("node:sqlite"),
  crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path");
const env = process.env,
  prod = env.NODE_ENV === "production",
  port = Number(env.PORT || 3080),
  origin = env.ORIGIN || "http://localhost:" + port;
const dir = path.resolve(env.DATA_DIR || (env.VERCEL ? "/tmp/seubeat" : prod ? "storage" : "sandbox"));
if (!prod && !["localhost", "127.0.0.1", undefined].includes(env.HOST))
  throw Error("Sandbox apenas local");
const localAuth =
  env.HOST === "127.0.0.1" &&
  port === 3081 &&
  origin === "http://localhost:3081" &&
  env.CHECKOUT_ENABLED === "no";
if (prod && ((!localAuth && !origin.startsWith("https://")) || (!env.DATA_DIR && !env.VERCEL)))
  throw Error("Configure ORIGIN HTTPS e DATA_DIR");
if (dir.toLowerCase().startsWith(path.resolve("public").toLowerCase()))
  throw Error("Use armazenamento privado");
fs.mkdirSync(dir, { recursive: true });
const stripe =
  prod &&
  env.CHECKOUT_ENABLED === "yes" &&
  env.STRIPE_SECRET &&
  env.STRIPE_WEBHOOK &&
  env.LICENSE_TERMS
    ? require("stripe")(env.STRIPE_SECRET)
    : null;

async function main(connection) {
  const remote =
    prod &&
    !(
      env.DB_PROVIDER === "sqlite-test" &&
      env.ORIGIN === "https://seubeat.example" &&
      env.HOST === "127.0.0.1"
    );
  if (remote && (!env.SB_DB_HOST || !env.SB_DB_USER || !env.SB_DB_PASSWORD))
    throw Error("Configure o PostgreSQL da SeuBeat");
  const storage = remote ? require("./storage") : null;
  if (remote && !env.SB_STORAGE_KEY) throw Error("Configure SB_STORAGE_KEY");
  const db = remote ? null : new DatabaseSync(path.join(dir, "db.sqlite")),
    app = express();
  const { one, list, run, transaction, lock, close } =
    connection || require("./database")(db);
  if (db)
    db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS config(mode TEXT, fee INTEGER);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE,email TEXT UNIQUE,pass TEXT,role TEXT,bio TEXT DEFAULT '',blocked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,owner INTEGER,name TEXT,genre TEXT,bpm INTEGER,key TEXT,tags TEXT,type TEXT,price INTEGER,exclusive INTEGER,preview TEXT,file TEXT,ext TEXT,status TEXT,rights TEXT);
CREATE TABLE IF NOT EXISTS library(uid INTEGER,kind TEXT,pid INTEGER,PRIMARY KEY(uid,kind,pid));
CREATE TABLE IF NOT EXISTS orders(code TEXT PRIMARY KEY,batch TEXT,buyer INTEGER,seller INTEGER,pid INTEGER,license TEXT,amount INTEGER,fee INTEGER,state TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP,terms TEXT);
CREATE INDEX IF NOT EXISTS order_batch ON orders(batch);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,owner INTEGER,kind TEXT,title TEXT,body TEXT,target INTEGER,ref INTEGER,state TEXT DEFAULT 'Aberto',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor INTEGER,action TEXT,ref TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
  function check(ok, msg = "Dados inválidos", status = 400) {
    if (!ok) throw Object.assign(Error(msg), { status });
  }
  const mode = prod ? "production" : "sandbox";
  if (!(await one("SELECT * FROM config"))) {
    await run(
      "INSERT INTO config VALUES(?,?) ON CONFLICT DO NOTHING",
      mode,
      prod ? integer(env.COMMISSION_PERCENT?.trim() || NaN, 100, 0) : 10,
    );
    if (!prod)
      for (const b of require("./demo.json")) {
        await run(
          "INSERT OR IGNORE INTO users(name,role) VALUES(?,'Produtor')",
          b.producer,
        );
        await run(
          "INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          b.id,
          (await one("SELECT id FROM users WHERE name=?", b.producer)).id,
          b.name,
          b.genre,
          b.bpm,
          b.key,
          b.tags,
          b.type,
          b.price * 100,
          b.type === "Beat" ? b.price * 2000 : 0,
          b.audio || "assets/beat0.wav",
          b.audio || "assets/beat0.wav",
          "wav",
          "Publicado",
          "Demonstração",
        );
      }
  }
  check(
    (await one("SELECT mode FROM config")).mode === mode,
    "Banco incompatível com o ambiente",
  );
  const hash = (s) => crypto.createHash("sha256").update(s).digest("hex"),
    uuid = crypto.randomUUID;
  const text = (v, n = 180) => {
    check(typeof v === "string" && v.trim() && v.length <= n);
    return v.trim();
  };
  function integer(v, max = 1e8, min = 1) {
    v = Number(v);
    check(Number.isInteger(v) && v >= min && v <= max);
    return v;
  }
  const audit = async (u, a, r) =>
    await run(
      "INSERT INTO audit(actor,action,ref) VALUES(?,?,?)",
      u,
      a,
      String(r),
    );
  const password = (p, s) =>
    require("node:util").promisify(crypto.scrypt)(p, s, 64);
  async function createUser(b, admin = false) {
    const name = text(b.name, 36),
      email = text(b.email).toLowerCase(),
      salt = uuid();
    check(
      /^[\p{L}\d _.\-]{2,36}$/u.test(name) && /^\S+@\S+\.\S+$/.test(email),
      "Confira nome e e-mail",
    );
    check(["Artista", "Produtor", "Empresa"].includes(b.role) || admin);
    check(text(b.password, 128).length >= 10, "Use pelo menos 10 caracteres");
    const secret = await password(b.password, salt);
    return (
      await one(
        "INSERT INTO users(name,email,pass,role) VALUES(?,?,?,?) RETURNING id",
        name,
        email,
        salt + ":" + secret.toString("hex"),
        admin ? "Admin" : b.role,
      )
    ).id;
  }
  if (env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  if (remote) {
    if (!env.SB_AUTH_KEY) throw Error("Configure SB_AUTH_KEY");
    require("./auth").callbacks(app);
  }
  app.disable("x-powered-by");
  app.use(async (req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    });
    if (req.path.startsWith("/api")) res.set("Cache-Control", "no-store");
    next();
  });
  async function settle(batch, state, amount) {
    await transaction(async () => {
      const rows = await list(
        "SELECT * FROM orders WHERE batch=? AND state='Pendente'" + lock,
        batch,
      );
      if (!rows.length) return;
      if (state === "Pago")
        check(rows.reduce((s, x) => s + x.amount, 0) === amount);
      await run(
        "UPDATE orders SET state=? WHERE batch=? AND state='Pendente'",
        state,
        batch,
      );
      for (const o of rows)
        if (state === "Pago" && o.license === "Exclusive")
          await run("UPDATE products SET status='Vendido' WHERE id=?", o.pid);
      await audit(null, state, batch);
    });
  }
  app.post(
    "/stripe",
    express.raw({ type: "application/json" }),
    async (req, res) => {
      check(stripe);
      let event;
      try {
        event = stripe.webhooks.constructEvent(
          req.body,
          req.headers["stripe-signature"],
          env.STRIPE_WEBHOOK,
        );
      } catch {
        return res.sendStatus(400);
      }
      const s = event.data.object,
        b = s.metadata?.seubeat;
      if (
        b &&
        [
          "checkout.session.completed",
          "checkout.session.async_payment_succeeded",
        ].includes(event.type) &&
        s.payment_status === "paid" &&
        s.currency === "brl"
      )
        await settle(b, "Pago", s.amount_total);
      if (
        b &&
        [
          "checkout.session.expired",
          "checkout.session.async_payment_failed",
        ].includes(event.type)
      )
        await settle(b, "Cancelado");
      res.sendStatus(200);
    },
  );
  if (prod)
    app.use("/assets", (req, res, next) =>
      /\.wav$/i.test(decodeURIComponent(req.path))
        ? res.sendStatus(404)
        : next(),
    );
  app.use(express.static("public"), express.json({ limit: "32kb" }));
  app.use(
    "/api",
    rateLimit({ windowMs: 60000, limit: 300 }),
    async (req, res, next) => {
      if (!["GET", "HEAD"].includes(req.method))
        check(
          req.headers.origin === origin && req.headers["x-seubeat"] === "1",
          "Origem inválida",
          403,
        );
      req.token = hash(
        req.headers.cookie?.match(/(?:^|; )sb=([a-f0-9]+)/)?.[1] || "",
      );
      req.user = await one(
        "SELECT id,name,email,role,bio FROM users JOIN sessions ON uid=id WHERE hash=? AND expires>? AND blocked=0",
        req.token,
        Date.now(),
      );
      next();
    },
  );
  app.post(
    "/api/auth",
    rateLimit({ windowMs: 600000, limit: 20 }),
    async (req, res) => {
      const b = req.body;
      await run(
        "DELETE FROM sessions WHERE expires<? OR hash=?",
        Date.now(),
        req.token,
      );
      if (b.action === "logout") {
        res.clearCookie("sb");
        return res.json({});
      }
      let uid, session;
      if (remote) {
        const result = await require("./auth").authenticate(
          req,
          res,
          { one, run },
          origin,
        );
        if (res.headersSent) return;
        ({ uid, session } = result);
      } else if (b.action === "register") uid = await createUser(b);
      else {
        const user = await one(
          "SELECT * FROM users WHERE email=? AND blocked=0",
          text(b.email).toLowerCase(),
        );
        const [salt, key] = user?.pass.split(":") || [uuid(), ""];
        const secret = await password(text(b.password, 128), salt);
        check(
          key && crypto.timingSafeEqual(secret, Buffer.from(key, "hex")),
          "Login inválido",
          401,
        );
        uid = user.id;
      }
      const token = crypto.randomBytes(32).toString("hex"),
        ttl = 7 * 86400000;
      if (remote)
        await run(
          "INSERT INTO sessions(hash,uid,expires,auth_session) VALUES(?,?,?,?)",
          hash(token),
          uid,
          Date.now() + ttl,
          session,
        );
      else
        await run(
          "INSERT INTO sessions VALUES(?,?,?)",
          hash(token),
          uid,
          Date.now() + ttl,
        );
      res
        .cookie("sb", token, {
          httpOnly: true,
          sameSite: "lax",
          secure: prod,
          maxAge: ttl,
        })
        .json({});
    },
  );
  const admin = (u) => u?.role === "Admin",
    seller = (u) => admin(u) || u?.role === "Produtor";
  const terms = prod
    ? env.LICENSE_TERMS || ""
    : "Teste local sem validade comercial. Basic permite uso não exclusivo. Exclusive impede novas vendas e preserva licenças anteriores.";
  app.get("/api/state", async (req, res) => {
    const u = req.user,
      id = u?.id || -1,
      a = +admin(u);
    const products = await list(
      "SELECT p.id,owner,p.name,u.name producer,genre,bpm,key,tags,type,price,exclusive,status,rights FROM products p JOIN users u ON u.id=p.owner WHERE (status='Publicado' AND blocked=0) OR owner=? OR ?=1",
      id,
      a,
    );
    res.json({
      user: u,
      mode,
      supabaseAuth: remote,
      terms,
      enabled: !prod || !!stripe,
      fee: (await one("SELECT fee FROM config")).fee,
      products,
      people: await list(
        "SELECT id,name,role,bio,blocked FROM users WHERE ?=1 OR (blocked=0 AND (role IN ('Produtor','Admin') OR ?=1))",
        a,
        +!!u,
      ),
      library: await list("SELECT * FROM library WHERE uid=?", id),
      orders: await list(
        "SELECT o.*,p.name FROM orders o JOIN products p ON pid=p.id WHERE buyer=? OR seller=? OR ?=1 ORDER BY created DESC",
        id,
        id,
        a,
      ),
      posts: await list(
        `SELECT * FROM posts WHERE owner=? OR target=? OR kind IN ('Oportunidades','Academy','Live','Planos','Clubes','Marcas','Anúncio') OR (?=1 AND kind IN ('Protect','Suporte','Parceria','Boost','Saque','Inscrição')) ORDER BY id DESC`,
        id,
        id,
        a,
      ),
      logs: a
        ? await list("SELECT * FROM audit ORDER BY id DESC LIMIT 100")
        : [],
    });
  });
  app.get("/api/audio/:id", async (req, res) => {
    const p = await one(
      "SELECT preview FROM products JOIN users ON users.id=owner WHERE products.id=? AND ((status='Publicado' AND blocked=0) OR ?=1 OR owner=?)",
      integer(req.params.id, 1e9, 0),
      +admin(req.user),
      req.user?.id || -1,
    );
    check(p, "Indisponível", 404);
    if (storage) return storage.deliver(req, res, "preview", p.preview);
    res.sendFile(p.preview, {
      root: p.preview.startsWith("assets/") ? "public" : dir,
    });
  });
  app.use("/api", async (req, res, next) => {
    check(req.user, "Entre na sua conta", 401);
    next();
  });
  app.get("/api/export", async (req, res) => {
    const id = req.user.id;
    res.attachment("seubeat.json").json({
      profile: req.user,
      products: await list(
        "SELECT id,name,genre,bpm,key,tags,type,price,exclusive,status,rights FROM products WHERE owner=?",
        id,
      ),
      posts: await list("SELECT * FROM posts WHERE owner=?", id),
      orders: await list(
        "SELECT * FROM orders WHERE buyer=? OR seller=?",
        id,
        id,
      ),
      library: await list("SELECT * FROM library WHERE uid=?", id),
    });
  });
  app.get("/api/download/:code", async (req, res) => {
    check(
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(req.params.code),
      "Acesso negado",
      403,
    );
    const p = await one(
      "SELECT file,ext FROM products JOIN orders ON pid=products.id WHERE code=? AND buyer=? AND state='Pago'",
      req.params.code,
      req.user.id,
    );
    check(p, "Acesso negado", 403);
    if (storage)
      return storage.deliver(
        req,
        res,
        "master",
        p.file,
        req.params.code + "." + p.ext,
      );
    res.download(
      path.resolve(p.file.startsWith("assets/") ? "public" : dir, p.file),
      req.params.code + "." + p.ext,
    );
  });
  app.post("/api/checkout", async (req, res) => {
    const b = req.body,
      u = req.user,
      batch = uuid();
    check(!prod || stripe, "Pagamentos ainda não habilitados");
    check(
      b.terms === terms &&
        Array.isArray(b.items) &&
        b.items.length &&
        b.items.length <= 25,
    );
    let total = 0;
    const lines = await transaction(async () => {
      const lines = [];
      for (const x of [...b.items].sort((a, b) => a.id - b.id)) {
        const p = await one(
          "SELECT products.*,users.name producer FROM products JOIN users ON owner=users.id WHERE products.id=? AND status='Publicado' AND blocked=0" +
            (remote ? " FOR UPDATE OF products" : ""),
          integer(x.id, 1e9, 0),
        );
        check(p && p.owner !== u.id, "Produto indisponível");
        const exclusive = x.license === "Exclusive",
          amount = exclusive ? p.exclusive : p.price;
        check(
          amount &&
            amount === x.amount &&
            ["Basic", "Exclusive"].includes(x.license),
          "Confira os valores do carrinho",
        );
        check(
          !(await one(
            "SELECT 1 FROM orders WHERE pid=? AND ((state='Pendente' AND (buyer=? OR license='Exclusive' OR ?=1)) OR (state='Pago' AND (license='Exclusive' OR (buyer=? AND license=?))))",
            p.id,
            u.id,
            +exclusive,
            u.id,
            x.license,
          )),
          "Licença já adquirida ou reservada",
          409,
        );
        const code = uuid(),
          fee = Math.round(
            (amount * (await one("SELECT fee FROM config")).fee) / 100,
          );
        await run(
          "INSERT INTO orders(code,batch,buyer,seller,pid,license,amount,fee,state,terms) VALUES(?,?,?,?,?,?,?,?,'Pendente',?)",
          code,
          batch,
          u.id,
          p.owner,
          p.id,
          x.license,
          amount,
          fee,
          [
            mode,
            code,
            p.name,
            p.producer,
            u.name,
            x.license,
            "BRL " + (amount / 100).toFixed(2),
            new Date().toISOString(),
            terms,
          ].join("\n"),
        );
        total += amount;
        lines.push({
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: amount,
            product_data: { name: p.name + " · " + x.license },
          },
        });
      }
      return lines;
    });
    if (!prod) {
      await settle(batch, "Pago", total);
      return res.json({});
    }
    try {
      const session = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          metadata: { seubeat: batch },
          line_items: lines,
          success_url: origin + "/?retorno=1#account",
          cancel_url: origin + "/#account",
        },
        { idempotencyKey: batch },
      );
      res.json({ url: session.url });
    } catch (e) {
      if (e.statusCode >= 400 && e.statusCode < 500)
        await settle(batch, "Cancelado");
      throw e;
    }
  });
  const upload = multer({
    storage: multer.diskStorage({
      destination: dir,
      filename(req, f, cb) {
        const ext = path.extname(f.originalname).toLowerCase();
        if (
          ![
            ".mp3",
            ".wav",
            ...(f.fieldname === "master" ? [".zip"] : []),
          ].includes(ext)
        )
          return cb(
            Object.assign(Error("Use WAV, MP3 ou ZIP"), { status: 400 }),
          );
        cb(null, uuid() + ext);
      },
    }),
    limits: { fileSize: 50000001, fields: 12, files: 2 },
  });
  app.post(
    "/api/products",
    async (req, res, next) => {
      check(seller(req.user), "Perfil de produtor necessário", 403);
      next();
    },
    upload.fields([
      { name: "preview", maxCount: 1 },
      { name: "master", maxCount: 1 },
    ]),
    async (req, res) => {
      const uploaded = [];
      try {
        const b = req.body,
          f = req.files.master?.[0],
          p = req.files.preview?.[0];
        check(
          f && f.size <= 50000000 && p && p.size <= 15000000,
          "Envie o original de até 50 MB e a prévia de até 15 MB",
        );
        for (const file of [f, p]) {
          const fd = fs.openSync(file.path, "r"),
            header = Buffer.alloc(12);
          try {
            fs.readSync(fd, header, 0, 12, 0);
          } finally {
            fs.closeSync(fd);
          }
          const signature = header.toString("latin1"),
            ext = path.extname(file.filename);
          check(
            ext === ".wav"
              ? signature.startsWith("RIFF") && signature.endsWith("WAVE")
              : ext === ".zip"
                ? signature.startsWith("PK")
                : signature.startsWith("ID3") ||
                  (header[0] === 255 && (header[1] & 224) === 224),
            "Arquivo incompatível com a extensão",
          );
        }
        check(
          ["Beat", "Sample", "Loop", "Kit"].includes(b.type) &&
            /^[A-G][#b]?m?$/.test(b.key),
        );
        check(
          ["Trap", "Funk", "Hip-Hop", "R&B", "Drill", "Afrobeat"].includes(
            b.genre,
          ),
        );
        const args = [
          req.user.id,
          text(b.name, 60),
          b.genre,
          integer(b.bpm, 320),
          b.key,
          text(b.tags),
          b.type,
          integer(Math.round(b.price * 100), 1e8, 100),
          integer(Math.round(b.exclusive * 100), 1e8, 0),
          p.filename,
          f.filename,
          path.extname(f.filename).slice(1),
          prod && !admin(req.user) ? "Revisão" : "Publicado",
          text(b.rights),
        ];
        if (storage) {
          if (f.size === p.size) {
            const digest = async (file) => {
              const h = crypto.createHash("sha256");
              for await (const chunk of fs.createReadStream(file.path))
                h.update(chunk);
              return h.digest("hex");
            };
            check(
              (await digest(f)) !== (await digest(p)),
              "Use uma prévia diferente do original",
            );
          }

          args.push(f.size + p.size);
          for (const file of [p, f]) {
            await storage.put(file.fieldname, file);
            uploaded.push(file);
          }
        }
        const columns =
          "owner,name,genre,bpm,key,tags,type,price,exclusive,preview,file,ext,status,rights" +
          (storage ? ",storage_bytes" : "");
        await run(
          "INSERT INTO products(" +
            columns +
            ") VALUES(" +
            args.map(() => "?").join(",") +
            ")",
          ...args,
        );
        res.locals.saved = true;
      } catch (e) {
        for (const file of uploaded)
          await storage
            .remove(file.fieldname, file.filename)
            .catch(() =>
              console.error("Verificar objeto órfão", file.filename),
            );
        if (e.code === "SB001")
          check(false, "Armazenamento cheio. Contate o suporte.", 409);
        throw e;
      } finally {
        if (storage || !res.locals.saved)
          for (const file of Object.values(req.files || {}).flat())
            await fs.promises.unlink(file.path).catch(() => {});
      }
      res.json({});
    },
  );
  const channels = ["Academy", "Live", "Planos", "Marcas", "Anúncio"];
  app.post("/api/action", async (req, res) => {
    const u = req.user,
      id = u.id,
      b = req.body,
      a = admin(u),
      ref = Number(b.ref ?? 0);
    await transaction(async () => {
      switch (b.action) {
        case "library":
          check(["favorites", "playlist", "following"].includes(b.kind));
          integer(ref, 1e9, 0);
          await run(
            b.add
              ? "INSERT INTO library(uid,kind,pid) VALUES(?,?,?) ON CONFLICT DO NOTHING"
              : "DELETE FROM library WHERE uid=? AND kind=? AND pid=?",
            id,
            b.kind,
            ref,
          );
          break;
        case "bio":
          await run("UPDATE users SET bio=? WHERE id=?", text(b.body, 500), id);
          break;
        case "product": {
          const p = await one("SELECT * FROM products WHERE id=?" + lock, ref);
          check(
            p &&
              (a || p.owner === id) &&
              p.status !== "Vendido" &&
              (a || !["Revisão", "Suspenso"].includes(p.status)),
            "Sem permissão",
            403,
          );
          check(
            ["Publicado", "Oculto", ...(a ? ["Suspenso"] : [])].includes(
              b.state,
            ),
          );
          await run(
            "UPDATE products SET status=?,price=?,exclusive=? WHERE id=?",
            b.state,
            integer(b.amount, 1e8, 100),
            integer(b.exclusive, 1e8, 0),
            ref,
          );
          break;
        }
        case "post": {
          const k = b.kind;
          check(
            [
              "Projeto",
              "Mensagem",
              "Proposta",
              "Oportunidades",
              "Protect",
              "Suporte",
              "Parceria",
              "Inscrição",
            ].includes(k) ||
              (seller(u) && ["Clubes", "Boost", "Saque"].includes(k)) ||
              (a && channels.includes(k)),
          );
          let target = null;
          if (["Mensagem", "Proposta"].includes(k)) {
            target = integer(b.target);
            check(
              target !== id &&
                (await one(
                  "SELECT id FROM users WHERE id=? AND blocked=0",
                  target,
                )),
            );
          }
          if (k === "Inscrição") {
            const post = await one(
              "SELECT * FROM posts WHERE id=?" + lock,
              ref,
            );
            check(
              post &&
                post.state === "Aberto" &&
                ["Academy", "Live", "Planos", "Clubes"].includes(post.kind),
            );
            check(
              !(await one(
                "SELECT id FROM posts WHERE kind='Inscrição' AND owner=? AND ref=?",
                id,
                ref,
              )),
              "Inscrição já registrada",
            );
            target = post.owner;
          }
          await run(
            "INSERT INTO posts(owner,kind,title,body,target,ref) VALUES(?,?,?,?,?,?)",
            id,
            k,
            text(b.title, 100),
            text(b.body, 4000),
            target,
            integer(ref, 1e9, 0),
          );
          break;
        }
        case "resolve": {
          const p = await one("SELECT * FROM posts WHERE id=?" + lock, ref);
          check(
            p &&
              p.state === "Aberto" &&
              ((p.kind === "Proposta" &&
                p.target === id &&
                ["Aceita", "Recusada"].includes(b.state)) ||
                (b.state === "Encerrado" &&
                  (p.owner === id ||
                    (p.kind === "Mensagem" && p.target === id) ||
                    (a &&
                      [
                        "Protect",
                        "Suporte",
                        "Parceria",
                        "Boost",
                        "Saque",
                        "Inscrição",
                        "Oportunidades",
                        "Clubes",
                      ].includes(p.kind))))),
          );
          await run("UPDATE posts SET state=? WHERE id=?", b.state, ref);
          break;
        }
        case "block":
          check(a && ref !== id);
          await run("UPDATE users SET blocked=1-blocked WHERE id=?", ref);
          await run("DELETE FROM sessions WHERE uid=?", ref);
          break;
        case "fee":
          check(a);
          await run("UPDATE config SET fee=?", integer(b.fee, 100, 0));
          break;
        default:
          check(false);
      }
      await audit(id, b.action, ref);
    });
    res.json({});
  });
  app.use((err, req, res, next) => {
    if (err.code === "LIMIT_FILE_SIZE")
      return res.status(413).json({
        error: "O limite é de 50 MB por original e 15 MB por prévia.",
      });
    const conflict =
      err.code === "23505" || err.message.includes("UNIQUE constraint");
    const status = conflict
      ? 409
      : err instanceof multer.MulterError
        ? 400
        : err.status || 500;
    if (status >= 500) console.error(err.name, err.code);
    res.status(status).json({
      error: conflict
        ? "Nome ou e-mail já cadastrado"
        : status < 500
          ? err.message
          : "Não foi possível concluir a operação",
    });
  });
  if (remote && process.argv[2] === "admin")
    throw Error("Promova uma conta confirmada no SQL Editor do projeto.");
  if (process.argv[2] === "admin")
    await createUser(
      {
        name: env.ADMIN_NAME || "SeuBeat",
        email: env.ADMIN_EMAIL,
        password: env.ADMIN_PASSWORD,
      },
      true,
    ).then(() => console.log("Administrador criado"));
  else if (process.argv[2] === "backup") {
    if (remote) throw Error("Use backup PostgreSQL e cópia dos arquivos");
    const dest = path.resolve(text(env.BACKUP_DIR, 500), Date.now().toString());
    check(!dest.toLowerCase().startsWith(dir.toLowerCase()));
    fs.mkdirSync(dest, { recursive: true });
    db.exec(
      "VACUUM INTO '" +
        path.join(dest, "db.sqlite").replaceAll("'", "''") +
        "'",
    );
    for (const file of fs.readdirSync(dir))
      if (/^[a-f0-9-]{36}\.(wav|mp3|zip)$/.test(file))
        fs.copyFileSync(path.join(dir, file), path.join(dest, file));
    console.log(dest);
  } else if(env.VERCEL) return app; else return app.listen(port, env.HOST || "127.0.0.1", () => console.log(origin));
}
let startup; module.exports = env.VERCEL ? (req,res)=>(startup ||= main()).then(app=>app(req,res)).catch(e=>{console.error("Startup",e.code,e.message);res.status(500).end("Service unavailable")}) : main;
if (require.main === module)
  main().catch((e) => {
    console.error("Inicialização:", e.code || e.message);
    process.exitCode = 1;
  });



