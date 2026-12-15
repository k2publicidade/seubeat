const { randomUUID } = require("node:crypto"),
  assert = require("node:assert/strict");
const db = require("../database")(null),
  { authenticate } = require("../auth");
const origin = "http://localhost:3081",
  endpoint = "https://lwvikgedmdjkdqburvjs.supabase.co/auth/v1/";
const email = "test-" + randomUUID() + "@example.com",
  password = randomUUID(),
  next = randomUUID();
let id;
async function request(route, body, method = "POST", token) {
  const admin = route.startsWith("admin/");
  const r = await fetch(endpoint + route, {
    method,
    headers: {
      "Content-Type": "application/json",
      apikey: admin ? process.env.SB_STORAGE_KEY : process.env.SB_AUTH_KEY,
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  const result = await r.json();
  if (!r.ok) throw Error(route + " " + r.status + " " + result.error_code);
  return result;
}
const login = (p) =>
  authenticate(
    { body: { action: "login", email, password: p } },
    {},
    db,
    origin,
  );
async function test() {
  const signup = await request("admin/generate_link", {
    type: "signup",
    email,
    password,
    data: { name: "Teste " + randomUUID().slice(0, 10), role: "Produtor" },
  });
  id = signup.id;
  assert.ok(id);
  await assert.rejects(login(password), /Confirme/);
  await request("verify", { type: "signup", token_hash: signup.hashed_token });
  const rollback = Error("rollback");
  try {
    await db.transaction(async () => {
      const { uid, session } = await login(password);
      await db.run(
        "INSERT INTO sessions(hash,uid,expires,auth_session) VALUES(?,?,?,?)",
        randomUUID(),
        uid,
        Date.now() + 10000,
        session,
      );
      const profile = await db.one(
        "SELECT role,pass FROM users WHERE id=?",
        uid,
      );
      assert.equal(profile.role, "Produtor");
      assert.equal(profile.pass, null);
      await assert.rejects(
        authenticate(
          {
            body: {
              action: "register",
              role: "Admin",
              name: "No",
              email,
              password,
            },
          },
          {},
          db,
          origin,
        ),
        /perfil/,
      );
      throw rollback;
    });
  } catch (e) {
    if (e !== rollback) throw e;
  }
  const recovery = await request("admin/generate_link", {
    type: "recovery",
    email,
  });
  const session = await request("verify", {
    type: "recovery",
    token_hash: recovery.hashed_token,
  });
  await request("user", { password: next }, "PUT", session.access_token);
  await assert.rejects(login(password), /inválidos/);
  const result = await request("token?grant_type=password", {
    email,
    password: next,
  });
  assert.equal(result.user.id, id);
  console.log("Email confirmado, perfil, sessão e redefinição OK");
}
test()
  .catch((e) => {
    console.error(e.code, e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (id) await request("admin/users/" + id, undefined, "DELETE");
    await db.close();
  });
