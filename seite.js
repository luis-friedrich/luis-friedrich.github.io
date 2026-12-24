const $ = (s) => document.getElementById(s);
const bewegt = document.documentElement.classList.contains("bewegt");
const klemme = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* Schleifen nur abspielen, solange sie zu sehen sind */
let steht = false;
const zuSehen = new Set();
const sicht = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting: da }) => {
  if (da) zuSehen.add(v); else zuSehen.delete(v);
  if (da && bewegt && !steht) v.play().catch(() => {}); else v.pause();
}), { rootMargin: "0px 25% 0px 25%" });
document.querySelectorAll("video[loop]:not(#start)").forEach((v) => sicht.observe(v));

/* 1 Start: echtes Video, Untertitel folgen der Filmzeit */
const start = $("start"), buehne = document.querySelector(".buehne"), untertitel = $("untertitel"), halt = $("halt");
const vor = $("vor"), nach = $("nach"), menue = document.querySelector("nav"), ich = document.querySelector(".ich");
const zeilen = [[0, "Hallo, ich bin Luis aus Hamburg."], [2.1, "Am Set packe ich überall mit an."], [4.3, "Ich schneide Videos und drehe eigene Filme."], [6.8, "Das hier ist einer davon."]];
let angehalten = false;
function startVideo() {
  start.src = matchMedia("(max-aspect-ratio: 17/20)").matches ? "medien/start-mobil.mp4" : "medien/start.mp4";
  halt.hidden = false;
  start.play().catch((e) => { if (e.name === "NotAllowedError") { buehne.classList.add("ersatz"); halt.hidden = true; } });
  halt.addEventListener("click", () => {
    angehalten = !angehalten;
    halt.textContent = angehalten ? "Weiter" : "Anhalten";
    if (angehalten) start.pause(); else start.play();
  });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !angehalten) start.play().catch(() => {}); else start.pause();
  }).observe(buehne);
}

/* 2 Set: Licht folgt der Maus, die Klappe schlägt einmal zu */
const set = document.querySelector(".set"), lampen = [...document.querySelectorAll(".lampe")];
let maus = null;
set.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") maus = [e.clientX, e.clientY]; });
set.addEventListener("pointerleave", () => { maus = null; });
const licht = [innerWidth * 0.6, innerHeight * 0.4];
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !set.classList.contains("zu")) {
    setTimeout(() => { set.classList.add("zu"); setTimeout(() => set.classList.add("klack"), 190); }, 450);
  }
}, { threshold: 0.45 }).observe(set);

