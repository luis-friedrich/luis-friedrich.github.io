const $ = (s) => document.getElementById(s);
const bewegt = document.documentElement.classList.contains("bewegt");
const klemme = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* Schleifen nur abspielen, solange sie zu sehen sind */
let steht = false, kino = false;
const zuSehen = new Set();
const sicht = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting: da }) => {
  if (da) zuSehen.add(v); else zuSehen.delete(v);
  if (da && bewegt && !steht && !kino) v.play().catch(() => {}); else v.pause();
}), { rootMargin: "0px 25% 0px 25%" });
document.querySelectorAll(".film figure video").forEach((v) => sicht.observe(v));

/* Doppelbild: links der Film, rechts dieselbe Sekunde ohne KI, Luis freigestellt. Beide liegen in einem Video
   (Computer übereinander, Handy nebeneinander), ein Canvas zeichnet sie links und rechts der Linie.
   data-halb und data-frei: Stelle der Linie im Bild (Computer, Handy) für "halb und halb" und "Luis ganz zu sehen" */
/* Feines Filmkorn, damit der weiche Verlauf hinter Luis keine Stufen zeigt */
const korn = document.createElement("canvas");
korn.width = korn.height = 192;
{
  const k = korn.getContext("2d"), d = k.createImageData(192, 192);
  for (let i = 0; i < d.data.length; i += 4) { d.data.fill(Math.random() < 0.5 ? 0 : 255, i, i + 3); d.data[i + 3] = Math.random() * 11; }
  k.putImageData(d, 0, 0);
}
function doppelbild(kasten, plan) {
  const mobil = matchMedia("(max-aspect-ratio: 17/20)").matches || (kasten.id === "anrufbild" && innerWidth <= 800);
  const name = `medien/${kasten.dataset.video}${mobil ? "-mobil" : ""}`, welche = (d) => +d.split(",")[mobil ? 1 : 0];
  const halb = welche(kasten.dataset.halb), frei = welche(kasten.dataset.frei);
  const bild = document.createElement("canvas"), film = document.createElement("video"), linie = document.createElement("div");
  bild.setAttribute("aria-hidden", "true");
  film.muted = film.loop = film.playsInline = true; film.preload = "none"; film.setAttribute("aria-hidden", "true"); film.tabIndex = -1;
  linie.className = "linie";
  linie.innerHTML = '<input type="range" min="0" max="100" step="1" aria-label="Linie zwischen KI-Film und Aufnahme ohne KI verschieben"><i aria-hidden="true"></i><b aria-hidden="true">Zieh mich</b>';
  kasten.append(film, bild, linie);
  const regler = linie.firstChild, pinsel = bild.getContext("2d", { alpha: false });
  let quelle = null, sicht = null, ort = 1.05, ziel = null, selbst = false, letztesBild = -1, letzterOrt = -1, breite = 0, hoch = 0;
  const groesse = () => (quelle instanceof HTMLVideoElement ? [quelle.videoWidth, quelle.videoHeight] : [quelle.naturalWidth, quelle.naturalHeight]);
  function ausschnitt() {
    if (!quelle || !breite) return;
    const [w, h] = groesse(), qb = mobil ? w / 2 : w, qh = mobil ? h : h / 2, m = Math.max(breite / qb, hoch / qh);
    sicht = { qb, qh, b: breite / m, h: hoch / m, x: (qb - breite / m) / 2, y: (qh - hoch / m) * 0.2 };
  }
  const aufBild = (p) => (p > 1 ? 1.05 : p < 0 ? -0.02 : sicht ? (p * sicht.qb - sicht.x) / sicht.b : p);
  function zeichnen() {
    if (!sicht) return;
    const { qb, qh, b, h, x, y } = sicht, s = klemme(ort);
    if (s > 0) pinsel.drawImage(quelle, x, y, b * s, h, 0, 0, bild.width * s, bild.height);
    if (s < 1) pinsel.drawImage(quelle, x + b * s + (mobil ? qb : 0), y + (mobil ? 0 : qh), b * (1 - s), h, bild.width * s, 0, bild.width * (1 - s), bild.height);
    const kx = Math.random() * 192 | 0, ky = Math.random() * 192 | 0;
    pinsel.fillStyle = pinsel.createPattern(korn, "repeat");
    pinsel.translate(-kx, -ky); pinsel.fillRect(kx, ky, bild.width, bild.height); pinsel.translate(kx, ky);
  }
  function masse() {
    breite = kasten.clientWidth; hoch = kasten.clientHeight;
    const f = Math.min(devicePixelRatio || 1, 1.5);
    bild.width = Math.round(breite * f); bild.height = Math.round(hoch * f);
    ausschnitt(); letztesBild = -1;
  }
  new ResizeObserver(masse).observe(kasten);
  const nimm = (q) => { quelle = q; ausschnitt(); letztesBild = -1; kasten.classList.add("da"); };
  film.addEventListener("loadeddata", () => nimm(film));
  const griff = (p) => { selbst = true; ziel = null; ort = klemme(p, 0.02, 0.98); kasten.classList.add("benutzt"); };
  regler.addEventListener("input", () => griff(regler.value / 100));

  /* Ziehen: mit der Maus überall im Bild, mit dem Finger waagerecht, senkrecht scrollt weiter */
  const flaeche = kasten.closest(".buehne") || kasten;
  let start = null;
  flaeche.addEventListener("pointerdown", (e) => {
    if (e.button || e.target.closest("a,button")) return;
    start = [e.clientX, ort]; flaeche.setPointerCapture(e.pointerId);
    if (e.pointerType === "mouse") { e.preventDefault(); selbst = true; ziel = (e.clientX - kasten.getBoundingClientRect().left) / breite; kasten.classList.add("benutzt"); }
  });
  flaeche.addEventListener("pointermove", (e) => {
    if (!start) return;
    if (e.pointerType === "mouse") { ziel = (e.clientX - kasten.getBoundingClientRect().left) / breite; return; }
    const d = e.clientX - start[0];
    if (Math.abs(d) > 6) griff(start[1] + d / breite);
  });
  const los = () => { start = null; };
  flaeche.addEventListener("pointerup", los); flaeche.addEventListener("pointercancel", los);

  return {
    film, kasten,
    laden() { if (!film.src) { film.preload = "auto"; film.src = `${name}-doppelt.mp4`; } },
    /* Ohne Bewegung oder wenn das Handy das Video nicht starten lässt: Standbild, die Linie geht trotzdem */
    halt() { this.fest = true; plan = null; const b = new Image(); b.onload = () => { nimm(b); if (!selbst) ziel = ort = aufBild(halb); }; b.src = `${name}-halt.webp`; },
    takt(dt) {
      if (!sicht) return;
      if (!selbst && plan) {
        const p = plan(film.currentTime, { halb, frei });
        ziel = aufBild(p.wo); if (p.sofort) { ort = ziel; }
      }
      if (ziel !== null) { ort += (ziel - ort) * (1 - Math.exp(-dt * (selbst ? 22 : 5.2))); if (Math.abs(ziel - ort) < 0.0004) ort = ziel; }
      const jetzt = film.currentTime;
      if (jetzt === letztesBild && ort === letzterOrt) return;
      letztesBild = jetzt; letzterOrt = ort;
      zeichnen();
      linie.style.transform = `translate3d(${ort * breite}px,0,0)`;
      kasten.classList.toggle("mitte", ort > 0.4 && ort < 0.9);
      if (document.activeElement !== regler) regler.value = Math.round(klemme(ort) * 100);
      kasten.dispatchEvent(new CustomEvent("linie", { detail: ort }));
    },
  };
}

