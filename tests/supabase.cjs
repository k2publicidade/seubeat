const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
if (!process.env.SB_DB_PASSWORD) throw Error("Falta .env.supabase");
const db = require("../database")(null);
const rollback = new Error("rollback");
const tag = randomUUID().slice(0, 12);
async function check() {
  const privileges = await db.one(
    "select current_user,has_schema_privilege('anon','seubeat','usage') as anon,has_schema_privilege('authenticated','seubeat','usage') as authenticated,has_table_privilege(current_user,'seubeat.audit','delete') as erase",
  );
  assert.deepEqual(privileges, {
    current_user: "seubeat_server",
    anon: false,
    authenticated: false,
    erase: false,
  });
  try {
    await db.transaction(async () => {
      const create = async (role) =>
        (
          await db.one(
            "INSERT INTO users(name,email,pass,role) VALUES(?,?,?,?) RETURNING id",
            tag + role,
            tag + role + "@example.invalid",
            "disabled",
            role,
          )
        ).id;
      const seller = await create("Produtor"),
        buyer = await create("Artista");
      await db.run(
        "INSERT INTO sessions VALUES(?,?,?)",
        tag,
        buyer,
        Date.now(),
      );
      const { id } = await db.one(
        "INSERT INTO products(owner,name,genre,bpm,key,tags,type,price,exclusive,preview,file,ext,status,rights) VALUES(?,'Teste','Funk',128,'Am','tag','Beat',100,500,?,?,'wav','Publicado','Teste') RETURNING id",
        seller,
        tag,
        tag,
      );
      await db.run(
        "INSERT INTO library(uid,kind,pid) VALUES(?,?,?) ON CONFLICT DO NOTHING",
        buyer,
        "favorites",
        id,
      );
      await db.run(
        "INSERT INTO posts(owner,kind,title,body,target,ref) VALUES(?,?,?,?,?,?)",
        buyer,
        "Mensagem",
        tag,
        tag,
        seller,
        id,
      );
      await db.one("SELECT * FROM products WHERE id=? FOR UPDATE", id);
      const batch = randomUUID();
      await db.run(
        "INSERT INTO orders(code,batch,buyer,seller,pid,license,amount,fee,state,terms) VALUES(?,?,?,?,?,?,?,?,'Pendente',?)",
        randomUUID(),
        batch,
        buyer,
        seller,
        id,
        "Exclusive",
        500,
        0,
        tag,
      );
      await db.run("UPDATE orders SET state='Pago' WHERE batch=?", batch);
      await db.run("UPDATE products SET status='Vendido' WHERE id=?", id);
      await db.run(
        "INSERT INTO audit(actor,action,ref) VALUES(?,?,?)",
        buyer,
        "Teste",
        tag,
      );
      assert.equal(
        (await db.one("SELECT * FROM orders WHERE batch=?", batch)).state,
        "Pago",
      );
      throw rollback;
    });
  } catch (e) {
    if (e !== rollback) throw e;
  }
  assert.equal(
    await db.one("SELECT * FROM users WHERE name=?", tag + "Produtor"),
    undefined,
  );
  console.log("Supabase OK. Transação revertida.");
}
check()
  .catch((e) => {
    console.error(e.code, e.message);
    process.exitCode = 1;
  })
  .finally(db.close);
