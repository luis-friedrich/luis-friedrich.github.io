// Hält die App offline bereit: sofort aus dem Speicher, im Hintergrund wird die neue Fassung geholt.
const LAGER = "tagesdispo-6";
const DATEIEN = [
  "./", "app.css", "lebensmittel.js", "rechner.js", "melder.js", "klang.js", "app.js", "scanner.js", "automat.js", "koerper.js", "ruhe.js", "schlaf.js", "hoeren.js",
  "abgleich.js", "bruecke.js", "hoer-arbeiter.js", "jost.woff2", "limelight.woff2", "schreibmaschine.woff2", "manifest.webmanifest", "icon-180.png",
  "icon-512.png", "zxing.js", "zxing_reader.wasm",
  "bild/bullauge.webp", "bild/gang-gelb.webp", "bild/gang-gruen.webp", "bild/faecher.webp", "bild/fenster.webp", "bild/geraet.webp",
  "bild/klammer.webp", "bild/knopf.webp", "bild/knopf2.webp", "bild/knopf3.webp", "bild/lampe-0.webp", "bild/lampe-1.webp", "bild/leiste.webp",
  "bild/m-buch-0.webp", "bild/m-buch-1.webp", "bild/m-essen-0.webp", "bild/m-essen-1.webp", "bild/m-heute-0.webp", "bild/m-heute-1.webp",
  "bild/m-koerper-0.webp", "bild/m-koerper-1.webp", "bild/m-ruhe-0.webp", "bild/m-ruhe-1.webp", "bild/muenze.webp", "bild/papier.webp",
  "bild/rad.webp", "bild/roehre.webp", "bild/s-ablauf.webp", "bild/s-archiv.webp", "bild/s-automat.webp", "bild/s-essen.webp", "bild/s-gewicht.webp",
  "bild/s-kino.webp", "bild/s-nachschub.webp", "bild/s-schlaf.webp", "bild/s-tagebuch.webp", "bild/s-training.webp", "bild/s-woche.webp", "bild/schacht.webp",
  "bild/spule.webp", "bild/stadt.webp", "bild/tafel.webp", "bild/tuer.webp", "bild/uhr.webp", "bild/wand.webp", "bild/zeiger.webp",
  "ton/ansager-arm.mp3", "ton/ansager-auf.mp3", "ton/ansager-kauf.mp3", "ton/automat.mp3", "ton/band.mp3", "ton/bandito-auf.mp3",
  "ton/bandito-dazu.mp3", "ton/bandito-ziel.mp3", "ton/gitarre.mp3", "ton/gong.mp3", "ton/meer.mp3", "ton/orgel.mp3", "ton/schott.mp3",
  "ton/wache.mp3"
];
// Die Spracherkennung in stimme/ (15 MB) kommt erst dazu, wenn jemand sie einschaltet
self.addEventListener("install", e => {
  e.waitUntil(caches.open(LAGER).then(l => l.addAll(DATEIEN.map(d => new Request(d, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("tagesdispo-") && n !== LAGER).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const antwort = caches.open(LAGER).then(async l => {
    const da = await l.match(r, { ignoreSearch: true });
    const neu = fetch(r.url, { cache: "no-cache" }).then(a => a.ok ? l.put(r, a.clone()).then(() => a) : a);
    if (da) { e.waitUntil(neu.catch(() => {})); return da; }
    return neu;
  });
  e.respondWith(antwort);
});