/* 1 Start: Untertitel und Linie folgen der Filmzeit */
const buehne = $("buehne"), untertitel = $("untertitel"), halt = $("halt");
const vor = $("vor"), nach = $("nach"), menue = document.querySelector("nav"), ich = document.querySelector(".ich");
const zeilen = [[0, "Hallo, ich bin Luis aus Hamburg."], [2.4, "Moment. Der hier."], [4.8, "Den Mafioso spiele ich selbst."], [7, "Echt bin nur ich."], [9, "Seoul kam erst danach."]];
const startbild = doppelbild($("startbild"), (t, { halb, frei }) => (t < 2.3 || t > 10.2 ? { wo: 1.05, sofort: t < 0.3 } : { wo: t < 4.8 ? frei : halb }));
const start = startbild.film, schilder = document.querySelectorAll(".kennung");
$("startbild").addEventListener("linie", ({ detail: p }) => { schilder[0].classList.toggle("aus", p < 0.12); schilder[1].classList.toggle("aus", p > 0.88); });
let angehalten = false;
function startVideo() {
  startbild.laden();
  halt.hidden = false;
  start.play().catch((e) => { if (e.name === "NotAllowedError") { startbild.halt(); halt.hidden = true; } });
  halt.addEventListener("click", () => {
    angehalten = !angehalten;
    halt.textContent = angehalten ? "Weiter" : "Anhalten";
    if (angehalten) start.pause(); else start.play();
  });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !angehalten) start.play().catch(() => {}); else start.pause();
  }).observe(buehne);
}

