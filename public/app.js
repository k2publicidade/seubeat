const $ = (id) => document.getElementById(id),
  BR = (x) =>
    Number(x).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  escapeHtml = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const genres = [
  ["Trap", "#4b5c26", "808 · melódico"],
  ["Funk", "#71364d", "Mandela · melódico"],
  ["Hip-Hop", "#50516d", "Boom bap · rap"],
  ["R&B", "#634b80", "Soul · chill"],
  ["Drill", "#2b5666", "UK · dark"],
  ["Afrobeat", "#72552b", "Afro · dance"],
];
const topnav = [
  ["home", "Início"],
  ["market", "Marketplace"],
  ["producers", "Produtores"],
  ["opportunities", "Oportunidades"],
  ["plans", "Planos"],
];
const side = [
  [
    "DESCOBRIR",
    [
      ["home", "⌂", "Início"],
      ["market", "♫", "Explorar beats"],
      ["match", "✧", "SeuBeat Match"],
      ["samples", "◉", "Samples & kits"],
      ["producers", "♙", "Produtores"],
      ["opportunities", "◈", "Oportunidades"],
    ],
  ],
  [
    "MINHA BIBLIOTECA",
    [
      ["favorites", "♡", "Favoritos"],
      ["playlists", "▤", "Minhas playlists"],
      ["account", "▣", "Compras e licenças"],
      ["projects", "▱", "Meus projetos"],
      ["connect", "◌", "Conexões e mensagens"],
    ],
  ],
  [
    "PARA PRODUTORES",
    [
      ["studio", "▥", "SeuBeat Studio"],
      ["boost", "⌁", "SeuBeat Boost"],
      ["protect", "◇", "SeuBeat Protect"],
      ["plans", "◈", "Planos profissionais"],
      ["partners", "✚", "Parceiros"],
      ["admin", "⚙", "Painel administrativo"],
    ],
  ],
];
function toast(t) {
  $("toast").textContent = t;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2900);
}
function go(p, opts = {}) {
  setMenu(false);
  if (p === "market" && !opts.keep) {
    genre = "Todos";
    query = "";
    bpm = "Todos";
  }
  page = p;
  location.hash = p;
  render();
  window.scrollTo(0, 0);
}
function title(label, h, desc = "") {
  return (
    '<div class="eyebrow">' +
    label +
    '</div><h1 class="pageTitle">' +
    h +
    '</h1><p class="pageLead">' +
    desc +
    "</p>"
  );
}
function head(h, sub = "", action = "") {
  return (
    '<div class="sectionHead"><div><h2>' +
    h +
    "</h2>" +
    (sub ? "<p>" + sub + "</p>" : "") +
    "</div>" +
    action +
    "</div>"
  );
}
function btn(t, action, cl = "textbtn") {
  return (
    '<button class="' + cl + '" onclick="' + action + '">' + t + "</button>"
  );
}
function art(b, play = false) {
  return (
    '<div class="art style' +
    (b.id % 4) +
    '" style="--c:' +
    b.c +
    ";--d:" +
    b.d +
    '"><span class="art-title">' +
    escapeHtml(b.name) +
    "</span><small>" +
    escapeHtml(b.producer) +
    " / " +
    escapeHtml(b.genre) +
    "</small>" +
    (play
      ? '<button class="artPlay" onclick="playTrack(' +
        b.id +
        ')" aria-label="Ouvir ' +
        escapeHtml(b.name) +
        '">▶</button>'
      : "") +
    "</div>"
  );
}
function card(b) {
  return (
    '<article class="beat" data-track="' +
    b.id +
    '">' +
    art(b, !!b.audio) +
    '<div class="beatContent"><button class="beatName" onclick="detail(' +
    b.id +
    ')">' +
    escapeHtml(b.name) +
    '</button><div class="beatMeta">' +
    escapeHtml(b.producer) +
    " · " +
    escapeHtml(b.genre) +
    (b.bpm ? " · " + b.bpm + " BPM" : "") +
    '</div><div class="row between"><button class="beatPrice" onclick="detail(' +
    b.id +
    ')">' +
    BR(b.price) +
    '</button><button title="Favorito" class="icon favorite ' +
    (favorites.has(b.id) ? "active" : "") +
    '" onclick="favorite(' +
    b.id +
    ')">' +
    (favorites.has(b.id) ? "♥" : "♡") +
    "</button></div></div></article>"
  );
}
function cards(list) {
  return list.length
    ? '<div class="grid">' + list.map(card).join("") + "</div>"
    : '<div class="empty">Nenhum produto encontrado. Tente alterar os filtros.</div>';
}
function bars(seed) {
  return (
    '<div class="wave" aria-hidden="true">' +
    Array.from(
      { length: 50 },
      (_, i) =>
        '<i style="--h:' +
        (15 +
          Math.abs(Math.sin(i * 2.17 + seed) * Math.cos(i * 0.23 + seed)) *
            85) +
        '%"></i>',
    ).join("") +
    "</div>"
  );
}
function tracklist(list) {
  return list.length
    ? '<div class="listing">' +
        list
          .map(
            (b) =>
              '<div class="trackrow"><button onclick="playTrack(' +
              b.id +
              ')" aria-label="Ouvir">' +
              art(b) +
              '</button><div><button class="beatName" onclick="detail(' +
              b.id +
              ')">' +
              escapeHtml(b.name) +
              '</button><div class="beatMeta">' +
              escapeHtml(b.producer) +
              " · " +
              escapeHtml(b.genre) +
              "</div></div>" +
              bars(b.id) +
              '<span class="bpm muted">' +
              b.bpm +
              ' BPM</span><span class="hideSmall muted">' +
              b.key +
              '</span><button class="primary" onclick="detail(' +
              b.id +
              ')">' +
              BR(b.price) +
              '</button><button class="icon favorite ' +
              (favorites.has(b.id) ? "active" : "") +
              '" onclick="favorite(' +
              b.id +
              ')">' +
              (favorites.has(b.id) ? "♥" : "♡") +
              "</button></div>",
          )
          .join("") +
        "</div>"
    : '<div class="empty">Nenhum beat encontrado.</div>';
}
function chips() {
  return (
    '<div class="chips">' +
    ["Todos", ...genres.map((g) => g[0])]
      .map(
        (g) =>
          '<button class="chip ' +
          (genre === g ? "active" : "") +
          '" onclick="filterGenre(\'' +
          g +
          "')\">" +
          g +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function filterGenre(g) {
  genre = g;
  query = "";
  if (page !== "market") go("market", { keep: true });
  else render();
}
function searchBox(id, placeholder, action, value = "") {
  return (
    '<form class="searchbar" onsubmit="event.preventDefault();' +
    action +
    '"><span><i data-lucide="search"></i></span><input id="' +
    id +
    '" placeholder="' +
    placeholder +
    '" value="' +
    escapeHtml(value) +
    '" aria-label="Pesquisa"><button class="primary">Buscar</button></form>'
  );
}
function market() {
  let r = beats.filter(
    (b) =>
      (genre === "Todos" || b.genre === genre) &&
      (!query ||
        query
          .toLowerCase()
          .split(/\s+/)
          .every((word) =>
            (b.name + " " + b.producer + " " + b.genre + " " + b.tags)
              .toLowerCase()
              .includes(word),
          )) &&
      (bpm === "Todos" ||
        (bpm === "slow"
          ? b.bpm < 100
          : bpm === "mid"
            ? b.bpm >= 100 && b.bpm < 135
            : b.bpm >= 135)),
  );
  if (sort === "low") r.sort((a, b) => a.price - b.price);
  if (sort === "high") r.sort((a, b) => b.price - a.price);
  if (sort === "new") r.sort((a, b) => b.id - a.id);
  return (
    title(
      "SeuBeat Market",
      "Explore instrumentais.",
      "Filtre por estilo, andamento e preço.",
    ) +
    searchBox(
      "marketSearch",
      "Buscar nome, produtor, gênero ou sentimento",
      "query=$('marketSearch').value;render()",
      query,
    ) +
    chips() +
    '<div class="filterbar"><select aria-label="BPM" onchange="bpm=this.value;render()"><option value="Todos">Todos os BPM</option><option value="slow" ' +
    (bpm === "slow" ? "selected" : "") +
    '>Abaixo de 100</option><option value="mid" ' +
    (bpm === "mid" ? "selected" : "") +
    '>100–134</option><option value="fast" ' +
    (bpm === "fast" ? "selected" : "") +
    '>135 ou mais</option></select><select aria-label="Ordenar" onchange="sort=this.value;render()"><option value="popular">Relevância</option><option value="low" ' +
    (sort === "low" ? "selected" : "") +
    '>Menor preço</option><option value="high" ' +
    (sort === "high" ? "selected" : "") +
    '>Maior preço</option><option value="new" ' +
    (sort === "new" ? "selected" : "") +
    ">Mais recentes</option></select>" +
    btn(
      "Grade",
      "view='grid';render()",
      view === "grid" ? "primary" : "outline",
    ) +
    btn(
      "Lista",
      "view='list';render()",
      view === "list" ? "primary" : "outline",
    ) +
    '</div><p style="margin-bottom:15px">' +
    r.length +
    " instrumentais encontrados</p>" +
    (view === "grid" ? cards(r) : tracklist(r))
  );
}
function detail(id) {
  const b = item(id);
  if (!b) return;
  detailId = id;
  licenseChoice = 0;
  showDetail();
}
function tabs(list, value, field) {
  return (
    '<div class="tabs">' +
    list
      .map(
        (t) =>
          '<button class="' +
          (t === value ? "active" : "") +
          '" onclick="' +
          field +
          "='" +
          t +
          "';render()\">" +
          t +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function stat(label, val, desc = "") {
  return (
    '<div class="card"><small>' +
    label +
    '</small><div class="stat">' +
    val +
    "</div><small>" +
    desc +
    "</small></div>"
  );
}
function openModal(s) {
  if (!$("modal").classList.contains("open")) opener = document.activeElement;
  $("dialog").innerHTML = s;
  $("modal").classList.add("open");
  const d = $("dialog");
  d.setAttribute("aria-label", d.querySelector("h2")?.textContent || "SeuBeat");
  (
    d.querySelector("input") ||
    d.querySelector(".license.selected") ||
    d.querySelector("button")
  )?.focus({ preventScroll: true });
}
function closeModal() {
  if (!$("modal").classList.contains("open")) return;
  $("modal").classList.remove("open");
  opener?.focus({ preventScroll: true });
}
const audio = $("audio");
audio.volume = 0.65;
function playTrack(id) {
  const b = item(id);
  if (!b || !b.audio) {
    toast("Prévia ainda não disponível");
    return;
  }
  if (current === id) {
    toggleAudio();
    return;
  }
  current = id;
  audio.src = b.audio;
  startPreview().catch(() => toast("Toque no player para reproduzir"));
  updatePlayer();
}
function toggleAudio() {
  if (current === null) {
    playTrack(((page === "home" && deckTrack()) || beats[0])?.id);
    return;
  }
  if (audio.paused)
    startPreview().catch(() => toast("Não foi possível reproduzir a prévia"));
  else audio.pause();
}
function stepTrack(dir) {
  let list =
      page === "home" &&
      deckList.length &&
      (current === null || deckList.some((x) => x.id === current))
        ? deckList
        : all().filter((b) => b.audio),
    i = list.findIndex((b) => b.id === current);
  if (list.length) playTrack(list[(i + dir + list.length) % list.length].id);
}
function updatePlayer() {
  syncPlayback();
  const b = item(current);
  if (b) {
    $("nowArt").innerHTML = art(b);
    $("nowTitle").textContent = b.name;
    $("nowArtist").textContent = b.producer + " · " + b.genre;
    $("nowHeart").textContent = favorites.has(b.id) ? "♥" : "♡";
  }
  $("playButton").textContent = audio.paused ? "▶" : "❚❚";
}
function formatTime(x) {
  if (!Number.isFinite(x)) return "0:00";
  return Math.floor(x / 60) + ":" + String(Math.floor(x % 60)).padStart(2, "0");
}
audio.addEventListener("timeupdate", () => {
  $("progress").value = Number.isFinite(audio.duration)
    ? (audio.currentTime / audio.duration) * 100
    : 0;
  $("time").textContent = formatTime(audio.currentTime);
});
audio.addEventListener(
  "loadedmetadata",
  () => ($("duration").textContent = formatTime(audio.duration)),
);
audio.addEventListener("play", updatePlayer);
audio.addEventListener("pause", updatePlayer);
audio.addEventListener("ended", updatePlayer);
$("progress").addEventListener("input", (e) => {
  if (Number.isFinite(audio.duration))
    audio.currentTime = (Number(e.target.value) / 100) * audio.duration;
});
$("volume").addEventListener(
  "input",
  (e) => (audio.volume = Number(e.target.value) / 100),
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});
window.addEventListener("hashchange", () => {
  let p = location.hash.slice(1) || "home";
  if (p && p !== page) {
    page = p;
    render();
  }
});
let previousScreen;
function polishScreen() {
  const main = $("main");
  main.classList.toggle("enter", previousScreen !== page);
  previousScreen = page;
  const hero = main.querySelector(".hero");
  setupHome(hero);
  mountRecord(hero);
  syncRecord();
  if (hero || window.waveLoaded) {
    window.waveLoaded = true;
    import("./waves.js").then(({ attach }) => attach(hero)).catch(() => {});
  }
  if (hero)
    hero.onpointermove = (ev) => {
      if (ev.pointerType !== "mouse") return;
      const rect = hero.getBoundingClientRect();
      hero.style.setProperty(
        "--tiltX",
        ((ev.clientY - rect.top) / rect.height - 0.5) * -12 + "deg",
      );
      hero.style.setProperty(
        "--tiltY",
        ((ev.clientX - rect.left) / rect.width - 0.5) * 14 + "deg",
      );
    };
}
function syncPlayback() {
  syncDeck();
  const playing = !audio.paused;
  $("playButton").setAttribute("aria-label", playing ? "Pausar" : "Reproduzir");
  document.body.classList.toggle("listening", playing);
  for (const button of document.querySelectorAll(".artPlay")) {
    const active = Number(button.closest(".beat").dataset.track) === current;
    button.closest(".beat").classList.toggle("selectedTrack", active);
    button.textContent = active && playing ? "❚❚" : "▶";
    button.setAttribute(
      "aria-label",
      (active && playing ? "Pausar " : "Ouvir ") +
        button.closest(".beat").querySelector(".beatName").textContent,
    );
  }
}
let opener;
$("dialog").setAttribute("role", "dialog");
$("dialog").setAttribute("aria-modal", "true");
$("dialog").addEventListener("keydown", (ev) => {
  if (ev.key !== "Tab") return;
  const list = $("dialog").querySelectorAll(
    "button:not(:disabled),input,textarea,select,a[href]",
  );
  const first = list[0],
    last = list[list.length - 1];
  if (ev.shiftKey && ev.target === first) {
    ev.preventDefault();
    last.focus();
  } else if (!ev.shiftKey && ev.target === last) {
    ev.preventDefault();
    first.focus();
  }
});
$("nowHeart").setAttribute("aria-label", "Favoritar faixa atual");

// Render the radial mesh once. The CSS compositor animates its lighting and label.
let recordSurface;
async function mountRecord(hero) {
  if (!hero) return;
  try {
    recordSurface ??= renderRecord();
    const surface = await recordSurface;
    if (hero.isConnected && surface) {
      const disc = hero.querySelector(".platter");
      disc.prepend(surface);
      disc.classList.add("modeled");
    }
  } catch {
    /* CSS fallback on devices without WebGL2 */
  }
}
async function renderRecord() {
  const profile = await (await fetch("assets/record.bin")).arrayBuffer();
  if (profile.byteLength !== 1520) return;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 960;
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return;
  const program = gl.createProgram();
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
 layout(location=0) in vec2 ring;
 out vec3 pos;
 void main(){
 float a=6.2831853*float(gl_InstanceID+gl_VertexID%2)/360.;
 pos=vec3(ring.x*cos(a),ring.x*sin(a),ring.y);
 gl_Position=vec4(pos.xy/150.,-pos.z*.25,1.);
 }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 in vec3 pos;
 out vec4 color;
 void main(){
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 vec2 r=normalize(pos.xy);
 float beam=pow(abs(dot(r,normalize(vec2(.83,.56)))),16.);
 float rim=pow(abs(dot(r,normalize(vec2(-.42,.91)))),23.);
 float groove=clamp(.75+dot(n.xy,r)*2.7,.12,1.25);
 vec3 light=vec3(.048,.054,.068)+groove*(vec3(.07)+beam*vec3(.49,.49,.52)+rim*vec3(.16,.18,.12));
 if(length(pos.xy)<58.)light*=.52;
 color=vec4(light,1.);
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const rings = new Float32Array(profile);
  const pairs = new Float32Array(rings.length * 2);
  for (let i = 0; i < rings.length; i += 2)
    pairs.set([rings[i], rings[i + 1], rings[i], rings[i + 1]], i * 2);
  gl.bufferData(gl.ARRAY_BUFFER, pairs, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, pairs.length / 2, 360);
  if (gl.getError()) return;
  const img = document.createElement("canvas");
  img.width = img.height = 960;
  img.getContext("2d").drawImage(canvas, 0, 0);

  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return img;
}
const menuButton = document.querySelector('[aria-label="Abrir menu"]');
function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
}
menuButton.onclick = () =>
  setMenu(!document.body.classList.contains("menu-open"));
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && document.body.classList.contains("menu-open")) {
    setMenu(false);
    menuButton.focus();
  }
});
document.addEventListener("pointerdown", (ev) => {
  if (
    !ev.target.closest("#sidebar,.top") &&
    document.body.classList.contains("menu-open")
  )
    setMenu(false);
});

// Uma volta a cada oito batidas. A posição usa o relógio do player.
let visualContext,
  spectrum,
  bins,
  envelope = 0,
  peak = 0.015,
  spinFrame;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function startPreview() {
  try {
    if (!visualContext && window.AudioContext) {
      visualContext = new AudioContext();
      spectrum = visualContext.createAnalyser();
      spectrum.fftSize = 2048;
      spectrum.smoothingTimeConstant = 0.18;
      bins = new Float32Array(spectrum.frequencyBinCount);
      const source = visualContext.createMediaElementSource(audio);
      source.connect(visualContext.destination);
      source.connect(spectrum);
    }
    if (visualContext?.state === "suspended")
      visualContext.resume().catch(() => {});
  } catch {
    spectrum = null;
  }
  return audio.play();
}
function readBass() {
  let energy = 0;
  if (spectrum && !audio.paused && !audio.seeking && !audio.muted) {
    spectrum.getFloatFrequencyData(bins);
    const hz = visualContext.sampleRate / spectrum.fftSize;
    for (let i = Math.ceil(30 / hz); i * hz <= 155; i++)
      energy += 10 ** (bins[i] / 10);
    energy = Math.sqrt(energy);
  }
  peak = Math.max(0.015, peak * 0.988, energy);
  const level = Math.max(0, (energy / peak - 0.12) / 0.88);
  envelope += (level - envelope) * (level > envelope ? 0.83 : 0.24);
  return envelope;
}
function syncRecord() {
  cancelAnimationFrame(spinFrame);
  const disc = document.querySelector(".press");
  if (!disc) return;
  const tempo = item(current)?.bpm;
  if (!tempo || reducedMotion.matches) {
    disc.style.removeProperty("animation");
    disc.style.removeProperty("transform");
    return;
  }
  if (disc.closest(".offstage")) return;
  disc.style.animation = "none";
  function tick() {
    if (!disc.isConnected) return;
    if (reducedMotion.matches) {
      disc.style.removeProperty("transform");
      disc.style.removeProperty("animation");
      return;
    }
    const angle = (audio.currentTime * tempo * 360) / 480;
    disc.style.transform = "translateZ(3px) rotate(" + (angle - 14) + "deg)";
    if (!audio.paused && !document.hidden)
      spinFrame = requestAnimationFrame(tick);
  }
  tick();
}
audio.addEventListener("loadstart", () => {
  peak = 0.015;
  envelope = 0;
});
for (const event of ["playing", "pause", "seeked", "loadedmetadata", "ended"])
  audio.addEventListener(event, syncRecord);
document.addEventListener("visibilitychange", syncRecord);
reducedMotion.addEventListener("change", syncRecord);