/* 3 Filmstreifen: endlos, zieht von selbst, lässt sich greifen */
const film = document.querySelector(".film"), fenster = $("fenster"), spur = $("spur"), schein = $("schein").getContext("2d");
const bildchen = [...document.querySelectorAll(".film figure")];
let masse = [], laenge = 1, ort = 0, schwung = 0, zieht = false, ruht = false;
function messen() {
  bildchen.forEach((f) => { f.style.transform = ""; });
  masse = bildchen.map((f) => [f.offsetLeft, f.offsetWidth]);
  laenge = spur.scrollWidth;
}
function streifen(dt) {
  if (!zieht) {
    const ziel = ruht || steht ? 0 : innerWidth * 0.035;
    schwung += (ziel - schwung) * (1 - Math.exp(-dt * 2.6));
    if (!ziel && Math.abs(schwung) < 1) schwung = 0;
    ort += schwung * dt;
  }
  /* Das Licht der sichtbaren Szenen strahlt in den Raum */
  schein.globalAlpha = 0.05;
  schein.fillStyle = "#0a0c0c";
  schein.fillRect(0, 0, 32, 18);
  bildchen.forEach((f, i) => {
    const [links, breite] = masse[i], rand = breite + 80;
    const x = ((((links - ort + rand) % laenge) + laenge) % laenge) - rand;
    f.style.transform = `translate3d(${x - links}px,0,0)`;
    const mitte = (x + breite / 2) / innerWidth, v = f.firstElementChild;
    if (mitte < -0.5 || mitte > 1.5) return;
    v.style.setProperty("--p", `${klemme(-5 + (mitte - 0.5) * 7, -10.5, 0)}%`);
    if (mitte > 0.05 && mitte < 0.95 && v.readyState > 1) { schein.globalAlpha = 0.1; schein.drawImage(v, 0, 0, 32, 18); }
  });
}
function greifen() {
  let x0 = 0, t0 = 0;
  fenster.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    zieht = true; schwung = 0; x0 = e.clientX; t0 = e.timeStamp;
    fenster.setPointerCapture(e.pointerId); fenster.classList.add("zieht");
  });
  fenster.addEventListener("pointermove", (e) => {
    if (!zieht) return;
    const d = x0 - e.clientX, dt = Math.max(1, e.timeStamp - t0) / 1000;
    ort += d; schwung = schwung * 0.6 + klemme(d / dt, -4000, 4000) * 0.4;
    x0 = e.clientX; t0 = e.timeStamp;
  });
  const los = (e) => {
    if (!zieht) return;
    zieht = false; fenster.classList.remove("zieht");
    if (e.timeStamp - t0 > 90) schwung = 0;
  };
  fenster.addEventListener("pointerup", los);
  fenster.addEventListener("pointercancel", los);
  fenster.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); ort += e.deltaX; schwung = 0;
  }, { passive: false });
  fenster.addEventListener("keydown", (e) => {
    const r = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (r) { e.preventDefault(); schwung = r * innerWidth * 1.1; }
  });
  fenster.addEventListener("focus", () => { ruht = fenster.matches(":focus-visible"); });
  fenster.addEventListener("blur", () => { ruht = false; });
}

/* Knopf am Filmstreifen: hält Streifen, alle Schleifen und den Big Daddy an */
const ruhe = $("ruhe");
ruhe.addEventListener("click", () => {
  steht = !steht;
  ruhe.textContent = steht ? "Weiter" : "Anhalten";
  document.documentElement.classList.toggle("steht", steht);
  zuSehen.forEach((v) => { if (steht) v.pause(); else v.play().catch(() => {}); });
});

/* Big Daddy erst laden, wenn das Seitenende näher kommt */
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { $("daddy").classList.add("da"); o.disconnect(); } }, { rootMargin: "1200px 0px" }).observe($("daddy"));

let vorher = performance.now(), letzte = scrollY;
function takt(jetzt) {
  requestAnimationFrame(takt);
  const dt = Math.min(0.05, Math.max(0, jetzt - vorher) / 1000), hoch = innerHeight;
  vorher = jetzt;

  const oben = klemme(scrollY / hoch);
  if (oben < 1) {
    const text = zeilen.filter(([a]) => start.currentTime >= a).pop()[1];
    if (untertitel.textContent !== text) untertitel.textContent = text;
    vor.style.transform = `translateX(${-oben * 45}vw)`;
    nach.style.transform = `translateX(${oben * 45}vw)`;
  }
  menue.classList.toggle("oben", oben < 0.5);
  /* Menü: beim Runterscrollen weg, beim Hochscrollen wieder da */
  if (scrollY < hoch * 0.4) menue.classList.remove("weg");
  else if (Math.abs(scrollY - letzte) > 4) menue.classList.toggle("weg", scrollY > letzte);
  if (Math.abs(scrollY - letzte) > 4) letzte = scrollY;
  const ir = ich.getBoundingClientRect();
  menue.classList.toggle("hell", !ich.classList.contains("dunkel") && ir.top < 30 && ir.bottom > 30);

  const r = set.getBoundingClientRect();
  if (r.bottom > 0 && r.top < hoch) {
    const ziel = maus || [innerWidth * (0.5 + 0.36 * Math.sin(jetzt / 1900)), r.top + r.height * (0.42 + 0.12 * Math.cos(jetzt / 2700))];
    const zug = 1 - Math.exp(-dt * 6);
    licht[0] += (ziel[0] - licht[0]) * zug; licht[1] += (ziel[1] - licht[1]) * zug;
    set.style.setProperty("--mx", `${licht[0] - r.left}px`); set.style.setProperty("--my", `${licht[1] - r.top}px`);
    for (const l of lampen) {
      const q = l.getBoundingClientRect();
      l.style.setProperty("--lx", `${licht[0] - q.left}px`); l.style.setProperty("--ly", `${licht[1] - q.top}px`);
    }
  }
  const fr = film.getBoundingClientRect();
  if (fr.bottom > 0 && fr.top < hoch) streifen(dt);
}

