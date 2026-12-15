// Descartar fragmentos de autenticação antes de renderizar a navegação.
if (/^#(?:access_token|error)=/.test(location.hash)) {
  const fragment = new URLSearchParams(location.hash.slice(1));
  history.replaceState(
    null,
    "",
    fragment.get("type") === "signup" ? "/#confirmed" : "/#invalid-link",
  );
}
let data,
  user,
  beats = [],
  packs = [],
  favorites,
  playlist,
  cart = [],
  page = location.hash.slice(1) || "home",
  genre = "Todos",
  query = "",
  bpm = "Todos",
  sort = "popular",
  view = "grid",
  current = null,
  detailId,
  licenseChoice = 0,
  toastTimer,
  shopId,
  description = "";
const e = escapeHtml,
  all = () => [...beats, ...packs],
  item = (id) => all().find((p) => p.id === id),
  money = (c) => BR(c / 100);
const icon = (n) => `<i data-lucide="${n}"></i>`;
const adminUser = () => user?.role === "Admin",
  canSell = () => adminUser() || user?.role === "Produtor";
const who = (id) =>
  e(data.people.find((p) => p.id === id)?.name || "Conta indisponível");
const action = (label, js) => btn(label, js, "outline");
const empty = (t) => `<div class="empty">${t}</div>`;
const box = (s) => `<section class="card">${s}</section>`;
const row = (s, t = "") =>
  `<div class="summary"><div>${s}</div><div class="row">${t}</div></div>`;
const link = (p, label) => btn(label, `go('${p}')`);
side.push([
  "ECOSSISTEMA",
  [
    ["membership", "", "Clubes"],
    ["finance", "", "Financeiro"],
    ["academy", "", "SeuBeat Academy"],
    ["live", "", "SeuBeat Live"],
    ["help", "", "Suporte"],
  ],
]);
const symbols =
  "house audio-lines sparkles layers users briefcase-business heart list-music shopping-bag folder-open messages-square sliders-horizontal rocket shield-check gem handshake settings crown wallet graduation-cap radio life-buoy".split(
    " ",
  );
async function api(url, payload) {
  const multipart = payload instanceof FormData;
  const r = await fetch(
    "/api/" + url,
    payload
      ? {
          method: "POST",
          headers: {
            "x-seubeat": "1",
            ...(multipart ? {} : { "Content-Type": "application/json" }),
          },
          body: multipart ? payload : JSON.stringify(payload),
        }
      : {},
  );
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.error ||
        "Tente novamente em instantes",
    );
  return r.json();
}
async function refresh() {
  data = await api("state");
  user = data.user;
  const library = (k) =>
    new Set(data.library.filter((x) => x.kind === k).map((x) => x.pid));
  favorites = library("favorites");
  playlist = library("playlist");
  const products = data.products
    .filter((p) => p.status === "Publicado")
    .map((p) => ({
      ...p,
      price: p.price / 100,
      audio: "/api/audio/" + p.id,
      c: ["#9792fc", "#ff6a34", "#da5894", "#76c8c0", "#b6ef48", "#598bfd"][
        p.id % 6
      ],
      d: "#151324",
    }));
  beats = products.filter((p) => p.type === "Beat");
  packs = products.filter((p) => p.type !== "Beat");
  render();
}
async function perform(url, b, done) {
  try {
    const result = await api(url, b);
    if (result.notice) {
      modal(
        "Sua conta",
        "<p>" + e(result.notice) + "</p><br>" + action("Entrar", "login()"),
      );
      return;
    }
    if (result.url) {
      location.assign(result.url);
      return;
    }
    closeModal();
    await refresh();
    done?.();
    toast("Tudo certo");
  } catch (err) {
    toast(err.message);
  }
}
const change = (action, b, done) => perform("action", { action, ...b }, done);
function toggleList(kind, ref, add) {
  if (!user) return login();
  return change("library", { kind, ref, add });
}
function favorite(id) {
  toggleList("favorites", id, !favorites.has(id));
}
function modal(name, s) {
  openModal(head(name, "", btn("✕", "closeModal()", "icon")) + s);
  lucide.createIcons();
}
function form(fields, submit, label = "Salvar") {
  modal(
    submit.title || label,
    `<form id="entry" class="formgrid">${fields}<button class="primary">${label}</button></form>`,
  );
  $("entry").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.currentTarget,
      button = f.querySelector("button.primary");
    button.disabled = true;
    try {
      const fd = new FormData(f);
      await submit(Object.fromEntries(fd), fd);
    } finally {
      button.disabled = false;
    }
  };
}
const field = (name, label, type = "text", attrs = "") =>
  `<label>${label}<input required name="${name}" type="${type}" ${attrs}></label>`;
