// Hält die App offline bereit: sofort aus dem Speicher, im Hintergrund wird die neue Fassung geholt.
const LAGER = "tagesdispo-3";
const DATEIEN = ["./", "app.css", "app.js", "scanner.js", "rechner.js", "zxing.js", "zxing_reader.wasm", "lebensmittel.js", "jost.woff2", "federo.woff2", "stadt.webp", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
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