/* 6 Kontakt: der Mafioso telefoniert, dann geht Luis selbst ran */
let abgehoben = Infinity;
const anrufbild = doppelbild($("anrufbild"), (t, { frei }) => ({ wo: performance.now() > abgehoben ? frei : 1.05, sofort: abgehoben === Infinity }));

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
let beimDreh = false, gleiten = 0, masse = [], laenge = 1, ort = 0, schwung = 0, zieht = false, ruht = false;
function messen() {
  bildchen.forEach((f) => { f.style.transform = ""; });
  masse = bildchen.map((f) => [f.offsetLeft, f.offsetWidth]);
  laenge = spur.scrollWidth;
}
function streifen(dt) {
  if (gleiten && !zieht) {
    const s = gleiten * (1 - Math.exp(-dt * 5));
    ort += s; gleiten -= s; schwung = 0;
    if (Math.abs(gleiten) < 0.5) gleiten = 0;
  } else if (!zieht) {
    const ziel = ruht || steht || kino || beimDreh ? 0 : innerWidth * 0.035;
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
    f.style.setProperty("--p", `${klemme(-5 + (mitte - 0.5) * 7, -10.5, 0)}%`);
    if (mitte > 0.05 && mitte < 0.95 && v.readyState > 1) { schein.globalAlpha = 0.1; schein.drawImage(v, 0, 0, 32, 18); }
  });
}
function greifen() {
  let x0 = 0, t0 = 0;
  fenster.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    zieht = true; schwung = 0; gleiten = 0; x0 = e.clientX; t0 = e.timeStamp;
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

/* "Ohne KI ansehen": wischt über die Szenen, in denen nur Luis zu sehen ist, die Aufnahme ohne KI */
const drehknopf = $("drehzeigen"), mitDreh = bildchen.filter((f) => f.querySelector("[data-dreh]"));
drehknopf.hidden = false;
drehknopf.addEventListener("click", () => {
  beimDreh = !beimDreh;
  drehknopf.textContent = beimDreh ? "Zurück zum Film" : "Ohne KI ansehen";
  drehknopf.setAttribute("aria-pressed", beimDreh);
  mitDreh.forEach((f) => {
    const v = f.querySelector("video");
    let d = f.querySelector(".echtbild");
    if (!d) {
      d = Object.assign(document.createElement("video"), { className: "echtbild", muted: true, loop: true, playsInline: true, preload: "auto", src: v.dataset.dreh });
      d.setAttribute("aria-hidden", "true"); d.tabIndex = -1;
      v.after(d); d.offsetWidth;
    }
    try { d.currentTime = v.currentTime; } catch {}
    if (bewegt && !steht) { if (beimDreh) { d.play().catch(() => {}); sicht.observe(d); } else { sicht.unobserve(d); zuSehen.delete(d); d.pause(); } }
  });
  fenster.classList.toggle("dreh", beimDreh);
  if (!beimDreh) return;
  /* Zur nächsten Szene mit Drehaufnahme gleiten, falls gerade keine im Bild steht */
  const mitten = mitDreh.map((f) => { const q = f.getBoundingClientRect(); return q.left + q.width / 2 - innerWidth / 2; });
  const weg = mitten.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
  if (bewegt) gleiten = weg; else fenster.scrollBy({ left: weg });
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
    startbild.takt(dt);
    const text = startbild.fest ? zeilen[2][1] : zeilen.filter(([a]) => start.currentTime >= a).pop()[1];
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
  const kr = anrufbild.kasten.getBoundingClientRect();
  if (kr.bottom > 0 && kr.top < hoch) anrufbild.takt(dt);
  const fr = film.getBoundingClientRect();
  if (fr.bottom > 0 && fr.top < hoch) streifen(dt);
}

if (bewegt) {
  startVideo(); greifen(); messen(); ruhe.hidden = false;
  new ResizeObserver(messen).observe(spur);
  requestAnimationFrame(takt);
  /* Das Telefonat lädt erst, wenn das Seitenende näher kommt, und beginnt, wenn es zu sehen ist */
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { anrufbild.laden(); o.disconnect(); } }, { rootMargin: "900px 0px" }).observe(anrufbild.kasten);
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { anrufbild.film.pause(); return; }
    anrufbild.laden();
    if (!steht) anrufbild.film.play().catch((f) => { if (f.name === "NotAllowedError") anrufbild.halt(); });
    if (abgehoben === Infinity) abgehoben = performance.now() + 2200;
  }, { threshold: 0.45 }).observe(anrufbild.kasten);
  /* 5 Licht an */
  ich.classList.add("dunkel");
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { ich.classList.remove("dunkel"); o.disconnect(); } }, { rootMargin: "0px 0px -45% 0px" }).observe(ich);
} else {
  /* Wer weniger Bewegung eingestellt hat, bekommt Standbilder mit ziehbarer Linie */
  untertitel.textContent = zeilen[2][1];
  startbild.halt(); anrufbild.halt();
  let v = performance.now();
  const ruhig = (n) => { requestAnimationFrame(ruhig); const dt = Math.min(0.05, (n - v) / 1000); v = n; startbild.takt(dt); anrufbild.takt(dt); };
  requestAnimationFrame(ruhig);
}

/* Kurzfilm und Werbespot: eigener Startknopf, danach die normale Steuerung */
const kurzfilm = $("kurzfilm"), pasta = $("pasta");
[[kurzfilm, $("filmstart")], [pasta, $("pastastart")]].forEach(([v, k]) => {
  v.controls = false; k.hidden = false;
  k.addEventListener("click", () => { k.hidden = true; v.controls = true; v.focus({ preventScroll: true }); v.play(); });
});
/* Es läuft immer nur ein Film mit Ton */
const mitTon = [kurzfilm, pasta, $("reel")];
mitTon.forEach((v) => v.addEventListener("play", () => mitTon.forEach((a) => { if (a !== v) a.pause(); })));
/* Solange der Kurzfilm läuft, steht der Filmstreifen darunter still */
["play", "pause"].forEach((was) => kurzfilm.addEventListener(was, () => {
  kino = was === "play";
  if (bewegt) zuSehen.forEach((v) => { if (kino || steht) v.pause(); else v.play().catch(() => {}); });
}));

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