const select = (name, label, vals) =>
  `<label>${label}<select name="${name}" required>${vals.map((v) => `<option>${e(v)}</option>`).join("")}</select></label>`;
const area = (label, value = "") =>
  `<label>${label}<textarea required name="body" maxlength="4000">${e(value)}</textarea></label>`;
function login(reg = false) {
  form(
    (reg
      ? field("name", "Nome público", "text", 'maxlength="36"') +
        select("role", "Perfil", ["Artista", "Produtor", "Empresa"])
      : "") +
      field("email", "E-mail", "email") +
      field(
        "password",
        "Senha · mínimo de 10 caracteres",
        "password",
        'minlength="10"',
      ) +
      (!reg && data.supabaseAuth
        ? '<button type="button" class="textbtn" onclick="authEmail(false)">Esqueci minha senha</button><button type="button" class="textbtn" onclick="authEmail(true)">Reenviar confirmação</button>'
        : "") +
      `<button type="button" class="textbtn" onclick="login(${!reg})">${reg ? "Já tenho conta" : "Criar minha conta"}</button>`,
    (b) => perform("auth", { ...b, action: reg ? "register" : "login" }),
    reg ? "Criar conta" : "Entrar",
  );
}
function gate() {
  return (
    title(
      "SeuBeat",
      "Seu espaço na música.",
      "Entre para acessar sua biblioteca e acompanhar seus projetos.",
    ) +
    btn("Entrar", "login()", "primary") +
    " " +
    action("Criar conta", "login(true)")
  );
}
function recommend(q) {
  const words = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1);
  const tags = (b) =>
    words([b.name, b.producer, b.tags, b.genre, b.key, b.bpm].join(" "));
  const taste = all()
    .filter((b) => favorites.has(b.id))
    .flatMap(tags);
  return beats
    .map((b) => {
      const t = tags(b);
      return {
        b,
        score:
          words(q).filter((w) => t.includes(w)).length * 100 +
          taste.filter((w) => t.includes(w)).length +
          (data.library.some((x) => x.kind === "following" && x.pid === b.owner)
            ? 3
            : 0) -
          (favorites.has(b.id) ? 10 : 0),
      };
    })
    .filter((x) => !q || x.score >= 90)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.b);
}
function match() {
  return (
    title(
      "SeuBeat Match",
      "Encontre o seu som.",
      "Combinação por tags, BPM, tom e preferências da biblioteca.",
    ) +
    searchBox(
      "desc",
      "Ex. trap piano 140 Am",
      "description=$('desc').value;render()",
      description,
    ) +
    box(
      '<div id="similar"><h3>Encontrar pelo áudio</h3><p>Compare um trecho de até 10 MB com até 12 prévias neste dispositivo.</p><input type=file accept=audio/* onchange=compareAudio(this)><p id=matchStatus></p></div>',
    ) +
    "<div id=results>" +
    cards(recommend(description)) +
    "</div>"
  );
}
function showDetail() {
  const b = item(detailId);
  if (!b) return;
  modal(
    e(b.name),
    row(
      e(b.producer) + " · " + e(b.genre) + " · " + b.bpm + " BPM · " + e(b.key),
      action("Ouvir", "playTrack(" + b.id + ")"),
    ) +
      `<p>Titularidade declarada por ${e(b.rights)}</p>` +
      row(
        action(
          playlist.has(b.id) ? "Remover da playlist" : "Salvar na playlist",
          `toggleList('playlist',${b.id},${!playlist.has(b.id)})`,
        ),
        btn("Negociar", `post('Proposta',${b.owner},${b.id})`),
      ) +
      ["Basic", "Exclusive"]
        .slice(0, b.exclusive ? 2 : 1)
        .map(
          (l, i) =>
            `<button class="license ${i === licenseChoice ? "selected" : ""}" onclick="licenseChoice=${i};showDetail()"><b>${l}</b><span class="grow">${i ? "Exclusiva" : "Não exclusiva"}</span>${i ? money(b.exclusive) : BR(b.price)}</button>`,
        )
        .join("") +
      btn("Adicionar ao carrinho", "addCart()", "primary"),
  );
}
function addCart() {
  const b = item(detailId);
  cart = cart.filter((x) => x.id !== b.id);
  cart.push({
    name: b.name,
    id: b.id,
    license: licenseChoice ? "Exclusive" : "Basic",
    amount: licenseChoice ? b.exclusive : Math.round(b.price * 100),
  });
  closeModal();
  go("cart");
}
function cartPage() {
  return (
    title("Checkout", "Seu carrinho.") +
    (!cart.length
      ? empty("Carrinho vazio. " + link("market", "Explorar beats"))
      : box(
          cart
            .map((x, i) =>
              row(
                e(x.name) + " · " + x.license,
                money(x.amount) +
                  btn("Remover", `cart.splice(${i},1);render()`),
              ),
            )
            .join("") +
            row("Total", money(cart.reduce((s, x) => s + x.amount, 0))) +
            (!user
              ? btn("Entrar para continuar", "login()", "primary")
              : !data.enabled
                ? empty("Pagamentos indisponíveis")
                : `<p class="notice">${e(data.terms)}</p><label><input type="checkbox" onchange="$('pay').disabled=!this.checked"> Li e aceito os termos acima</label><br><button id="pay" class="primary" disabled onclick="this.disabled=true;perform('checkout',{items:cart,terms:data.terms},()=>{cart=[];go('account')}).finally(()=>this.disabled=false)">${data.mode === "sandbox" ? "Testar compra sem cobrança" : "Ir para pagamento"}</button>`),
        ))
  );
}
function account() {
  if (!user) return gate();
  return (
    title(user.role, e(user.name), e(user.email)) +
    '<a href="/api/export" class="textbtn">Exportar meus dados</a> · ' +
    action("Sair", "perform('auth',{action:'logout'},()=>location.reload())") +
    `<section class="section">${head("Compras e licenças", "", btn("Atualizar", "refresh()"))}${box(
      data.orders
        .filter((o) => o.buyer === user.id)
        .map((o, i) =>
          row(
            e(o.name) +
              " · " +
              o.license +
              " · " +
              o.state +
              " · " +
              money(o.amount),
            o.state === "Pago"
              ? `<a class="primary" href="/api/download/${o.code}">Download</a>` +
                  action("Licença", `license('${o.code}')`)
              : "",
          ),
        )
        .join("") || "Nenhuma compra.",
    )}</section>` +
    posts("Inscrição")
  );
}
function license(code) {
  const o = data.orders.find((o) => o.code === code),
    a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([o.terms], { type: "text/plain" }));
  a.download = code + ".txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function producerCards() {
  return (
    title("SeuBeat Connect", "Lojas dos produtores.") +
    `<div class="grid">${data.people
      .filter((p) => ["Admin", "Produtor"].includes(p.role) && !p.blocked)
      .map((p) =>
        box(
          `<h3>${e(p.name)}</h3><p>${e(p.bio)}</p>` +
            action("Ver loja", `shopId=${p.id};go('store')`),
        ),
      )
      .join("")}</div>`
  );
}
function storePage() {
  const p = data.people.find((x) => x.id === shopId);
  if (!p) return producerCards();
  const follows = data.library.some(
    (l) => l.kind === "following" && l.pid === p.id,
  );
  return (
    title("Loja", e(p.name), e(p.bio)) +
    row(
      action(
        follows ? "Deixar de seguir" : "Seguir",
        `toggleList('following',${p.id},${!follows})`,
      ),
      btn("Mensagem", `post('Mensagem',${p.id})`),
    ) +
    cards(all().filter((x) => x.owner === p.id))
  );
}
function uploadBeat() {
  form(
    field("name", "Nome do produto") +
      select("type", "Formato", ["Beat", "Kit", "Sample", "Loop"]) +
      select(
        "genre",
        "Gênero",
        genres.map((g) => g[0]),
      ) +
      field("bpm", "BPM", "number", 'min="1" max="320"') +
      field("key", "Tom (Am, C#, Gm)") +
      field("tags", "Tags e instrumentos") +
      field("price", "Basic (R$)", "number", 'min="1" step=".01"') +
      field(
        "exclusive",
        "Exclusive (R$) · zero desativa",
        "number",
        'min="0" step=".01" value="0"',
      ) +
      field("rights", "Nome público do titular dos direitos") +
      field(
        "preview",
        "Prévia pública WAV ou MP3 · 15 MB",
        "file",
        'accept=".wav,.mp3"',
      ) +
      field(
        "master",
        "Original privado WAV, MP3 ou ZIP · 50 MB",
        "file",
        'accept=".wav,.mp3,.zip"',
      ),
    (_, fd) => perform("products", fd),
    "Cadastrar produto",
  );
}
function editProduct(id) {
  const p = data.products.find((p) => p.id === id);
  form(
    select("state", "Visibilidade", [
      ...new Set([
        ...(p.status === "Revisão" ? [] : [p.status]),
        "Publicado",
        "Oculto",
        ...(adminUser() ? ["Suspenso"] : []),
      ]),
    ]) +
      field(
        "price",
        "Basic (R$)",
        "number",
        `step=".01" value="${p.price / 100}"`,
      ) +
      field(
        "exclusive",
        "Exclusive (R$)",
        "number",
        `step=".01" value="${p.exclusive / 100}"`,
      ),
    (b) =>
      change("product", {
        ref: id,
        state: b.state,
        amount: Math.round(b.price * 100),
        exclusive: Math.round(b.exclusive * 100),
      }),
    "Atualizar produto",
  );
}
function catalog(global = false) {
  return box(
    data.products
      .filter((p) => global || p.owner === user.id)
      .map((p) =>
        row(
          e(p.name) +
            " · " +
            e(p.producer) +
            " · " +
            e(p.rights) +
            " · " +
            money(p.price) +
            " · " +
            p.status,
          p.status === "Vendido"
            ? ""
            : '<audio controls preload="none" style="width:190px" src="/api/audio/' +
                p.id +
                '"></audio>' +
                action("Gerenciar", "editProduct(" + p.id + ")"),
        ),
      )
      .join("") || "Sem produtos cadastrados.",
  );
}
function studio() {
  if (!user) return gate();
  if (!canSell())
    return empty(
      "A venda exige uma conta de produtor. " + link("account", "Minha conta"),
    );
  return (
    title("SeuBeat Studio", "Meu catálogo.", e(user.bio)) +
    row(
      btn("Novo produto", "uploadBeat()", "primary"),
      action(
        "Personalizar loja",
        "form(area('Descrição pública',user.bio),b=>change('bio',b),'Salvar loja')",
      ) + link("finance", "Ver vendas"),
    ) +
    catalog() +
    section("Clubes", true)
  );
}
function financePage(global = false) {
  if (!user) return gate();
  const sales = data.orders.filter((o) => global || o.seller === user.id),
    paid = sales.filter((o) => o.state === "Pago"),
    sum = (k) => paid.reduce((s, x) => s + x[k], 0);
  return (
    title(
      "Financeiro",
      global ? "Vendas da plataforma." : "Minhas vendas.",
      data.mode === "sandbox"
        ? "Valores de teste, sem movimentação financeira."
        : "Valores brutos antes de tarifas, estornos e repasses.",
    ) +
    `<div class="statgrid">${stat("Vendas", paid.length) + stat("Bruto", money(sum("amount"))) + stat("Comissão", money(sum("fee"))) + stat("Após comissão", money(sum("amount") - sum("fee")))}</div>` +
    box(
      sales
        .map((o) =>
          row(e(o.name) + " · " + o.created + " · " + o.state, money(o.amount)),
        )
        .join("") || "Nenhuma venda",
    ) +
    (global ? "" : section("Saque", canSell()))
  );
}
const publish = ["Academy", "Live", "Planos", "Marcas", "Anúncio"];
function post(kind, target = 0, ref = 0) {
  if (!user) return login();
  const to =
    ["Mensagem", "Proposta"].includes(kind) && !target
      ? `<label>Destinatário<select name="target" required>${data.people
          .filter((x) => x.id !== user.id)
          .map((x) => `<option value="${x.id}">${e(x.name)}</option>`)
          .join("")}</select></label>`
      : "";
  form(
    to +
      field(
        "title",
        "Título",
        "text",
        `maxlength="100" value="${e(item(ref)?.name && kind === "Proposta" ? item(ref).name : "")}"`,
      ) +
      area(kind === "Proposta" ? "Proposta, valor e condições" : "Descrição"),
    (b) => change("post", { kind, ref, target, ...b }),
    "Enviar · " + kind,
  );
}
function resolve(ref, state = "Encerrado") {
  change("resolve", { ref, state });
}
function posts(k, onlyOpen = false) {
  const rows = data.posts.filter(
    (x) =>
      x.kind === k &&
      (!(
        onlyOpen ||
        publish.includes(k) ||
        k === "Clubes" ||
        k === "Oportunidades"
      ) ||
        x.state === "Aberto"),
  );
  if (!rows.length)
    return onlyOpen ? "" : empty("Nenhum registro por enquanto.");
  return box(
    rows
      .map((x) => {
        const mine = x.owner === user?.id,
          open = x.state === "Aberto";
        let buttons = "";
        if (
          open &&
          ["Academy", "Live", "Planos", "Clubes"].includes(k) &&
          !mine
        )
          buttons = action(
            ["Planos", "Clubes"].includes(k)
              ? "Tenho interesse"
              : "Inscrever-se",
            `enroll(${x.id})`,
          );
        if (open && k === "Oportunidades" && !mine)
          buttons = action(
            "Enviar proposta",
            `post('Proposta',${x.owner},${x.id})`,
          );
        if (k === "Mensagem" || k === "Proposta")
          buttons += btn(
            "Responder",
            `post('Mensagem',${mine ? x.target : x.owner},${x.id})`,
          );
        if (open && k === "Proposta" && !mine)
          buttons +=
            action("Aceitar", `resolve(${x.id},'Aceita')`) +
            btn("Recusar", `resolve(${x.id},'Recusada')`);
        if (
          open &&
          (mine ||
            (k === "Mensagem" && x.target === user?.id) ||
            (adminUser() &&
              !publish.includes(k) &&
              k !== "Proposta" &&
              k !== "Mensagem" &&
              k !== "Projeto"))
        )
          buttons += btn("Encerrar", `resolve(${x.id})`);
        if (
          adminUser() &&
          !mine &&
          ["Saque", "Boost", "Parceria", "Suporte", "Protect"].includes(k)
        )
          buttons += action("Responder", `post('Mensagem',${x.owner},${x.id})`);
        return row(
          `<small>${who(x.owner)} ${x.target ? " → " + who(x.target) : ""} · ${x.created} · ${x.state}</small><h3>${e(x.title)}</h3><p class="bodycopy">${e(x.body)}</p>`,
          buttons,
        );
      })
      .join(""),
  );
}
function enroll(ref) {
  if (!user) return login();
  const x = data.posts.find((p) => p.id === ref);
  change("post", {
    kind: "Inscrição",
    title: x.title,
    body: x.kind + " · sem cobrança",
    ref,
  });
}
function section(k, create = false) {
  return `<section class="section">${head(k, "", create ? btn("+ Novo", `post('${k}')`, "primary") : "")}${posts(k)}</section>`;
}
function admin() {
  if (!adminUser()) return empty("Área restrita.");
  return (
    title("Administração", "Visão geral.") +
    row(
      "Comissão atual de " + data.fee + "%",
      action(
        "Alterar",
        "form(field('fee','Percentual','number'),b=>change('fee',b),'Salvar percentual')",
      ),
    ) +
    head("Usuários") +
    box(
      data.people
        .map((p) =>
          row(
            e(p.name) + " · " + p.role,
            p.id === user.id
              ? ""
              : btn(
                  p.blocked ? "Reativar" : "Bloquear",
                  `change('block',{ref:${p.id}})`,
                ),
          ),
        )
        .join(""),
    ) +
    head("Catálogo") +
    catalog(true) +
    financePage(true) +
    [
      ...publish,
      "Parceria",
      "Protect",
      "Suporte",
      "Saque",
      "Boost",
      "Inscrição",
    ]
      .map((k) => section(k, publish.includes(k)))
      .join("") +
    head("Auditoria") +
    box(
      data.logs
        .map((l) =>
          row(l.created + " · " + l.action, "#" + l.actor + " / " + e(l.ref)),
        )
        .join(""),
    )
  );
}
const screens = {
  projects: ["Meus projetos", "Projeto"],
  opportunities: ["Oportunidades", "Oportunidades"],
  connect: ["Conexões", "Mensagem", "Proposta"],
  boost: ["SeuBeat Boost", "Boost"],
  protect: ["SeuBeat Protect", "Protect"],
  plans: ["Planos profissionais", "Planos"],
  partners: ["Parceiros", "Marcas", "Parceria"],
  membership: ["Clubes de assinatura", "Clubes"],
  live: ["SeuBeat Live", "Live"],
  academy: ["SeuBeat Academy", "Academy"],
  help: ["Central de ajuda", "Suporte"],
};
const notes = {
  protect: "Registre a obra, o titular e as evidências para análise da equipe.",
  boost: "Solicite divulgação à equipe. A publicação depende de análise.",
  plans: "Registre interesse sem cobrança recorrente.",
  membership: "Manifeste interesse nos clubes dos produtores.",
  connect:
    "O aceite de propostas registra a negociação, sem transferência financeira.",
};
function screen() {
  const [name, ...kinds] = screens[page];
  return (
    title("SeuBeat", name, notes[page] || "") +
    kinds
      .map((k) =>
        section(
          k,
          publish.includes(k)
            ? adminUser()
            : ["Boost", "Clubes"].includes(k)
              ? canSell()
              : true,
        ),
      )
      .join("")
  );
}
function render() {
  if (!data) return;
  document.title =
    "SeuBeat — " +
    (side.flatMap((s) => s[1]).find((x) => x[0] === page)?.[2] ||
      "Marketplace");
  $("nav").innerHTML = topnav
    .map(([p, t]) => btn(t, `go('${p}')`, p === page ? "active" : ""))
    .join("");
  let i = 0;
  $("sidebar").innerHTML = side
    .map(
      ([name, links]) =>
        `<div class="sideLabel">${name}</div>` +
        links
          .map(([p, _, t]) => {
            const sym = symbols[i++];
            return p === "admin" && !adminUser()
              ? ""
              : btn(
                  icon(sym) + t,
                  `go('${p}')`,
                  "sideLink " + (page === p ? "active" : ""),
                );
          })
          .join("") +
        '<div class="sideDivider"></div>',
    )
    .join("");
  const pages = {
    home,
    market,
    match,
    account,
    studio,
    admin,
    cart: cartPage,
    producers: producerCards,
    store: storePage,
    finance: financePage,
    samples: () =>
      title("SeuBeat Market", "Samples, loops & kits.") + cards(packs),
    favorites: () =>
      title("Biblioteca", "Favoritos.") +
      cards(all().filter((b) => favorites.has(b.id))),
    playlists: () =>
      title("Biblioteca", "Minha playlist.") +
      cards(all().filter((b) => playlist.has(b.id))),
  };
  const locked =
    !user &&
    [
      "projects",
      "favorites",
      "playlists",
      "connect",
      "boost",
      "help",
      "protect",
    ].includes(page);
  $("main").innerHTML =
    (locked
      ? gate()
      : Object.hasOwn(pages, page)
        ? pages[page]()
        : Object.hasOwn(screens, page)
          ? screen()
          : home()) +
    `<div class="sectionFooter">${data.mode === "sandbox" ? "Ambiente de testes · sem cobrança" : "SeuBeat"} ${link("help", "Ajuda")} ${link("partners", "Parcerias")}</div>`;
  $("cartCount").textContent = cart.length;
  $("identity").textContent = user ? "Minha conta" : "Entrar";
  const inbox = data.posts.filter(
    (x) =>
      x.target === user?.id &&
      x.state === "Aberto" &&
      ["Mensagem", "Proposta"].includes(x.kind),
  ).length;
  if (inbox)
    $("sidebar")
      .querySelectorAll(".sideLink")[10]
      .append(" (" + inbox + ")");
  polishScreen();
  updatePlayer();
  lucide.createIcons();
}
function authEmail(resend) {
  form(
    field("email", "E-mail cadastrado", "email", 'autocomplete="email"') +
      (resend
        ? ""
        : "<p>Abra o link neste mesmo navegador em até 15 minutos.</p>"),
    (b) => perform("auth", { ...b, action: resend ? "resend" : "recover" }),
    resend ? "Reenviar confirmação" : "Receber link de recuperação",
  );
}
function authLanding() {
  if (!data.supabaseAuth) return;
  const messages = {
    confirmed: "Confirmação recebida. Entre com seu e-mail e senha.",
    "invalid-link": "Este link expirou ou já foi usado.",
    "other-browser": "Abra o link no navegador em que solicitou a recuperação.",
  };
  if (!Object.hasOwn(messages, page) && page !== "new-password") return;
  const step = page;
  history.replaceState(null, "", "/#account");
  page = "account";
  render();
  if (step === "new-password")
    return form(
      field(
        "password",
        "Nova senha",
        "password",
        'minlength="10" maxlength="128" autocomplete="new-password"',
      ) +
        field(
          "repeat",
          "Confirme a nova senha",
          "password",
          'autocomplete="new-password"',
        ),
      (b) =>
        b.password === b.repeat
          ? perform("auth", { password: b.password, action: "reset" })
          : toast("As senhas não coincidem."),
      "Redefinir senha",
    );
  modal(
    "Sua conta",
    "<p>" + messages[step] + "</p><br>" + action("Entrar", "login()"),
  );
}
refresh()
  .then(authLanding)
  .catch((err) => {
    console.error(err);
    toast(err.message);
  });

