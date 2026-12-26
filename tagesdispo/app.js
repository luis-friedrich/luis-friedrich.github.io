(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const KEY = "tagesdispo";
  const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const MAHL = ["Frühstück", "Mittag", "Abend", "Snack"];
  const nf = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
  const ISO = /^\d{4}-\d\d-\d\d$/;

  // --- Elemente bauen (Text immer als Text, nie als HTML)
  function h(tag, attr, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr || {})) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k in e && typeof v !== "string") e[k] = v;
      else if (v !== null && v !== undefined) e.setAttribute(k, v);
    }
    e.append(...kinder.filter(k => k !== null && k !== undefined && k !== false));
    return e;
  }

  // --- Datum
  const zwei = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  const datum = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const plus = (s, n) => { const d = datum(s); d.setDate(d.getDate() + n); return iso(d); };
  const wtag = s => (datum(s).getDay() + 6) % 7;
  const heute = () => iso(new Date());
  const uhr = () => { const d = new Date(); return `${zwei(d.getHours())}:${zwei(d.getMinutes())}`; };

  // --- Speicher
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const zahl = t => { const s = String(t).trim().replace(",", "."); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; };
  const gutZahl = (n, max) => typeof n === "number" && n >= 0 && n <= max;
  // Nährwerte in g pro 100 g oder ml
  const WERTE = [["e", "Eiweiß"], ["k", "Kohlenhydrate"], ["z", "davon Zucker"], ["f", "Fett"], ["s", "Salz"]];
  const gutWerte = w => { const o = {}; for (const [k] of WERTE) if (gutZahl(w?.[k], 100)) o[k] = w[k]; return Object.keys(o).length ? o : undefined; };
  // Prüft Daten aus Speicher oder Sicherung und behält nur, was die App versteht
  function pruefe(r) {
    if (!r || typeof r !== "object" || !Array.isArray(r.plan) || !r.food || typeof r.food !== "object") return null;
    const s = { v: 1, plan: [], done: {}, food: {}, own: [], goal: gutZahl(r.goal, 20000) && r.goal ? r.goal : null,
      wgoal: gutZahl(r.wgoal, 10000) && r.wgoal ? r.wgoal : 2000, water: {}, notes: {}, shop: {} };
    for (const [t, n] of Object.entries(r.water || {})) if (ISO.test(t) && gutZahl(n, 20000)) s.water[t] = n;
    for (const [t, n] of Object.entries(r.notes || {})) if (ISO.test(t) && typeof n === "string") s.notes[t] = n;
    for (const [t, n] of Object.entries(r.shop || {})) if (gutZahl(n, 1e6)) s.shop[t] = n;
    for (const p of r.plan) {
      if (!p || typeof p.text !== "string" || typeof p.id !== "string") continue;
      const tage = Array.isArray(p.days) ? p.days.filter(d => d >= 0 && d < 7) : [];
      if (!ISO.test(tage.length ? p.from : p.date)) continue;
      s.plan.push({ id: p.id, root: typeof p.root === "string" ? p.root : p.id, text: p.text, time: /^\d\d:\d\d$/.test(p.time) ? p.time : "", days: tage, from: p.from, until: ISO.test(p.until) ? p.until : null, date: p.date });
    }
    for (const [t, o] of Object.entries(r.done || {})) if (ISO.test(t) && o) s.done[t] = Object.fromEntries(Object.keys(o).filter(k => o[k]).map(k => [k, true]));
    for (const [t, l] of Object.entries(r.food)) if (ISO.test(t) && Array.isArray(l)) {
      s.food[t] = l.filter(x => x && typeof x.name === "string" && gutZahl(x.g, 1e5) && gutZahl(x.k, 1000))
        .map(x => ({ id: String(x.id || id()), name: x.name, g: x.g, k: x.k, ml: !!x.ml, meal: MAHL[x.meal] ? x.meal : 3, eaten: !!x.eaten, w: gutWerte(x.w) }));
    }
    for (const f of Array.isArray(r.own) ? r.own : []) {
      if (f && typeof f.n === "string" && gutZahl(f.k, 1000) && Array.isArray(f.u) && f.u.length && f.u.every(u => Array.isArray(u) && u[1] > 0))
        s.own.push({ n: f.n, k: f.k, u: f.u, a: (Array.isArray(f.a) ? f.a : []).filter(a => typeof a === "string"),
          ml: !!f.ml, w: gutWerte(f.w), code: /^\d{8,14}$/.test(f.code) ? f.code : undefined, pack: gutZahl(f.pack, 1e5) && f.pack ? f.pack : undefined, note: /^[a-e]$/.test(f.note) ? f.note : undefined, nova: [1, 2, 3, 4].includes(f.nova) ? f.nova : undefined });
    }
    return s;
  }
  let S, speicherFehler = false;
  try {
    const roh = localStorage.getItem(KEY);
    S = pruefe(JSON.parse(roh));
    if (roh && !S) localStorage.setItem(KEY + "-defekt", roh);
  } catch { speicherFehler = true; }
  S = S || pruefe({ plan: [], food: {} });
  function sichern() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); speicherFehler = false; }
    catch { speicherFehler = true; }
    zeige();
  }

  let tag = heute(), zuletztHeute = tag;
  const vorrat = () => [...S.own, ...LEBENSMITTEL];
  const kcal = e => e.g * e.k / 100;
  const summe = (l, nur) => l.filter(e => nur === undefined || e.eaten === nur).reduce((s, e) => s + kcal(e), 0);
  const essen = t => S.food[t] || [];
  const FLUESSIG = ["Glas", "Tasse", "Flasche"];
  const istMl = f => !!f.ml || FLUESSIG.includes(f.u[0][0]) || (f.u[0][0] === "Dose" && f.u[0][1] === 250);

  // --- Anzeige
  function zeige() {
    zeigeReiter(); zeigePlan(); zeigeEssen(); zeigeWasser(); zeigeNotiz();
    const d = datum(tag);
    $("datum").textContent = d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
    const h1 = $("hinweis");
    const safariIpad = !navigator.standalone && !matchMedia("(display-mode: standalone)").matches && (/iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    h1.textContent = speicherFehler ? "Deine Einträge können hier nicht gespeichert werden. Prüfe, ob du im privaten Modus surfst oder der Speicher voll ist."
      : "So wird daraus eine App: in Safari auf Teilen tippen, dann „Zum Home-Bildschirm“. Trag erst danach etwas ein, die App hat ihren eigenen Speicher.";
    h1.hidden = !speicherFehler && !safariIpad;
  }

  function zeigeReiter() {
    const mo = plus(tag, -wtag(tag)), so = plus(mo, 6);
    const kurz = t => datum(t).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
    $("woche").textContent = `${kurz(mo)} bis ${kurz(so)}`;
    const fokus = document.activeElement?.closest?.("#reiter");
    $("reiter").replaceChildren(...TAGE.map((n, i) => {
      const t = plus(mo, i), k = summe(essen(t));
      const b = h("button", { type: "button", class: t === heute() ? "istheute" : null, onclick: () => geh(t) },
        h("b", {}, `${n} ${datum(t).getDate()}`), h("small", {}, k ? nf.format(k) : "", k ? h("span", {}, " kcal") : null));
      if (t === tag) b.setAttribute("aria-current", "date");
      return b;
    }));
    if (fokus) $("reiter").querySelector("[aria-current]").focus();
  }

  const giltAm = (p, t) => p.days.length ? p.days.includes(wtag(t)) && p.from <= t && (!p.until || t <= p.until) : p.date === t;

  function zeigePlan() {
    const liste = S.plan.filter(p => giltAm(p, tag)).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
    const done = S.done[tag] || {}, aus = [];
    $("stand").textContent = liste.length ? `${liste.filter(p => done[p.id]).length} von ${liste.length}` : "";
    let jetzt = tag === heute() && liste.some(p => p.time);
    const linie = () => { jetzt = false; aus.push(h("div", { class: "jetzt" }, `Jetzt ${uhr()}`)); };
    for (const p of liste) {
      if (jetzt && (!p.time || p.time > uhr())) linie();
      aus.push(h("div", { class: "zeile" + (done[p.id] ? " fertig" : "") },
        h("label", {}, h("input", { type: "checkbox", checked: !!done[p.id], "aria-label": `${p.text} erledigt`, onchange: e => {
          const o = S.done[tag] ||= {};
          if (e.target.checked) o[p.id] = true; else delete o[p.id];
          sichern();
        } })),
        h("button", { type: "button", onclick: () => planDialog(p) }, h("time", {}, p.time),
          h("span", { class: "name" }, p.text, p.days.length ? h("small", {}, tageText(p.days) + (serie(p) > 1 ? `, ${serie(p)} Mal in Folge` : "")) : null))));
    }
    if (jetzt) linie();
    if (!liste.length) aus.push(h("div", { class: "leer" }, h("p", {}, "Noch nichts geplant. Fang mit einer Routine an:"),
      h("div", { class: "schnell" }, ...[["Aufstehen", "07:00"], ["Wasser trinken", "09:00"], ["Sport", "18:00"], ["Lesen", "22:00"]]
        .map(([text, time]) => h("button", { type: "button", onclick: () => planDialog({ text, time, days: [0, 1, 2, 3, 4, 5, 6] }) }, text)))));
    $("plan").replaceChildren(...aus);
  }
  // Wie viele fällige Tage in Folge die Routine erledigt wurde. Der angezeigte Tag zählt erst, wenn er abgehakt ist.
  function serie(p) {
    const gleiche = S.plan.filter(x => x.days.length && x.root === p.root);
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const t = plus(tag, -i), x = gleiche.find(y => giltAm(y, t));
      if (!x) { if (gleiche.every(y => y.from > t)) break; continue; }
      if (S.done[t]?.[x.id]) n++; else if (i) break;
    }
    return n;
  }
  function tageText(d) {
    const s = [...d].sort().join("");
    return s === "0123456" ? "Täglich" : s === "01234" ? "Mo bis Fr" : s === "56" ? "Am Wochenende" : [...d].sort().map(i => TAGE[i]).join(", ");
  }

  function zeigeEssen() {
    const l = essen(tag), geg = summe(l, true), offen = summe(l, false), ziel = S.goal, zukunft = tag > heute();
    const zeige = zukunft ? geg + offen : geg, teile = [];
    if (ziel) teile.push(zeige <= ziel ? `Noch ${nf.format(ziel - zeige)} bis zum Ziel von ${nf.format(ziel)} kcal` : `${nf.format(zeige - ziel)} über dem Ziel von ${nf.format(ziel)} kcal`);
    if (!zukunft && offen) teile.push(`${nf.format(offen)} kcal noch geplant`);
    manometer(zeige, ziel);
    $("bilanz").setAttribute("aria-label", `${nf.format(zeige)} Kilokalorien ${zukunft ? "geplant" : "gegessen"}`);
    $("b-einheit").textContent = zukunft ? "kcal geplant" : "kcal gegessen";
    $("b-text").textContent = teile.join(". ") || "Ein Tagesziel legst du in den Einstellungen fest.";
    $("satz-frage").textContent = zukunft ? "Was willst du essen?" : "Was hast du gegessen?";
    const aus = [];
    MAHL.forEach((m, i) => {
      const teil = l.filter(e => e.meal === i);
      if (!teil.length) return;
      aus.push(h("h3", { class: "mahl" }, h("span", {}, m), h("span", {}, nf.format(summe(teil)))));
      for (const e of teil) aus.push(h("div", { class: "zeile" },
        h("label", {}, h("input", { type: "checkbox", checked: e.eaten, "aria-label": `${e.name} gegessen`, onchange: ev => { e.eaten = ev.target.checked; sichern(); } })),
        h("button", { type: "button", onclick: () => essenDialog(e) },
          h("span", { class: "name" }, e.name, h("small", {}, `${nf.format(e.g)} ${e.ml ? "ml" : "g"}${e.eaten ? "" : ", geplant"}`)),
          h("span", { class: "wert" }, nf.format(kcal(e))))));
    });
    $("mahlzeiten").replaceChildren(...aus);
  }

  // Kalorien als Manometer: Skala in Schritten von 500, rot ab dem Ziel
  function manometer(wert, ziel) {
    const max = Math.max(3000, Math.ceil(Math.max((ziel || 0) * 1.25, wert) / 1000) * 1000), schritt = max > 6000 ? 1000 : 500;
    const w = v => -130 + 260 * Math.min(1, v / max);
    const pkt = (v, r) => { const a = (w(v) - 90) * Math.PI / 180; return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`; };
    const bogen = (v1, v2, r) => `M${pkt(v1, r)}A${r} ${r} 0 ${w(v2) - w(v1) > 180 ? 1 : 0} 1 ${pkt(v2, r)}`;
    let t = "";
    for (let v = 0; v <= max; v += schritt / 5) t += `<path d="M${pkt(v, 74)}L${pkt(v, v % schritt ? 70 : 65)}" stroke-width="${v % schritt ? .8 : 2}"/>`;
    let z = "";
    for (let v = 0; v <= max; v += schritt * (schritt === 500 && max > 4000 ? 2 : 1)) { const [x, y] = pkt(v, 54).split(" "); z += `<text x="${x}" y="${+y + 3.5}">${v / 100}</text>`; }
    $("skala").innerHTML = `<g stroke="#2a2118" fill="none">${t}${ziel ? `<path d="${bogen(ziel, max, 77.5)}" stroke="#b3261a" stroke-width="5"/>` : ""}</g><g class="ziffern">${z}</g>`;
    $("nadel").style.transform = `rotate(${w(wert)}deg)`;
    const s = String(Math.round(wert)).padStart(4, "0"), leer = s.length - String(Math.round(wert)).length;
    $("zaehler").replaceChildren(...[...s].map((c, i) => h("i", { class: i < leer ? "null" : null }, c)));
  }

  // --- Wasser
  const wasserAusEssen = () => essen(tag).filter(e => e.eaten && e.name === "Wasser").reduce((s, e) => s + e.g, 0);
  function zeigeWasser() {
    const ml = (S.water[tag] || 0) + wasserAusEssen(), l = n => (n / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 });
    $("w-text").textContent = `${l(ml)} von ${l(S.wgoal)} l`;
    $("w-pegel").style.width = `${Math.min(100, ml / S.wgoal * 100)}%`;
    $("w-striche").style.backgroundSize = `${25000 / S.wgoal}% 100%`;
    $("w-minus").disabled = !S.water[tag];
  }
  const trink = n => { S.water[tag] = Math.min(20000, Math.max(0, (S.water[tag] || 0) + n)); if (!S.water[tag]) delete S.water[tag]; sichern(); };
  $("w-glas").addEventListener("click", () => trink(250));
  $("w-flasche").addEventListener("click", () => trink(500));
  $("w-minus").addEventListener("click", () => trink(-250));

  // --- Tagebuch: Text und Tonaufnahmen. Aufnahmen liegen in IndexedDB, weil sie für localStorage zu groß sind.
  function zeigeNotiz() { if (document.activeElement !== $("notiz")) $("notiz").value = S.notes[tag] || ""; }
  $("notiz").addEventListener("input", e => { if (e.target.value.trim()) S.notes[tag] = e.target.value; else delete S.notes[tag]; sichern(); });
  let dbOffen = null, recorder = null, ton = null, tonId = null, takt = null;
  const db = () => dbOffen ||= new Promise((ja, nein) => {
    const a = indexedDB.open(KEY, 1);
    a.onupgradeneeded = () => a.result.createObjectStore("ton", { keyPath: "id" }).createIndex("tag", "tag");
    a.onsuccess = () => ja(a.result); a.onerror = () => { dbOffen = null; nein(a.error); };
  });
  const dbTu = async (modus, tu) => { const d = await db(); return new Promise((ja, nein) => { const t = d.transaction("ton", modus), a = tu(t.objectStore("ton")); t.oncomplete = () => ja(a.result); t.onerror = t.onabort = () => nein(t.error); }); };
  const dauer = s => `${Math.floor(s / 60)}:${zwei(Math.floor(s % 60))}`;
  const spulen = an => $("band").classList.toggle("laeuft", an);
  function tonStop() { if (ton) { ton.pause(); URL.revokeObjectURL(ton.src); ton = null; } tonId = null; spulen(!!recorder); }
  async function zeigeTon() {
    const t = tag; let l = [];
    try { l = await dbTu("readonly", o => o.index("tag").getAll(t)); } catch {}
    if (t !== tag) return;
    $("aufnahmen").replaceChildren(...l.sort((a, b) => a.id < b.id ? -1 : 1).map(a => h("div", { class: "aufnahme" },
      h("button", { type: "button", onclick: () => spiele(a) }, tonId === a.id ? "Stopp" : "Anhören"),
      h("span", {}, `${a.zeit} Uhr, ${dauer(a.dauer)}`),
      h("button", { type: "button", class: "leicht", "aria-label": `Aufnahme von ${a.zeit} Uhr löschen`, onclick: async () => {
        if (!confirm(`Aufnahme von ${a.zeit} Uhr löschen?`)) return;
        if (tonId === a.id) tonStop();
        try { await dbTu("readwrite", o => o.delete(a.id)); } catch {} zeigeTon();
      } }, "Löschen"))));
  }
  function spiele(a) {
    const war = tonId; tonStop();
    if (war !== a.id && !recorder) {
      ton = new Audio(URL.createObjectURL(new Blob([a.daten], { type: a.typ }))); tonId = a.id;
      ton.onended = () => { tonStop(); zeigeTon(); };
      ton.play().then(() => spulen(true)).catch(() => { tonStop(); zeigeTon(); $("t-status").textContent = "Die Aufnahme lässt sich nicht abspielen."; });
    }
    zeigeTon();
  }
  async function aufnehmen() {
    if (recorder) { if (recorder.state === "recording") recorder.stop(); return; }
    tonStop(); zeigeTon(); $("t-rec").disabled = true; $("t-status").textContent = "";
    let strom;
    try {
      strom = await navigator.mediaDevices.getUserMedia({ audio: true });
      const teile = [], start = Date.now(), fuer = tag, zeit = uhr(), rec = recorder = new MediaRecorder(strom);
      const ende = () => { clearInterval(takt); strom.getTracks().forEach(x => x.stop()); recorder = null; spulen(false); $("t-rec").textContent = "Aufnehmen"; $("t-rec").classList.remove("an"); };
      rec.ondataavailable = e => { if (e.data.size) teile.push(e.data); };
      rec.onstop = async () => {
        ende();
        const typ = rec.mimeType || teile[0]?.type || "audio/mp4", s = (Date.now() - start) / 1000;
        $("t-status").textContent = "";
        try { const daten = await new Blob(teile, { type: typ }).arrayBuffer(); await dbTu("readwrite", o => o.put({ id: id(), tag: fuer, zeit, dauer: s, typ, daten })); }
        catch { $("t-status").textContent = "Die Aufnahme konnte nicht gespeichert werden. Vielleicht ist der Speicher voll."; }
        zeigeTon();
      };
      rec.start(1000); spulen(true); $("t-rec").textContent = "Aufnahme beenden"; $("t-rec").classList.add("an");
      const tick = () => { const s = (Date.now() - start) / 1000; $("t-status").textContent = `Aufnahme läuft, ${dauer(s)}`; if (s > 600 && rec.state === "recording") rec.stop(); };
      tick(); takt = setInterval(tick, 500);
    } catch (f) {
      strom?.getTracks().forEach(x => x.stop()); recorder = null;
      $("t-status").textContent = f.name === "NotAllowedError" ? "Das Mikrofon ist gesperrt. Erlaube es in den Einstellungen deines Geräts unter Apps, Safari, Mikrofon." : "Auf diesem Gerät ist keine Aufnahme möglich.";
    } finally { $("t-rec").disabled = false; }
  }
  $("t-rec").addEventListener("click", aufnehmen);

  // --- Einkaufsliste aus dem geplanten Essen von heute bis in sechs Tagen
  function einkauf() {
    const m = new Map();
    for (let i = 0; i < 7; i++) for (const e of essen(plus(heute(), i))) if (!e.eaten && e.name !== "Wasser") {
      const x = m.get(e.name) || { name: e.name, g: 0, ml: e.ml }; x.g += e.g; m.set(e.name, x);
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
  }
  const mengeText = x => x.g >= 1000 ? `${(x.g / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} ${x.ml ? "l" : "kg"}` : `${nf.format(x.g)} ${x.ml ? "ml" : "g"}`;
  function zeigeEinkauf() {
    const l = einkauf();
    $("k-teilen").hidden = !l.length || !navigator.share;
    $("k-liste").replaceChildren(...(l.length ? l.map(x => {
      const da = (S.shop[x.name] || 0) >= x.g;
      return h("div", { class: "zeile" + (da ? " fertig" : "") }, h("label", { class: "ganz" },
        h("input", { type: "checkbox", checked: da, onchange: e => { if (e.target.checked) S.shop[x.name] = x.g; else delete S.shop[x.name]; sichern(); e.target.closest(".zeile").classList.toggle("fertig", e.target.checked); } }),
        h("span", { class: "name" }, x.name), h("span", { class: "wert" }, mengeText(x))));
    }) : [h("p", { class: "klein" }, "Noch nichts geplant. Geh oben auf einen kommenden Tag und trag dort dein Essen ein, dann steht es hier.")]));
  }
  $("einkauf").addEventListener("click", () => {
    // Haken für Sachen entfernen, die nicht mehr geplant sind
    const namen = new Set(einkauf().map(x => x.name));
    for (const n of Object.keys(S.shop)) if (!namen.has(n)) delete S.shop[n];
    zeigeEinkauf(); $("d-einkauf").showModal();
  });
  $("k-teilen").addEventListener("click", () => navigator.share({ text: einkauf().filter(x => (S.shop[x.name] || 0) < x.g).map(x => `${x.name}, ${mengeText(x)}`).join("\n") }).catch(() => {}));

  function geh(t) { document.activeElement === $("notiz") && $("notiz").blur(); tonStop(); tag = t; $("aufnahmen").replaceChildren(); $("t-status").textContent = ""; zeige(); entwurf(); zeigeTon(); }

  // --- Entwurf: was die App aus dem Satz liest
  let wahl = {}, mahl = null, geplant = null, posten = [], extra = [];
  const jetztMahl = () => { const u = uhr(); return u < "10:30" ? 0 : u < "14:30" ? 1 : u < "17:30" ? 3 : 2; };
  function haeufig() {
    const m = new Map(), ab = plus(heute(), -60);
    for (const [t, l] of Object.entries(S.food)) if (t >= ab) for (const e of l) {
      const x = m.get(e.name) || { n: 0, t: "" }; x.n++; if (t >= x.t) { x.t = t; x.e = e; } m.set(e.name, x);
    }
    return [...m.values()].filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5).map(x => x.e);
  }
  function zeigeHaeufig() {
    const l = haeufig();
    $("haeufig").replaceChildren(...(l.length ? [h("span", { class: "klein" }, "Oft gegessen"), ...l.map(e => h("button", { type: "button", "aria-pressed": String(extra.some(x => x.f.n === e.name)), onclick: () => {
      const da = extra.find(x => x.f.n === e.name);
      if (da) extra = extra.filter(x => x !== da); else extra.push({ g: e.g, f: { n: e.name, k: e.k, ml: e.ml, w: e.w, u: [["Portion", e.g]], a: [] } });
      entwurf();
    } }, e.name))] : []));
  }
  function entwurf() {
    zeigeHaeufig();
    posten = Rechner.lies($("satz").value, vorrat()).map(p => {
      const w = wahl[p.seg];
      if (w?.f && w.f !== p.f) { p.f = w.f; p.unsicher = false; p.g = Math.round(Rechner.gramm(w.f, p.menge, p.einh)); }
      if (w?.g !== undefined) p.g = w.g;
      return p;
    }).concat(extra.map(x => ({ seg: "#" + x.f.n, name: x.f.n, f: x.f, g: x.g, x })));
    const box = $("entwurf");
    if (!posten.length) { box.replaceChildren(); return; }
    if (mahl === null) mahl = jetztMahl();
    const plan = tag > heute() ? true : tag < heute() ? false : !!geplant;
    const knopf = h("button", { class: "voll" });
    const wert = () => {
      const ok = posten.filter(p => p.f);
      knopf.disabled = ok.length < posten.length;
      knopf.textContent = ok.length < posten.length ? "Erst das Unbekannte klären" : `${nf.format(ok.reduce((s, p) => s + p.g * p.f.k / 100, 0))} kcal ${plan ? "einplanen" : "eintragen"}`;
    };
    const zeilen = posten.map(p => {
      const suchen = () => p.x ? $("satz").focus() : sucheDialog(p);
      if (!p.f) return h("div", { class: "posten" }, h("span", {}, p.name), h("span", { class: "fehlt" }, h("button", { type: "button", onclick: suchen }, "Kalorien suchen")));
      const k = h("span", { class: "wert" }, `${nf.format(p.g * p.f.k / 100)} kcal`);
      return h("div", { class: "posten" },
        p.x ? h("span", {}, p.f.n) : h("button", { type: "button", onclick: suchen, "aria-label": `${p.f.n}, anderes Lebensmittel wählen` }, p.f.n, p.unsicher ? h("small", {}, `geschätzt für „${p.name}“`) : null),
        h("input", { inputmode: "decimal", value: String(p.g).replace(".", ","), "aria-label": `Menge ${p.f.n}`, onfocus: e => e.target.select(), oninput: e => {
          const n = zahl(e.target.value);
          p.g = n > 0 && n < 1e5 ? n : 0;
          if (p.x) p.x.g = p.g; else (wahl[p.seg] ||= {}).g = p.g;
          k.textContent = `${nf.format(p.g * p.f.k / 100)} kcal`; wert();
        } }), h("span", {}, istMl(p.f) ? "ml" : "g"), k);
    });
    const gruppe = (name, titel, werte, aktiv, setze) => h("div", { class: "wahl", role: "radiogroup", "aria-label": titel }, ...werte.map(([v, t]) =>
      h("label", {}, h("input", { type: "radio", name, checked: v === aktiv, onchange: () => setze(v) }), t)));
    box.replaceChildren(...zeilen,
      gruppe("mahl", "Mahlzeit", MAHL.map((m, i) => [i, m]), mahl, v => { mahl = v; }),
      ...(tag === heute() ? [gruppe("plan", "Status", [[false, "Schon gegessen"], [true, "Nur geplant"]], plan, v => { geplant = v; entwurf(); $("entwurf").querySelector("[name=plan]:checked").focus(); })] : []),
      knopf);
    wert();
  }
  $("satz").addEventListener("input", () => {
    // Von Hand geänderte Mengen gelten nur, solange der Satz gleich bleibt
    for (const w of Object.values(wahl)) delete w.g;
    entwurf();
  });
  $("satz").addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $("essen-form").requestSubmit(); } });
  $("essen-form").addEventListener("submit", e => {
    e.preventDefault();
    if (!posten.length || posten.some(p => !p.f)) return;
    const gegessen = tag > heute() ? false : tag < heute() ? true : !geplant;
    (S.food[tag] ||= []).push(...posten.filter(p => p.g > 0).map(p => ({ id: id(), name: p.f.n, g: p.g, k: p.f.k, ml: istMl(p.f), meal: mahl, eaten: gegessen, w: p.f.w })));
    $("satz").value = ""; wahl = {}; extra = []; mahl = geplant = null;
    document.activeElement?.blur?.();
    sichern(); entwurf();
  });

  // --- Dialoge
  document.querySelectorAll("[data-zu]").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));

  let pAkt = null, pTage = new Set();
  $("p-tage").append(...TAGE.map((t, i) => h("button", { type: "button", onclick: () => { pTage.has(i) ? pTage.delete(i) : pTage.add(i); tageZeigen(); } }, t)));
  document.querySelectorAll("[data-tage]").forEach(b => b.addEventListener("click", () => { pTage = new Set([...b.dataset.tage].map(Number)); tageZeigen(); }));
  function tageZeigen() {
    [...$("p-tage").children].forEach((b, i) => b.setAttribute("aria-pressed", String(pTage.has(i))));
    $("p-info").textContent = !pTage.size ? `Steht nur am ${datum(tag).toLocaleDateString("de-DE", { day: "numeric", month: "long" })} im Ablauf.`
      : pAkt?.id && pAkt.days.length ? "Änderungen und Löschen gelten ab diesem Tag. Frühere Tage bleiben, wie sie waren." : "Beginnt an diesem Tag.";
  }
  function planDialog(p) {
    pAkt = p || null;
    $("dp-titel").textContent = p?.id ? "Eintrag ändern" : "Neuer Eintrag";
    $("p-text").value = p?.text || ""; $("p-zeit").value = p?.time || "";
    pTage = new Set(p?.days || []);
    $("p-weg").hidden = !p?.id;
    tageZeigen(); $("d-plan").showModal();
  }
  // Beendet eine Routine am Vortag, damit vergangene Tage erhalten bleiben
  function beende(p) {
    if (p.days.length && p.from < tag) p.until = plus(tag, -1);
    else S.plan = S.plan.filter(x => x !== p);
  }
  $("neu").addEventListener("click", () => planDialog());
  $("d-plan").querySelector("form").addEventListener("submit", e => {
    const text = $("p-text").value.trim();
    if (!text) { e.preventDefault(); $("p-text").value = ""; $("p-text").reportValidity(); return; }
    const nr = id(), days = [...pTage].sort(), neu = { id: nr, root: nr, text, time: $("p-zeit").value, days, from: tag, until: null, date: tag };
    if (pAkt?.id) {
      const alt = pAkt;
      neu.until = days.length ? alt.until : null; neu.root = alt.root;
      beende(alt);
      // Schon gesetzte Haken ab diesem Tag wandern mit
      for (const [t, o] of Object.entries(S.done)) if (t >= tag && o[alt.id]) { delete o[alt.id]; o[neu.id] = true; }
    }
    S.plan.push(neu); sichern();
  });
  $("p-weg").addEventListener("click", () => { beende(pAkt); $("d-plan").close(); sichern(); });

  // Tabelle der Nährwerte für g Gramm
  const kommaZahl = n => n.toLocaleString("de-DE", { maximumFractionDigits: n < 1 ? 2 : 1 });
  const werteTabelle = (w, g) => w ? h("dl", { class: "werte" }, ...WERTE.filter(([k]) => w[k] !== undefined).map(([k, n]) => h("div", {}, h("dt", {}, n), h("dd", {}, `${kommaZahl(w[k] * g / 100)} g`)))) : "";
  let mAkt = null;
  $("m-mahl").append(...MAHL.map((m, i) => h("option", { value: String(i) }, m)));
  const mZeigen = () => { const g = zahl($("m-g").value); $("m-werte").replaceChildren(werteTabelle(mAkt.w, g > 0 ? g : 0)); $("m-kcal").textContent = g > 0 ? `${nf.format(g * mAkt.k / 100)} kcal, bei ${nf.format(mAkt.k)} kcal pro 100 ${mAkt.ml ? "ml" : "g"}` : "Trag eine Menge als Zahl ein."; };
  function essenDialog(e) {
    mAkt = e; $("de-titel").textContent = e.name; $("m-g").value = String(e.g).replace(".", ","); $("m-mahl").value = e.meal;
    mZeigen(); $("d-essen").showModal();
  }
  $("m-g").addEventListener("input", mZeigen);
  $("d-essen").querySelector("form").addEventListener("submit", e => {
    const g = zahl($("m-g").value);
    if (!(g > 0 && g < 1e5)) { e.preventDefault(); $("m-g").focus(); return; }
    mAkt.g = g; mAkt.meal = +$("m-mahl").value; sichern();
  });
  $("m-weg").addEventListener("click", () => { S.food[tag] = essen(tag).filter(x => x !== mAkt); $("d-essen").close(); sichern(); });

  // --- Lebensmittel suchen
  let sAkt = null, lauf = null;
  const STATUS = $("s-status").textContent;
  function waehle(f, merken) {
    const wort = sAkt.name.toLowerCase();
    if (merken) {
      // Beim nächsten Mal kennt die App das Wort von selbst
      S.own = S.own.filter(o => o.n !== f.n);
      S.own.forEach(o => { o.a = o.a.filter(a => a !== wort); });
      f.a = [...new Set([...(f.a || []), wort])];
      S.own.unshift(f); sichern();
    }
    wahl[sAkt.seg] = { f };
    $("d-suche").close(); entwurf();
  }
  const treffer = (f, merken) => h("button", { type: "button", onclick: () => waehle(f, merken) }, h("span", {}, f.n), h("span", {}, `${nf.format(f.k)} kcal / 100 ${istMl(f) ? "ml" : "g"}`));
  function lokal() {
    lauf?.abort(); $("s-online").disabled = false; $("s-status").textContent = STATUS;
    const l = Rechner.suche($("s-text").value, vorrat()).slice(0, 12);
    $("s-liste").replaceChildren(...(l.length ? l.map(t => treffer(t.f)) : [h("p", { class: "klein" }, "Nicht in der App gefunden. Such online oder trag es selbst ein.")]));
  }
  function sucheDialog(p) {
    sAkt = p; $("s-text").value = $("e-name").value = p.name; $("e-kcal").value = $("e-portion").value = ""; $("e-fehler").textContent = "";
    $("d-suche").querySelector("details").open = false;
    lokal(); $("d-suche").showModal();
  }
  $("s-text").addEventListener("input", lokal);
  $("suche-form").addEventListener("submit", e => { e.preventDefault(); online(); });
  $("s-online").addEventListener("click", online);
  $("d-suche").addEventListener("close", () => lauf?.abort());
  async function online() {
    const q = $("s-text").value.trim();
    if (!q) return;
    lauf?.abort(); const ab = lauf = new AbortController(), uhrwerk = setTimeout(() => ab.abort("zeit"), 25000);
    $("s-status").textContent = "Suche läuft …"; $("s-online").disabled = true;
    try {
      const url = "https://world.openfoodfacts.org/cgi/search.pl?" + new URLSearchParams({ search_terms: q, search_simple: 1, action: "process", json: 1, page_size: 20, lc: "de", cc: "de", fields: "product_name,product_name_de,brands,nutriments,serving_quantity" });
      // Der Dienst ist oft kurz überlastet, deshalb bis zu vier Versuche
      let a;
      for (let i = 0; i < 4; i++) {
        if (i) { $("s-status").textContent = "Open Food Facts ist gerade voll, nächster Versuch …"; await new Promise(w => setTimeout(w, 1500 * i)); }
        ab.signal.throwIfAborted();
        a = await fetch(url, { signal: ab.signal });
        if (a.ok || a.status < 500) break;
      }
      if (!a.ok) throw new Error(a.status);
      const gesehen = new Set(), l = [];
      for (const p of (await a.json()).products || []) {
        const name = String(p.product_name_de || p.product_name || "").trim(), kj = p.nutriments?.["energy_100g"];
        const k = Number(p.nutriments?.["energy-kcal_100g"] ?? (kj === undefined ? NaN : kj / 4.184));
        if (!name || !gutZahl(k, 950)) continue;
        const marke = String(p.brands || "").split(",")[0].trim();
        const n = (marke && !name.toLowerCase().includes(marke.toLowerCase()) ? `${name} (${marke})` : name).slice(0, 80);
        if (gesehen.has(n)) continue;
        gesehen.add(n);
        const por = Number(p.serving_quantity);
        l.push({ n, k: Math.round(k * 10) / 10, u: [["Portion", por > 0 && por < 2000 ? por : 100]], a: [] });
      }
      if (ab.signal.aborted) return;
      $("s-liste").replaceChildren(...l.map(f => treffer(f, true)));
      $("s-status").textContent = l.length ? "Tipp auf das passende Produkt. Die App merkt es sich." : "Online nichts gefunden. Versuch ein anderes Wort oder trag es selbst ein.";
    } catch {
      if (ab.signal.aborted && ab.signal.reason !== "zeit") return;
      $("s-status").textContent = navigator.onLine ? "Open Food Facts antwortet gerade nicht. Versuch es in einer Minute noch mal oder trag es selbst ein." : "Du bist offline. Trag es selbst ein oder such später online.";
    } finally { clearTimeout(uhrwerk); if (lauf === ab) $("s-online").disabled = false; }
  }
  $("e-ok").addEventListener("click", () => {
    const n = $("e-name").value.trim(), k = zahl($("e-kcal").value), por = $("e-portion").value.trim() ? zahl($("e-portion").value) : 100;
    if (!n || !gutZahl(k, 950) || !(por > 0 && por < 1e4)) { $("e-fehler").textContent = "Gib einen Namen, die kcal pro 100 g (höchstens 950) und die Portion als Zahl an."; return; }
    waehle({ n, k, u: [["Portion", por]], a: [] }, true);
  });

  // Schnittstelle für scanner.js
  globalThis.Dispo = {
    $, h, nf, zahl, gutZahl, gutWerte, werteTabelle, istMl,
    bekannt: code => S.own.find(f => f.code === code),
    // Merkt sich das Produkt und legt es in den Entwurf
    uebernimm(f, g) {
      S.own = S.own.filter(o => !(f.code && o.code === f.code) && o.n !== f.n);
      S.own.unshift(f); sichern();
      extra.push({ g, f }); entwurf();
      $("entwurf").querySelector(".voll")?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  // --- Einstellungen
  const zielFelder = () => { $("z-ziel").value = S.goal || ""; $("z-wasser").value = String(S.wgoal / 1000).replace(".", ","); };
  $("mehr").addEventListener("click", () => { zielFelder(); $("z-status").textContent = ""; $("d-mehr").showModal(); });
  $("d-mehr").querySelector("form").addEventListener("submit", e => {
    const t = $("z-ziel").value.trim(), n = zahl(t.replace(/\.(?=\d{3}$)/, ""));
    if (t && !(n > 0 && n <= 20000)) { e.preventDefault(); $("z-status").textContent = "Das Tagesziel muss eine Zahl sein."; return; }
    const w = zahl($("z-wasser").value);
    if (!(w >= 0.25 && w <= 10)) { e.preventDefault(); $("z-status").textContent = "Das Wasserziel muss zwischen 0,25 und 10 Litern liegen."; return; }
    S.goal = t ? Math.round(n) : null; S.wgoal = Math.round(w * 1000); sichern();
  });
  $("z-sichern").addEventListener("click", async () => {
    const datei = new File([JSON.stringify(S)], `tagesdispo-${heute()}.json`, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [datei] })) await navigator.share({ files: [datei] });
      else { const u = URL.createObjectURL(datei); h("a", { href: u, download: datei.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); }
    } catch (f) { if (f.name !== "AbortError") $("z-status").textContent = "Die Sicherung konnte nicht gespeichert werden."; }
  });
  $("z-laden").addEventListener("click", () => $("z-datei").click());
  $("z-datei").addEventListener("change", async e => {
    const d = e.target.files[0]; e.target.value = "";
    if (!d) return;
    let neu = null;
    try { neu = pruefe(JSON.parse(await d.text())); } catch {}
    if (!neu) { $("z-status").textContent = "Das ist keine Sicherung aus dieser App."; return; }
    if (!confirm("Die Sicherung ersetzt alle Einträge auf diesem Gerät. Laden?")) return;
    S = neu; zielFelder(); sichern(); entwurf();
    $("z-status").textContent = "Sicherung geladen.";
  });

  $("zurueck").addEventListener("click", () => geh(plus(tag, -7)));
  $("vor").addEventListener("click", () => geh(plus(tag, 7)));
  $("heute").addEventListener("click", () => geh(heute()));
  // Nach Mitternacht oder beim Zurückkommen auf den neuen Tag springen
  function wach() {
    if (document.hidden) { if (recorder?.state === "recording") recorder.stop(); return; }
    const n = heute();
    if (n !== zuletztHeute) { const mit = tag === zuletztHeute && !$("satz").value && !extra.length && !recorder && document.activeElement !== $("notiz") && !document.querySelector("dialog[open]"); zuletztHeute = n; if (mit) geh(n); else zeige(); }
    else if (tag === n && !$("plan").contains(document.activeElement)) zeigePlan();
  }
  document.addEventListener("visibilitychange", wach);
  setInterval(wach, 30000);

  // Auf dem Handy ist immer nur ein Bereich zu sehen, die Leiste unten schaltet um
  function seite(s) {
    document.body.dataset.seite = s;
    for (const b of $("unten").children) { if (b.dataset.seite === s) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
    try { localStorage.setItem(KEY + "-seite", s); } catch {}
  }
  $("unten").addEventListener("click", e => { const s = e.target.closest("button")?.dataset.seite; if (s) { seite(s); scrollTo(0, 0); } });
  let start = null;
  try { start = localStorage.getItem(KEY + "-seite"); } catch {}
  seite(["ablauf", "essen", "buch"].includes(start) ? start : "essen");

  zeige(); entwurf(); zeigeTon();
  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
