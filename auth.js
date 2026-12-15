const crypto = require("node:crypto");
const endpoint = "https://lwvikgedmdjkdqburvjs.supabase.co/auth/v1/";
const roles = ["Artista", "Produtor", "Empresa"];
function fail(message, status = 400) {
  throw Object.assign(Error(message), { status });
}
async function call(route, body, token) {
  const r = await fetch(endpoint + route, {
    method: token ? "PUT" : "POST",
    headers: {
      apikey: process.env.SB_AUTH_KEY,
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  const result = await r.json();
  if (r.ok) return result;
  if (r.status === 429)
    fail("Limite de tentativas atingido. Tente mais tarde.", 429);
  if (result.error_code === "email_address_not_authorized")
    fail(
      "O envio está restrito aos e-mails da equipe até a ativação do domínio.",
    );
  if (result.error_code === "email_not_confirmed")
    fail("Confirme o e-mail antes de entrar.");
  if (result.error_code === "same_password")
    fail("Escolha uma senha diferente da anterior.");
  if (result.error_code === "weak_password")
    fail("Escolha uma senha mais forte.");
  if (route.includes("password")) fail("E-mail ou senha inválidos.", 401);
  if (route.includes("pkce") || token)
    fail("Link inválido ou expirado. Solicite outro link.");
  if (
    result.error_code === "user_not_found" &&
    (route.startsWith("recover") || route.startsWith("resend"))
  )
    return {};
  fail(
    "Não foi possível concluir a solicitação. Confira o e-mail e tente novamente.",
  );
}
function cookies(req, key) {
  return req.headers.cookie
    ?.split("; ")
    .find((v) => v.startsWith(key + "="))
    ?.slice(key.length + 1);
}
function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.trim().length < 10 ||
    password.length > 128
  )
    fail("Use entre 10 e 128 caracteres.");
}
function challenge(res, kind) {
  const verifier = crypto.randomBytes(48).toString("base64url");
  res.cookie("sb_" + kind, verifier, {
    secure: true,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 900000,
  });
  return {
    code_challenge_method: "s256",
    code_challenge: crypto
      .createHash("sha256")
      .update(verifier)
      .digest("base64url"),
  };
}
function callbacks(app) {
  for (const kind of ["confirm", "reset"])
    app.get("/auth/" + kind, async (req, res) => {
      res.set({
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      const code = req.query.code,
        verifier = cookies(req, "sb_" + kind);
      if (kind === "confirm" && !code && !req.query.error)
        return res.redirect("/#account");
      if (!code || typeof code !== "string" || !/^[\w-]{10,200}$/.test(code))
        return res.redirect("/#invalid-link");
      if (kind === "confirm") {
        // Supabase already confirmed the address before this redirect. Require password sign-in.
        res.clearCookie("sb_confirm");
        return res.redirect("/#confirmed");
      }
      if (!verifier) return res.redirect("/#other-browser");
      res.cookie("sb_reset_code", code, {
        secure: true,
        httpOnly: true,
        sameSite: "lax",
        maxAge: 900000,
      });
      return res.redirect("/#new-password");
    });
}
async function authenticate(req, res, db, origin) {
  const b = req.body;
  if (b.action === "reset") {
    validatePassword(b.password);
    const auth_code = cookies(req, "sb_reset_code"),
      code_verifier = cookies(req, "sb_reset");
    if (!auth_code || !code_verifier)
      fail("Solicite um novo link neste navegador.");
    const session = await call("token?grant_type=pkce", {
      auth_code,
      code_verifier,
    });
    res.clearCookie("sb_reset");
    res.clearCookie("sb_reset_code");
    if (!session.access_token) fail("Solicite outro link de recuperação.");
    await call("user", { password: b.password }, session.access_token);
    res.clearCookie("sb");
    return res.json({ notice: "Senha atualizada. Entre com sua nova senha." });
  }
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 180)
    fail("Confira o endereço de e-mail.");
  const redirect = (kind) =>
    "?redirect_to=" + encodeURIComponent(origin + "/auth/" + kind);
  if (b.action === "recover") {
    await call("recover" + redirect("reset"), {
      email,
      ...challenge(res, "reset"),
    });
    return res.json({
      notice:
        "Se houver uma conta com este e-mail, você receberá um link. Abra-o neste navegador em até 15 minutos.",
    });
  }
  if (b.action === "resend") {
    await call("resend" + redirect("confirm"), { email, type: "signup" });
    return res.json({
      notice:
        "Se a confirmação estiver pendente, confira o seu e-mail e a pasta de spam.",
    });
  }
  validatePassword(b.password);
  if (b.action === "register") {
    const name = typeof b.name === "string" ? b.name.trim() : "";
    if (
      !roles.includes(b.role) ||
      !/^[\p{L}\d _.\-]{2,36}$/u.test(name) ||
      name.toLowerCase() === "seubeat"
    )
      fail("Escolha outro nome público ou perfil.");
    if (await db.one("SELECT id FROM users WHERE lower(name)=lower(?)", name))
      fail("Nome público indisponível.");
    await call("signup" + redirect("confirm"), {
      email,
      password: b.password,
      data: { name, role: b.role },
      ...challenge(res, "confirm"),
    });
    return res.json({
      notice:
        "Confira o link de confirmação no seu e-mail. Se já tiver uma conta, entre ou recupere sua senha.",
    });
  }
  if (b.action !== "login") fail("Ação inválida");
  const result = await call("token?grant_type=password", {
    email,
    password: b.password,
  });
  const u = result.user;
  if (!u?.email_confirmed_at || !result.access_token)
    fail("Confirme seu e-mail para continuar.", 403);
  const session = JSON.parse(
    Buffer.from(result.access_token.split(".")[1], "base64url"),
  ).session_id;
  const meta = u.user_metadata || {};
  const role = roles.includes(meta.role) ? meta.role : "Artista";
  const fallback = "Perfil " + u.id.slice(0, 12);
  const name =
    typeof meta.name === "string" &&
    /^[\p{L}\d _.\-]{2,36}$/u.test(meta.name) &&
    meta.name.toLowerCase() !== "seubeat"
      ? meta.name
      : fallback;
  let profile = await db.one(
    "SELECT id,blocked FROM users WHERE auth_id=?",
    u.id,
  );
  if (!profile) {
    for (const candidate of [name, fallback]) {
      await db.run(
        "INSERT INTO users(name,email,auth_id,role) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
        candidate,
        u.email.toLowerCase(),
        u.id,
        role,
      );
      profile = await db.one(
        "SELECT id,blocked FROM users WHERE auth_id=?",
        u.id,
      );
      if (profile) break;
    }
  }
  if (!profile || profile.blocked) fail("Acesso indisponível.", 403);
  return { uid: profile.id, session };
}
module.exports = { authenticate, callbacks };
