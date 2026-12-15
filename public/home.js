// Homepage controls. Existing SeuBeat identity, C++ vinyl and audio-driven WebGL.
const glyph = (n) =>
  `<svg class="solar" aria-hidden="true" viewBox="0 0 24 24" fill="none">${solarIcons[n]}</svg>`;
const paths = [
  ["studio", "Publicar um beat", "SeuBeat Studio"],
  ["opportunities", "Encontrar projetos", "Oportunidades"],
  ["match", "Buscar pelo som", "SeuBeat Match"],
  ["academy", "Aprender produção", "SeuBeat Academy"],
];
let deckIndex = 0,
  deckList = [],
  homeFilter = "",
  lastPlaying = null,
  cleanupHome;
function deckTrack() {
  return deckList[deckIndex];
}
function deckContent() {
  const b = deckTrack(),
    playing = b && current === b.id && !audio.paused;
  const [dest, label, sub] = paths[deckIndex % paths.length];
  return `<button class="cue" aria-label="${b ? (playing ? "Pausar" : "Ouvir prévia") : label}" onclick="${b ? "playTrack(" + b.id + ")" : "go('" + dest + "')"}">${glyph(b ? (playing ? "pause-bold" : "play-bold") : "arrow-right-up-linear")}</button>
 <button class="cueInfo" onclick="${b ? "detail(" + b.id + ")" : "go('" + dest + "')"}"><b>${b ? e(b.name) : label}</b><small>${b ? e(b.producer) + " · " + b.bpm + " BPM · " + e(b.key) : sub}</small></button>`;
}
function syncDeck() {
  if (!$("cueBody")) return;
  const i = deckList.findIndex((b) => b.id === current);
  if (current !== lastPlaying && i >= 0) deckIndex = i;
  lastPlaying = current;
  const focus = document.activeElement;
  const slot = focus.closest("#cueBody") ? focus.className : null;
  $("cueBody").innerHTML = deckContent();
  if (slot)
    $("cueBody")
      .querySelector("." + slot)
      ?.focus({ preventScroll: true });
  const n = deckList.length || paths.length;
  $("dial").style.setProperty("--turn", (deckIndex * 360) / n + "deg");
  $("edition").textContent = [deckIndex + 1, n]
    .map((v) => String(v).padStart(2, "0"))
    .join(" / ");
}
function tune(dir) {
  const n = deckList.length || paths.length;
  deckIndex = (deckIndex + dir + n) % n;
  if (!audio.paused && deckTrack() && deckTrack().id !== current)
    playTrack(deckTrack().id);
  syncDeck();
  if (!reducedMotion.matches)
    gsap.fromTo(
      "#cueBody",
      { x: dir * 10, opacity: 0.5 },
      { x: 0, opacity: 1, duration: 0.28, overwrite: true },
    );
}
function setStation(i) {
  homeFilter = i < 0 ? "" : genres[i][0];
  document
    .querySelectorAll(".stations button")
    .forEach((el) =>
      el.setAttribute("aria-pressed", Number(el.dataset.station) === i),
    );
  const filtered = recommend("").filter(
    (b) => !homeFilter || b.genre === homeFilter,
  );
  deckList = filtered.length ? filtered : recommend("");
  deckIndex = 0;
  $("picks").innerHTML = cards(filtered.slice(0, 5));
  $("picksTitle").textContent =
    homeFilter || (favorites.size ? "Para você" : "Beats em destaque");
  syncPlayback();
  if (!filtered.length) toast("Ainda não há faixas deste gênero.");
  if (!audio.paused && filtered[0] && filtered[0].id !== current)
    playTrack(filtered[0].id);
  if (filtered.length && !reducedMotion.matches)
    gsap.from("#picks .beat", {
      opacity: 0.25,
      y: 8,
      duration: 0.3,
      stagger: 0.045,
    });
}
function browseStation() {
  genre = homeFilter || "Todos";
  query = "";
  bpm = "Todos";
  go("market", { keep: true });
}
function home() {
  const rec = recommend("");
  if (!rec.some((b) => b.genre === homeFilter)) homeFilter = "";
  deckList = rec.filter((b) => !homeFilter || b.genre === homeFilter);
  deckIndex = Math.max(
    0,
    deckList.findIndex((b) => b.id === current),
  );
  const has = !!rec.length;
  const arrows = `<button aria-label="Anterior no vinil" onclick="tune(-1)">${glyph("alt-arrow-left-linear")}</button><button aria-label="Próximo no vinil" onclick="tune(1)">${glyph("alt-arrow-right-linear")}</button>`;
  return (
    `<section class="hero stage">
 <div class="sound" aria-hidden="true"></div>
 <div class="heroContent">
 <div class="eyebrow">${glyph("soundwave-linear")} Marketplace musical</div>
 <h1 aria-label="Seu som começa aqui."><span aria-hidden="true">Seu som</span><br><span aria-hidden="true">começa <em>aqui.</em></span></h1>
 <p>Encontre beats, samples e kits de produtores independentes.</p>
 <form class="finder" role="search" onsubmit="event.preventDefault();query=$('homeSearch').value.trim();genre='Todos';bpm='Todos';go('market',{keep:true})">
 ${glyph("magnifier-linear")}<input id="homeSearch" aria-label="Pesquisar beats" placeholder="Beat, produtor, gênero ou clima…" autocomplete="off"><button aria-label="Buscar">${glyph("arrow-right-linear")}</button></form>
 <div class="shortcuts"><button class="outline" onclick="go('match')">${glyph("stars-linear")} SeuBeat Match</button><button onclick="go('${has ? "market" : "studio"}')">${has ? "Explorar catálogo" : "Publicar meu beat"} ${glyph("arrow-right-up-linear")}</button></div>
 </div>
 <div class="deck" role="group" aria-label="${has ? "Prévia de faixas" : "Atalhos da plataforma"}">
 <div id="dial" tabindex="0" role="group" aria-label="Use as setas para trocar ou Enter para selecionar">
 <div class="vinyl" aria-hidden="true"><div class="platter"><div class="press"><b>SeuBeat</b><small>ORIGINAL SERIES</small></div></div></div>
 <div class="ticks"></div><div class="needle"></div></div>
 <div class="selector"><div id="cueBody" aria-live="polite">${deckContent()}</div><div class="advance">${arrows}</div></div>
 <small id="edition"></small>
 </div></section>` +
    posts("Anúncio", true) +
    (has
      ? `<section class="chapter"><div class="chapterHead"><h2 id="picksTitle">${homeFilter || (favorites.size ? "Para você" : "Beats em destaque")}</h2><button onclick="browseStation()">Ver todos ${glyph("arrow-right-linear")}</button></div>
 <div class="stations" role="group" aria-label="Filtrar por estilo">${["Todos", ...genres.map((g) => g[0])].map((g, i) => `<button class="genre" data-station="${i - 1}" onclick="setStation(${i - 1})" aria-pressed="${i === 0 ? !homeFilter : homeFilter === g}">${e(g)}</button>`).join("")}</div>
 <div id="picks">${cards(deckList.slice(0, 5))}</div></section>`
      : "") +
    `<section class="chapter routes"><h2>Explore a SeuBeat</h2><div>${paths.map(([dest, label, sub], i) => `<button onclick="go('${dest}')"><small>0${i + 1} / ${sub}</small><b>${label} ${glyph("arrow-right-up-linear")}</b></button>`).join("")}</div></section>` +
    (has
      ? `<section class="chapter">${head("Últimos lançamentos", "", link("market", "Ver catálogo"))}${tracklist(
          beats
            .slice()
            .sort((a, b) => b.id - a.id)
            .slice(0, 6),
        )}</section>`
      : "") +
    (packs.length
      ? `<section class="chapter">${head("Samples, loops & kits", "", link("samples", "Ver todos"))}${cards(packs.slice(0, 5))}</section>`
      : "") +
    `<section class="chapter invite"><div><div class="eyebrow">SeuBeat Studio</div><h2>Coloque seu som no mundo.</h2></div>${btn("Abrir meu Studio " + glyph("arrow-right-up-linear"), "go('studio')", "primary")}</section>`
  );
}
function setupHome(hero) {
  cleanupHome?.();
  document.body.classList.toggle("landing", !!hero);
  if (!hero) return;
  const dial = $("dial");
  let start;
  dial.onpointerdown = (ev) => {
    start = ev.clientX;
    dial.setPointerCapture(ev.pointerId);
  };
  dial.onpointerup = (ev) => {
    if (start == null) return;
    const distance = ev.clientX - start;
    start = null;
    if (Math.abs(distance) > 22) tune(distance > 0 ? -1 : 1);
    else $("cueBody").firstElementChild.click();
  };
  dial.onpointercancel = () => (start = null);
  dial.onkeydown = (ev) => {
    if (["ArrowLeft", "ArrowRight", "Enter", " "].includes(ev.key)) {
      ev.preventDefault();
      if (ev.key.startsWith("Arrow")) tune(ev.key === "ArrowRight" ? 1 : -1);
      else $("cueBody").firstElementChild.click();
    }
  };
  const watch = new IntersectionObserver(([entry]) => {
    hero.classList.toggle("offstage", !entry.isIntersecting);
    if (entry.isIntersecting) syncRecord();
    else cancelAnimationFrame(spinFrame);
  });
  watch.observe(hero);
  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const scroll = new Lenis({
      lerp: 0.16,
      prevent: (el) => el.closest?.("#sidebar,.modal,.stations,.grid"),
    });
    const frame = (t) => scroll.raf(t * 1000);
    scroll.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(frame);
    gsap.from(".stage .eyebrow,.stage h1 span,.stage p,.finder,.shortcuts", {
      y: 16,
      opacity: 0.42,
      stagger: 0.055,
      duration: 0.65,
      ease: "power3.out",
    });
    gsap.from(".selector", {
      y: 16,
      opacity: 0.4,
      duration: 0.7,
      ease: "power3.out",
    });
    document
      .querySelectorAll(".chapter")
      .forEach((el) =>
        gsap.from(el, {
          scrollTrigger: { trigger: el, start: "top 96%", once: true },
          y: 18,
          opacity: 0.45,
          duration: 0.5,
        }),
      );
    ScrollTrigger.refresh();
    return () => {
      gsap.ticker.remove(frame);
      scroll.destroy();
    };
  });
  cleanupHome = () => {
    watch.disconnect();
    mm.revert();
    cleanupHome = null;
  };
}
gsap.registerPlugin(ScrollTrigger);

document.addEventListener("keydown", (ev) => {
  if (
    ev.key === "/" &&
    $("homeSearch") &&
    !ev.ctrlKey &&
    !ev.altKey &&
    !ev.metaKey &&
    !ev.target.closest("input,textarea,select,[contenteditable]") &&
    !$("modal").classList.contains("open")
  ) {
    ev.preventDefault();
    setMenu(false);
    $("homeSearch").focus();
  }
});