// Descritores normalizados de dinâmica, brilho e periodicidade do envelope.
function fingerprint(buffer) {
  const samples = buffer.getChannelData(0),
    step = Math.floor(buffer.sampleRate / 100);
  const env = [],
    n = Math.min(samples.length, buffer.sampleRate * 30);
  let high = 0,
    sum = 0,
    changes = 0;
  for (let i = 1; i + step < n; i += step) {
    let power = 0;
    for (let j = i; j < i + step; j++) {
      const x = samples[j],
        y = samples[j - 1];
      power += x * x;
      high += (x - y) ** 2;
      if (x * y < 0) changes++;
    }
    env.push(Math.sqrt(power));
    sum += power;
  }
  if (env.length < 100 || !sum)
    throw Error("Use pelo menos um segundo de áudio com som.");
  const mean = env.reduce((s, x) => s + x, 0) / env.length;
  const centered = env.map((x) => x / mean - 1);
  const variance = centered.reduce((s, x) => s + x * x, 0) || 1;
  const result = [
    Math.sqrt(high / sum) * 3,
    (changes / n) * 6,
    Math.sqrt(variance / env.length),
  ];
  for (let lag = 10; lag <= 90; lag += 2) {
    let corr = 0;
    for (let i = lag; i < centered.length; i++)
      corr += centered[i] * centered[i - lag];
    result.push(corr / variance);
  }
  return result;
}
async function compareAudio(input) {
  const file = input.files[0],
    status = $("matchStatus"),
    results = $("results");
  if (!file || file.size > 10000000) {
    status.textContent = "Selecione um trecho de até 10 MB.";
    return;
  }
  input.disabled = true;
  const context = new OfflineAudioContext(1, 1, 16000);
  const analyze = async (blob) =>
    fingerprint(await context.decodeAudioData(await blob.arrayBuffer()));
  try {
    const reference = await analyze(file),
      r = [];
    for (const b of beats.slice(0, 12)) {
      if (!input.isConnected) return;
      status.textContent = "Comparando com " + b.name + "…";
      try {
        const v = await analyze(await (await fetch(b.audio)).blob());
        r.push({ b, d: v.reduce((s, x, i) => s + (x - reference[i]) ** 2, 0) });
      } catch {}
    }
    status.textContent = r.length
      ? "Ordenado por semelhança de timbre, dinâmica e ritmo."
      : "Sem prévias compatíveis.";
    results.innerHTML = cards(r.sort((a, b) => a.d - b.d).map((x) => x.b));
    syncPlayback();
  } catch {
    status.textContent =
      "Não foi possível analisar o trecho. Tente outro WAV ou MP3.";
  } finally {
    input.disabled = false;
  }
}