if (bewegt) {
  startVideo(); greifen(); messen(); ruhe.hidden = false;
  new ResizeObserver(messen).observe(spur);
  requestAnimationFrame(takt);
  /* 5 Licht an */
  ich.classList.add("dunkel");
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { ich.classList.remove("dunkel"); o.disconnect(); } }, { rootMargin: "0px 0px -45% 0px" }).observe(ich);
}

/* 4 Timeline */
const reel = $("reel"), knopf = $("abspielen"), zeit = $("timeline"), kopf = $("kopf"), stelle = $("stelle"), clips = $("clips"), ton = $("ton");
const { schnitte, ton: pegel } = REEL, DAUER = schnitte.at(-1);
reel.controls = false; knopf.hidden = false; zeit.hidden = false;
const felder = schnitte.slice(0, -1).map(() => clips.appendChild(document.createElement("i")));
function timelineBauen() {
  const breite = clips.clientWidth, h = clips.clientHeight;
  felder.forEach((f, i) => {
    const w = (schnitte[i + 1] - schnitte[i]) / DAUER * breite - 2, m = Math.max(h / 192, w / 108);
    f.style.width = `${w}px`;
    f.style.backgroundSize = `${felder.length * 108 * m}px ${192 * m}px`;
    f.style.backgroundPosition = `${-i * 108 * m - (108 * m - w) / 2}px ${-(192 * m - h) * 0.3}px`;
  });
  const f = Math.min(devicePixelRatio || 1, 2);
  ton.width = ton.clientWidth * f; ton.height = ton.clientHeight * f;
  stand();
}
function stand() {
  const t = reel.currentTime, p = klemme(t / DAUER);
  kopf.style.transform = `translateX(${p * (zeit.clientWidth - 2)}px)`;
  felder.forEach((f, i) => f.classList.toggle("an", t >= schnitte[i] && t < schnitte[i + 1]));
  const c = ton.getContext("2d"), b = ton.width / pegel.length;
  c.clearRect(0, 0, ton.width, ton.height);
  pegel.forEach((v, i) => {
    c.fillStyle = i / pegel.length <= p ? "#ffd84a" : "#5d6a66";
    const h = Math.max(2, v * ton.height);
    c.fillRect(i * b, (ton.height - h) / 2, Math.max(1, b * 0.6), h);
  });
  if (document.activeElement !== stelle || !reel.paused) stelle.value = t;
}
const lauf = () => { stand(); if (!reel.paused) requestAnimationFrame(lauf); };
/* Das Showreel lädt erst, wenn jemand es benutzt */
const holen = () => { if (reel.preload === "none") { reel.preload = "auto"; if (!reel.readyState) reel.load(); } };
stelle.addEventListener("input", () => { holen(); reel.pause(); reel.currentTime = +stelle.value; });
reel.addEventListener("seeked", stand);
reel.addEventListener("play", () => { knopf.textContent = "Anhalten"; knopf.classList.add("laeuft"); lauf(); });
reel.addEventListener("pause", () => { knopf.textContent = "Abspielen"; knopf.classList.remove("laeuft"); });
knopf.addEventListener("click", () => (reel.paused ? reel.play() : reel.pause()));
new ResizeObserver(timelineBauen).observe(zeit);
