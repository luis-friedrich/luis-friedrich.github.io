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
  const zahlFeld = n => n === null || n === undefined ? "" : String(n).replace(".", ",");
  const zahl = t => { const s = String(t).trim().replace(",", "."); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; };
  const gutZahl = (n, max) => typeof n === "number" && n >= 0 && n <= max;
  // Nährwerte in g pro 100 g oder ml
  const WERTE = [["e", "Eiweiß"], ["k", "Kohlenhydrate"], ["z", "davon Zucker"], ["f", "Fett"], ["s", "Salz"]];
  const gutWerte = w => { const o = {}; for (const [k] of WERTE) if (gutZahl(w?.[k], 100)) o[k] = w[k]; return Object.keys(o).length ? o : undefined; };
  // Ältere Einträge haben noch keine Nährwerte, die kommen über den Namen dazu
  const WERTE_VON = new Map(LEBENSMITTEL.map(f => [f.n, f.w]));
  // Prüft Daten aus Speicher oder Sicherung und behält nur, was die App versteht
  function pruefe(r) {
    if (!r || typeof r !== "object" || !Array.isArray(r.plan) || !r.food || typeof r.food !== "object") return null;
    const s = { v: 1, plan: [], done: {}, food: {}, own: [], goal: gutZahl(r.goal, 20000) && r.goal ? r.goal : null,
      wgoal: gutZahl(r.wgoal, 10000) && r.wgoal ? r.wgoal : 2000, water: {}, notes: {}, shop: {}, stumm: r.stumm === true, preise: [], kauf: [],
      pgoal: gutZahl(r.pgoal, 500) && r.pgoal ? r.pgoal : null, korp: null, gew: {}, gerichte: [], ueb: [], train: {}, ruhe: {}, filme: [], hoert: r.hoert !== false,
      schlaf: {}, sziel: gutZahl(r.sziel, 720) && r.sziel >= 300 ? r.sziel : 480, vorlauf: gutZahl(r.vorlauf, 300) ? r.vorlauf : 60 };
    const ko = r.korp;
    if (ko && gutZahl(ko.cm, 250) && gutZahl(ko.jahr, 2100) && gutZahl(ko.akt, 3) && typeof ko.rate === "number" && Math.abs(ko.rate) <= 1)
      s.korp = { cm: ko.cm, jahr: ko.jahr, akt: ko.akt, rate: ko.rate, sex: ko.sex === "m" || ko.sex === "w" ? ko.sex : "", zielkg: gutZahl(ko.zielkg, 400) && ko.zielkg ? ko.zielkg : null };
    for (const [t, n] of Object.entries(r.gew || {})) if (ISO.test(t) && gutZahl(n, 400) && n >= 20) s.gew[t] = n;
    // Nacht vor dem Tag t: i hingelegt, l Minuten bis zum Einschlafen, a aufgewacht, d nur die Dauer, f erholt von 1 bis 5
    const zeitOk = x => typeof x === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
    for (const [t, n] of Object.entries(r.schlaf || {})) if (ISO.test(t) && n && typeof n === "object") {
      const o = {}; if (zeitOk(n.i)) o.i = n.i; if (zeitOk(n.a)) o.a = n.a; if (gutZahl(n.l, 240)) o.l = Math.round(n.l); if (gutZahl(n.d, 960) && n.d) o.d = Math.round(n.d); if ([1, 2, 3, 4, 5].includes(n.f)) o.f = n.f;
      if (o.i || o.a || o.d || o.f) s.schlaf[t] = o;
    }
    for (const [t, n] of Object.entries(r.ruhe || {})) if (ISO.test(t) && gutZahl(n, 86400)) s.ruhe[t] = n;
    for (const g of Array.isArray(r.gerichte) ? r.gerichte : []) if (g && typeof g.n === "string" && Array.isArray(g.l)) {
      const l = g.l.filter(x => x && typeof x.name === "string" && gutZahl(x.g, 1e5) && gutZahl(x.k, 1000)).map(x => ({ name: x.name, g: x.g, k: x.k, ml: !!x.ml, w: gutWerte(x.w) || WERTE_VON.get(x.name) }));
      if (l.length) s.gerichte.push({ id: String(g.id || id()), n: g.n, l });
    }
    s.ueb = (Array.isArray(r.ueb) ? r.ueb.filter(x => x && typeof x.n === "string" && x.id) : ["Kniebeuge", "Bankdrücken", "Kreuzheben", "Rudern", "Schulterdrücken", "Klimmzüge"].map((n, i) => ({ id: "u" + i, n }))).map(x => ({ id: String(x.id), n: x.n }));
    for (const [t, o] of Object.entries(r.train || {})) if (ISO.test(t) && o && typeof o === "object") {
      for (const [u, l] of Object.entries(o)) if (Array.isArray(l)) { const g = l.filter(x => Array.isArray(x) && gutZahl(x[0], 1000) && gutZahl(x[1], 1000)).map(x => [x[0], x[1]]); if (g.length) (s.train[t] ||= {})[u] = g; }
    }
    s.filme = (Array.isArray(r.filme) ? r.filme : []).filter(x => x && typeof x.n === "string" && /^https:\/\//.test(x.u)).map(x => ({ n: x.n, u: x.u }));
    const gutPreis = x => x && typeof x.n === "string" && x.n && gutZahl(x.p, 1e5) && x.p >= 1;
    s.preise = Array.isArray(r.preise) ? r.preise.filter(gutPreis).map(x => ({ id: String(x.id || id()), n: x.n, p: Math.round(x.p) }))
      : [["Eine Folge der Lieblingsserie", 40], ["Eine Stunde zocken", 60], ["Ausschlafen", 80], ["Kinoabend", 250]].map(([n, p], i) => ({ id: "p" + i, n, p }));
    s.kauf = (Array.isArray(r.kauf) ? r.kauf : []).filter(x => gutPreis(x) && ISO.test(x.t)).map(x => ({ id: String(x.id || id()), n: x.n, p: x.p, t: x.t }));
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
        .map(x => ({ id: String(x.id || id()), name: x.name, g: x.g, k: x.k, ml: !!x.ml, meal: MAHL[x.meal] ? x.meal : 3, eaten: !!x.eaten, w: gutWerte(x.w) || WERTE_VON.get(x.name) }));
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
    Klang.stumm = S.stumm;
    try { localStorage.setItem(KEY, JSON.stringify(S)); speicherFehler = false; }
    catch { speicherFehler = true; }
    zeige(); zielGlocke();
  }
  // Wer sein Tagesziel vollmacht, bekommt Applaus vom Nachschub. Beim Abnehmen und beim Abgleich bleibt er still
  let zuvor = null;
  function zielGlocke(still) {
    const n = { t: heute(), z: S.goal, k: summe(essen(heute()), true) }, v = zuvor; zuvor = n;
    if (still || !v || !n.z || v.t !== n.t || v.z !== n.z || v.k >= n.z || n.k < n.z || S.korp?.rate < 0) return;
    Klang.bandito("ziel"); melde("Tagesziel erreicht!");
  }

  Klang.stumm = S.stumm;
  let tag = heute(), zuletztHeute = tag;
  const vorrat = () => [...S.own, ...LEBENSMITTEL];
  const kcal = e => e.g * e.k / 100;
  const summe = (l, nur) => l.filter(e => nur === undefined || e.eaten === nur).reduce((s, e) => s + kcal(e), 0);
  const essen = t => S.food[t] || [];
  // Gramm Eiweiß (e), Kohlenhydrate (k) oder Fett (f) einer Liste
  const makro = (l, k) => l.reduce((s, e) => s + (e.w?.[k] || 0) * e.g / 100, 0);
  // Tagesziele in g: Fett 28 Prozent der Kalorien, Kohlenhydrate füllen den Rest auf
  function ziele() {
    const z = S.goal, e = S.pgoal;
    if (!z) return { e, k: null, f: null };
    const f = Math.round(z * .28 / 9);
    return { e, f, k: Math.max(0, Math.round((z - (e || z * .05) * 4 - f * 9) / 4)) };
  }
  const FLUESSIG = ["Glas", "Tasse", "Flasche"];
  const istMl = f => !!f.ml || FLUESSIG.includes(f.u[0][0]) || (f.u[0][0] === "Dose" && f.u[0][1] === 250);

  // --- Anzeige
  const haken = []; // andere Dateien hängen hier ihre Anzeige ein
  function zeige() {
    zeigeReiter(); zeigePlan(); zeigeEssen(); zeigeRoehren(); zeigeNotiz(); zeigeWache(); zeigeMuenzen(); zeigeNachschub(); haken.forEach(f => f());
    const d = datum(tag);
    $("datum-tag").textContent = d.toLocaleDateString("de-DE", { weekday: "long" });
    $("datum").textContent = d.toLocaleDateString("de-DE", { day: "numeric", month: "long" });
    $("heute").hidden = tag === heute();
    zeigeHinweis();
  }

  // Im Browser: wie daraus eine App wird. In der noch leeren App: wie der Stand vom anderen Gerät herkommt
  const alsApp = !!navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const telefon = /iPhone/.test(navigator.userAgent), apple = telefon || /iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Fenster in anderen Apps nennen sich nicht Safari und können nichts auf den Home-Bildschirm legen
  const safari = /Version\/[\d.]+.*Safari\//.test(navigator.userAgent);
  let hinweisArt = null;
  function zeigeHinweis() {
    const leer = !S.plan.length && ![S.food, S.gew, S.schlaf, S.water, S.notes, S.train].some(o => o && Object.keys(o).length);
    let verbunden = false; try { verbunden = !!localStorage.getItem("tagesdispo-abgleich"); } catch {}
    const art = speicherFehler ? "fehler" : apple && !alsApp ? "einbau" : alsApp && leer && !verbunden ? "umzug" : "", kasten = $("hinweis");
    kasten.hidden = !art;
    if (art === hinweisArt) return;
    hinweisArt = art;
    const geraet = telefon ? "iPhone" : "iPad";
    kasten.replaceChildren(...(art === "fehler" ? [h("p", {}, "Deine Einträge können hier nicht gespeichert werden. Prüfe, ob du im privaten Modus surfst oder der Speicher voll ist.")]
      : art === "einbau" ? [h("h2", {}, `Hol sie dir aufs ${geraet}`),
        h("ol", {}, h("li", {}, safari ? "Bist du aus einer anderen App hierher gekommen, tipp zuerst auf den Kompass. Er öffnet Safari." : "Kopier den Link und öffne ihn in Safari. Von hier aus geht es nicht."),
          h("li", {}, "Tipp in Safari auf Teilen, das Quadrat mit dem Pfeil. Fehlt es, steckt es im Menü neben der Adresse."),
          h("li", {}, "Wähl „Zum Home-Bildschirm“ und dann „Hinzufügen“."),
          h("li", {}, "Öffne die App vom Home-Bildschirm. Trag erst dort etwas ein, sie hat ihren eigenen Speicher.")),
        h("button", { type: "button", class: "leicht", onclick: async e => {
          const k = e.currentTarget;
          try { await navigator.clipboard.writeText(location.origin + location.pathname); k.textContent = "Link kopiert"; } catch { k.textContent = "Das Kopieren hat nicht geklappt"; }
        } }, "Link kopieren")]
      : art === "umzug" ? [h("h2", {}, "Schon auf einem anderen Gerät dabei?"),
        h("p", {}, "Verbinde beide Geräte, dann steht hier derselbe Stand. Fängst du neu an, trag einfach etwas ein."),
        h("button", { type: "button", class: "leicht", onclick: () => { $("mehr").click(); $("abgleich").previousElementSibling.scrollIntoView(); } }, "Geräte verbinden")] : []));
  }

  // Wochentage als Stockwerksanzeige: sieben Felder im Halbkreis, der Zeiger steht auf dem gewählten Tag
  const zeiger = h("img", { src: "bild/zeiger.webp", alt: "", class: "zeiger" }), felder = h("div", {});
  $("reiter").append(felder, zeiger);
  function zeigeReiter() {
    const mo = plus(tag, -wtag(tag)), fokus = felder.contains(document.activeElement);
    felder.replaceChildren(...TAGE.map((n, i) => {
      const t = plus(mo, i), k = summe(essen(t)), a = Math.PI * (1 - (i + .5) / 7);
      const b = h("button", { type: "button", class: t === heute() ? "istheute" : null, style: `left:${50 + 33.8 * Math.cos(a)}%;top:${93 - 63.4 * Math.sin(a)}%`,
        "aria-label": `${datum(t).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}${k ? `, ${nf.format(k)} Kilokalorien` : ""}`, onclick: () => { if (t !== tag) Klang.klack(); geh(t); } },
        h("b", {}, n), h("span", {}, String(datum(t).getDate())));
      if (t === tag) b.setAttribute("aria-current", "date");
      return b;
    }));
    zeiger.style.transform = `rotate(${-90 + (wtag(tag) + .5) * 180 / 7}deg)`;
    if (fokus) felder.querySelector("[aria-current]").focus();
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
          if (e.target.checked) { o[p.id] = true; Klang.lampe(); } else { delete o[p.id]; Klang.klack(); }
          sichern();
        } })),
        h("button", { type: "button", onclick: () => planDialog(p) }, h("time", {}, p.time),
          h("span", { class: "name" }, p.text, p.days.length ? h("small", {}, tageText(p.days) + (serie(p) > 1 ? `, ${serie(p)} Mal in Folge` : "")) : null))));
    }
    if (jetzt) linie();
    if (!liste.length) aus.push(h("div", { class: "leer" }, h("p", {}, "Noch nichts geplant. Fang mit einer Routine an:"),
      h("div", { class: "schnell" }, ...[["Aufstehen", "07:00"], ["Wasser trinken", "09:00"], ["Sport", "18:00"], ["Lesen", "22:00"]]
        .map(([text, time]) => h("button", { type: "button", class: "knopf2", onclick: () => planDialog({ text, time, days: [0, 1, 2, 3, 4, 5, 6] }) }, text)))));
    const n = globalThis.Schlaf?.zeilen(tag) || {};
    $("plan").replaceChildren(...(n.oben ? [n.oben] : []), ...aus, ...(n.unten ? [n.unten] : []));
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
    $("b-text").textContent = teile.join(". ") || "Dein Tagesziel berechnest du in der Station Körper.";
    $("satz-frage").textContent = zukunft ? "Was willst du essen?" : "Was hast du gegessen?";
    const aus = [];
    MAHL.forEach((m, i) => {
      const teil = l.filter(e => e.meal === i);
      if (!teil.length) return;
      aus.push(h("h3", { class: "mahl" }, h("span", {}, m), h("span", {}, nf.format(summe(teil)))));
      for (const e of teil) aus.push(h("div", { class: "zeile" },
        h("label", {}, h("input", { type: "checkbox", checked: e.eaten, "aria-label": `${e.name} gegessen`, onchange: ev => { e.eaten = ev.target.checked; Klang[e.eaten ? "lampe" : "klack"](); sichern(); } })),
        h("button", { type: "button", onclick: () => mengeDialog(null, e) },
          h("span", { class: "name" }, e.name, h("small", {}, `${nf.format(e.g)} ${e.ml ? "ml" : "g"}${e.eaten ? "" : ", geplant"}`)),
          h("span", { class: "wert" }, nf.format(kcal(e))))));
      if (teil.length > 1) aus.push(h("button", { type: "button", class: "tinte klein", onclick: () => frage("Als Gericht merken", "Wie heißt es?", m, n => {
        S.gerichte.push({ id: id(), n, l: teil.map(({ name, g, k, ml, w }) => ({ name, g, k, ml, w })) }); sichern(); entwurf(); melde(`„${n}“ steht jetzt bei deinen Gerichten.`);
      }) }, "Als Gericht merken"));
    });
    $("mahlzeiten").replaceChildren(...(aus.length ? aus : [h("p", {}, zukunft ? "Noch nichts geplant." : "Noch nichts eingetragen.")]));
    $("summe").replaceChildren(...(l.length ? [h("p", { class: "gesamt" }, h("span", {}, "Summe"), h("b", {}, `${nf.format(summe(l))} kcal`)),
      h("p", {}, `Eiweiß ${nf.format(makro(l, "e"))} g, Kohlenhydrate ${nf.format(makro(l, "k"))} g, Fett ${nf.format(makro(l, "f"))} g`)] : []));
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
  const wasserAusEssen = t => essen(t).filter(e => e.eaten && e.name === "Wasser").reduce((s, e) => s + e.g, 0);
  const wasser = t => (S.water[t] || 0) + wasserAusEssen(t);
  // Vier Glasröhren: Füllstand gegen das Tagesziel, Zahl steht darunter
  const liter = n => (n / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 });
  const ROEHREN = [["e", "Eiweiß", 120], ["k", "Kohlenhydrate", 300], ["f", "Fett", 90], ["w", "Wasser", 2000]].map(([k, name, ersatz]) => {
    const saft = h("i", { class: "saft" }), wert = h("b", {}), ziel = h("small", {});
    $("roehren").append(h("div", { class: "roehre r-" + k }, h("div", { class: "glas" }, saft, h("i", { class: "rohrbild" })), h("span", {}, name), wert, ziel));
    return { k, saft, wert, ziel, ersatz };
  });
  function zeigeRoehren() {
    const l = essen(tag).filter(e => e.eaten || tag > heute()), z = ziele();
    for (const x of ROEHREN) {
      const w = x.k === "w" ? wasser(tag) : makro(l, x.k), soll = x.k === "w" ? S.wgoal : z[x.k];
      x.saft.style.height = `${Math.min(100, w / (soll || x.ersatz) * 100)}%`;
      x.wert.textContent = x.k === "w" ? `${liter(w)} l` : `${nf.format(w)} g`;
      x.ziel.textContent = soll ? `von ${x.k === "w" ? liter(soll) + " l" : nf.format(soll) + " g"}` : "";
    }
    $("w-minus").disabled = !S.water[tag];
  }
  const trink = n => { S.water[tag] = Math.min(20000, Math.max(0, (S.water[tag] || 0) + n)); if (!S.water[tag]) delete S.water[tag]; Klang[n > 0 ? "blubb" : "klack"](); sichern(); };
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
  function tonStop() { ton?.stopp(); ton = null; tonId = null; spulen(!!recorder); }
  const neuZeigen = () => { zeigeTon(); globalThis.Archiv?.zeige(); };
  // Karte einer Aufnahme, im Tagebuch und im Archiv dieselbe
  const tonKarte = a => h("div", { class: "aufnahme" + (tonId === a.id ? " spielt" : "") },
    h("button", { type: "button", class: "spiel", "aria-label": `${tonId === a.id ? "Stoppen" : "Anhören"}: ${a.titel || "Aufnahme"}, ${a.zeit} Uhr`, onclick: () => spiele(a) }),
    h("div", {}, h("input", { value: a.titel || "", placeholder: "Titel geben", maxlength: "60", "aria-label": `Titel der Aufnahme von ${a.zeit} Uhr`, enterkeyhint: "done",
      onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } },
      onchange: async e => { a.titel = e.target.value.trim(); try { await dbTu("readwrite", o => o.put(a)); } catch { $("t-status").textContent = "Der Titel konnte nicht gespeichert werden."; } } }),
      h("small", {}, `${a.zeit} Uhr, ${dauer(a.dauer)}`)),
    h("button", { type: "button", class: "leicht", "aria-label": `Aufnahme von ${a.zeit} Uhr löschen`, onclick: async () => {
      if (!confirm(`Aufnahme von ${a.zeit} Uhr löschen?`)) return;
      if (tonId === a.id) tonStop();
      try { await dbTu("readwrite", o => o.delete(a.id)); } catch {} neuZeigen();
    } }, "Löschen"), h("div", { class: "gehoert" }, ...(globalThis.Hoeren?.karte(a) || [])));
  async function zeigeTon() {
    const t = tag; let l = [];
    try { l = await dbTu("readonly", o => o.index("tag").getAll(t)); } catch {}
    if (t !== tag) return;
    $("aufnahmen").replaceChildren(...l.sort((a, b) => a.id < b.id ? -1 : 1).map(tonKarte));
  }
  async function spiele(a) {
    const war = tonId; tonStop(); $("t-status").textContent = "";
    if (war === a.id || recorder) { neuZeigen(); return; }
    Klang.wecken(); tonId = a.id; spulen(true); neuZeigen();
    try {
      const l = await Klang.spiele(a.daten, () => { ton = null; tonStop(); neuZeigen(); });
      if (tonId === a.id && !ton) ton = l; else l.stopp(); // inzwischen gestoppt oder gewechselt
    } catch {
      if (tonId === a.id) tonStop();
      neuZeigen(); $("t-status").textContent = "Die Aufnahme lässt sich nicht abspielen.";
    }
  }
  async function aufnehmen() {
    if (recorder) { if (recorder.state === "recording") recorder.stop(); return; }
    tonStop(); neuZeigen(); $("t-rec").disabled = true; $("t-status").textContent = "";
    let strom;
    Klang.klack(); Klang.sitzung("auto");
    try {
      strom = await navigator.mediaDevices.getUserMedia({ audio: true });
      const teile = [], start = Date.now(), fuer = tag, zeit = uhr(), rec = recorder = new MediaRecorder(strom);
      const ende = () => { clearInterval(takt); strom.getTracks().forEach(x => x.stop()); recorder = null; spulen(false); $("t-rec").textContent = "Aufnehmen"; $("t-rec").classList.remove("an"); };
      rec.ondataavailable = e => { if (e.data.size) teile.push(e.data); };
      rec.onstop = async () => {
        ende();
        const typ = rec.mimeType || teile[0]?.type || "audio/mp4", s = (Date.now() - start) / 1000;
        $("t-status").textContent = "";
        try {
          const a = { id: id(), tag: fuer, zeit, dauer: s, typ, daten: await new Blob(teile, { type: typ }).arrayBuffer() };
          await dbTu("readwrite", o => o.put(a)); globalThis.Hoeren?.neu(a);
        } catch { $("t-status").textContent = "Die Aufnahme konnte nicht gespeichert werden. Vielleicht ist der Speicher voll."; }
        zeigeTon();
      };
      rec.start(1000); spulen(true); $("t-rec").textContent = "Stopp"; $("t-rec").classList.add("an");
      const tick = () => { const s = (Date.now() - start) / 1000; $("t-status").textContent = `Aufnahme läuft, ${dauer(s)}`; if (s > 600 && rec.state === "recording") rec.stop(); };
      tick(); takt = setInterval(tick, 500);
    } catch (f) {
      strom?.getTracks().forEach(x => x.stop()); recorder = null;
      $("t-status").textContent = f.name === "NotAllowedError" ? "Das Mikrofon ist gesperrt. Erlaube es in den Einstellungen deines Geräts unter Apps, Safari, Mikrofon." : "Auf diesem Gerät ist keine Aufnahme möglich.";
    } finally { $("t-rec").disabled = false; }
  }
  $("t-rec").addEventListener("click", aufnehmen);

  // --- Münzen: 10 je erledigtem Punkt im Ablauf, 2 je halbem Liter Wasser, höchstens 10 fürs Wasser am Tag.
  // Der Stand wird immer aus den Einträgen berechnet, ein zurückgenommener Haken nimmt also auch die Münzen zurück.
  function muenzen() {
    const h = heute(); let n = 0;
    for (const [t, o] of Object.entries(S.done)) if (t <= h) n += 10 * Object.keys(o).length;
    for (const t of new Set([...Object.keys(S.water), ...Object.keys(S.food)])) if (t <= h) n += Math.min(10, 2 * Math.floor(wasser(t) / 500));
    if (S.korp?.rate > 0 && S.goal) n += 10 * Object.keys(S.food).filter(t => t <= h && summe(essen(t), true) >= S.goal).length;
    n += 5 * Object.entries(S.schlaf).filter(([t, x]) => t <= h && (x.d || x.i && x.a)).length;
    n += 20 * Object.keys(S.train).filter(t => t <= h).length + 10 * Object.entries(S.ruhe).filter(([t, s]) => t <= h && s >= 110).length;
    return n - S.kauf.reduce((s, k) => s + k.p, 0);
  }
  let letzteMuenzen = null;
  function zeigeMuenzen() {
    const n = muenzen();
    if (letzteMuenzen !== null && n > letzteMuenzen) { const b = $("muenzen").firstElementChild; b.classList.remove("dreh"); void b.offsetWidth; b.classList.add("dreh"); }
    letzteMuenzen = n;
    $("m-stand").textContent = nf.format(n); $("muenzen").setAttribute("aria-label", `Belohnungen, ${nf.format(n)} Münzen`);
  }

  // --- Wächter: gelbe Augen, solange etwas offen ist, grüne und winkend, wenn alles erledigt ist
  function tagesstand() {
    const l = S.plan.filter(p => giltAm(p, tag)).sort((a, b) => (a.time || "99").localeCompare(b.time || "99")), d = S.done[tag] || {};
    const offen = l.filter(p => !d[p.id]), next = tag === heute() ? offen.find(p => p.time && p.time >= uhr()) || offen[0] : offen[0];
    return { l, offen, next };
  }
  function zeigeWache() {
    const { l, offen, next } = tagesstand(), fertig = l.length && !offen.length;
    gang.stand(!!fertig);
    const rest = S.goal && tag === heute() ? S.goal - summe(essen(tag)) : 0;
    const satz = !l.length ? ["Dein Ablauf ist noch leer."] : fertig ? ["Ablauf erledigt. Gute Arbeit."] : [`Noch ${offen.length} offen. ${tag === heute() ? "Als Nächstes" : "Zuerst"}: ${next.text}${next.time ? ` um ${next.time} Uhr` : ""}.`];
    if (rest > 100) satz.push(`Wärst du so freundlich, noch ${nf.format(rest)} kcal zu essen?`);
    const nacht = globalThis.Schlaf?.satz(tag); if (nacht) satz.push(nacht);
    $("w-satz").textContent = satz.join(" ");
  }
  // Blick in den Gang: 20 Bilder vom linken bis zum rechten Ende der Kopfdrehung, dazwischen wird übergeblendet.
  // Der Wächter schaut mal hierhin, mal dorthin. Seine Lampe ist gelb, solange etwas offen ist, sonst grün
  const gang = (() => {
    const c = $("gang"), x = c.getContext("2d"), B = 560, H = 448, N = 20, bilder = {}, still = matchMedia("(prefers-reduced-motion: reduce)");
    let farbe = "gelb", ort = .5, von = .5, ziel = .5, start = 0, dauer = 1, blinken = 0, zuletzt = 0, an = false, sichtbar = true;
    const bild = f => { if (!bilder[f]) { const b = bilder[f] = new Image(); b.onload = () => male(performance.now()); b.src = `bild/gang-${f}.webp`; } return bilder[f]; };
    const eins = (b, i) => x.drawImage(b, i % 4 * B, Math.floor(i / 4) * H, B, H, 0, 0, B, H);
    function dreh(z, s) { von = ort; ziel = z; start = performance.now(); dauer = s * 1000; }
    function male(t) {
      const neu = bild(farbe), b = neu.naturalWidth ? neu : bilder[farbe === "gelb" ? "gruen" : "gelb"]; if (!b?.naturalWidth) return;
      const k = Math.min(1, (t - start) / dauer), e = k * k * (3 - 2 * k); ort = von + (ziel - von) * e;
      const f = Math.min(N - 1, Math.max(0, (ort + (still.matches ? 0 : .016 * Math.sin(t / 900))) * (N - 1))), i = Math.floor(f), r = f - i;
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; eins(b, i); if (r > .02 && i < N - 1) { x.globalAlpha = r; eins(b, i + 1); }
      // Beim Sprechen flackert die Lampe wie eine Signallampe
      if (blinken > t && !still.matches) { const m = Math.sin(t / 61) + Math.sin(t / 97) > .1; x.globalAlpha = m ? .55 : .3; x.globalCompositeOperation = m ? "lighter" : "multiply"; eins(b, i); }
      if (k === 1 && t - start > dauer + 1400 + 2600 * Math.abs(Math.sin(start)) && blinken < t) dreh(Math.random() < .35 && Math.abs(ort - .5) > .1 ? .5 : ort < .5 ? .7 + Math.random() * .3 : Math.random() * .3, 2.6 + Math.random() * 2);
    }
    const lauf = t => { if (still.matches || !sichtbar || document.hidden) { an = false; return; } if (t - zuletzt > 40) { zuletzt = t; male(t); } requestAnimationFrame(lauf); };
    const los = () => { if (!an && !still.matches && sichtbar && !document.hidden) { an = true; requestAnimationFrame(lauf); } else if (still.matches) male(performance.now()); };
    new IntersectionObserver(l => { sichtbar = l[l.length - 1].isIntersecting; los(); }).observe(c);
    document.addEventListener("visibilitychange", los);
    return { stand: gruen => { farbe = gruen ? "gruen" : "gelb"; if (bild(farbe).complete) male(performance.now()); los(); }, schau: ms => { dreh(.5, .9); blinken = performance.now() + ms; }, ruhe: () => { blinken = 0; } };
  })();
  $("gruss").addEventListener("click", () => { Klang.wache(); gang.schau(1900); });
  // Durchsage: liest den Tag mit der Stimme des Geräts vor
  function durchsageText() {
    const { l, offen, next } = tagesstand(), e = essen(tag), g = Math.round(summe(e, true)), o = Math.round(summe(e, false)), w = wasser(tag);
    const s = [datum(tag).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) + "."];
    s.push(!l.length ? "Im Ablauf steht nichts." : !offen.length ? "Im Ablauf ist alles erledigt." : `Im Ablauf ${offen.length === 1 ? "ist noch ein Punkt" : `sind noch ${offen.length} Punkte`} offen. ${tag === heute() ? "Als Nächstes" : "Zuerst"}: ${next.text}${next.time ? `, um ${next.time} Uhr` : ""}.`);
    const nacht = globalThis.Schlaf?.vorlesen(tag); if (nacht) s.push(nacht);
    if (tag <= heute()) s.push(`Gegessen: ${g} Kilokalorien und ${Math.round(makro(e.filter(x => x.eaten), "e"))} Gramm Eiweiß.`);
    if (o) s.push(`Geplant: ${tag <= heute() ? "noch " : ""}${o} Kilokalorien.`);
    if (tag <= heute()) s.push(w >= S.wgoal ? "Das Wasserziel ist erreicht." : `Beim Wasser fehlen noch ${((S.wgoal - w) / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Liter.`);
    if (tag === heute() && S.goal && S.goal - g - o > 100) s.push(`Wärst du so freundlich, noch ${S.goal - g - o} Kilokalorien zu essen?`);
    return s.join(" ");
  }
  const sprechen = globalThis.speechSynthesis;
  let sprichtUhr = null;
  $("durchsage").hidden = !sprechen;
  const sprichtEnde = () => { clearTimeout(sprichtUhr); $("durchsage").textContent = "Durchsage"; $("wache").classList.remove("spricht"); gang.ruhe(); };
  $("durchsage").addEventListener("click", () => {
    if ($("wache").classList.contains("spricht")) { sprechen.cancel(); sprichtEnde(); return; }
    tonStop(); neuZeigen(); Klang.gong();
    const u = new SpeechSynthesisUtterance(durchsageText());
    u.lang = "de-DE"; u.rate = .95; u.pitch = .8;
    u.voice = sprechen.getVoices().find(v => v.lang.startsWith("de") && v.localService) || null;
    u.onend = u.onerror = sprichtEnde;
    $("durchsage").textContent = "Stopp"; $("wache").classList.add("spricht"); gang.schau(12e4);
    // iOS verlangt den Start direkt im Tipp, deshalb überlappt der Gong nur kurz
    sprechen.cancel(); sprechen.speak(u);
    sprichtUhr = setTimeout(() => { if (!sprechen.speaking) sprichtEnde(); }, 4000);
  });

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

  // --- Entwurf: was die App aus dem Satz liest. Ein einzelnes Wort ohne Menge gilt als Suche.
  let wahl = {}, mahl = null, geplant = null, posten = [], extra = [];
  const jetztMahl = () => { const u = uhr(); return u < "10:30" ? 0 : u < "14:30" ? 1 : u < "17:30" ? 3 : 2; };
  const alsLebensmittel = e => ({ n: e.name, k: e.k, ml: e.ml, w: e.w, u: [["Portion", e.g]], a: [] });
  function dazu(l) { for (const e of l) if (!extra.some(x => x.f.n === e.name)) extra.push({ g: e.g, f: alsLebensmittel(e) }); entwurf(); $("entwurf").querySelector(".knopf")?.scrollIntoView({ block: "center", behavior: "smooth" }); }
  function haeufig() {
    const m = new Map(), ab = plus(heute(), -60);
    for (const [t, l] of Object.entries(S.food)) if (t >= ab) for (const e of l) {
      const x = m.get(e.name) || { n: 0, t: "" }; x.n++; if (t >= x.t) { x.t = t; x.e = e; } m.set(e.name, x);
    }
    return [...m.values()].filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5).map(x => x.e);
  }
  function zeigeHaeufig() {
    const l = haeufig(), m = jetztMahl(), gestern = essen(plus(tag, -1)).filter(e => e.meal === m), neu = gestern.length && !essen(tag).some(e => e.meal === m);
    $("haeufig").replaceChildren(...(l.length || neu ? [h("h3", {}, "Schnell eintragen"), h("div", { class: "schnell" },
      neu ? h("button", { type: "button", class: "knopf2", onclick: () => { mahl = m; dazu(gestern); } }, `${MAHL[m]} wie am Vortag, ${nf.format(summe(gestern))} kcal`) : null,
      ...l.map(e => h("button", { type: "button", class: "knopf2", "aria-pressed": String(extra.some(x => x.f.n === e.name)), onclick: () => {
        const da = extra.find(x => x.f.n === e.name);
        if (da) { extra = extra.filter(x => x !== da); entwurf(); } else dazu([e]);
      } }, e.name)))] : []));
    $("gerichte").replaceChildren(...(S.gerichte.length ? [h("h3", {}, "Deine Gerichte"), ...S.gerichte.map(g => h("div", { class: "ware" },
      h("span", {}, g.n, h("small", {}, `${nf.format(summe(g.l))} kcal, ${nf.format(makro(g.l, "e"))} g Eiweiß`)),
      h("button", { type: "button", class: "leicht", "aria-label": `Gericht ${g.n} löschen`, onclick: () => { if (confirm(`Gericht „${g.n}“ löschen?`)) { S.gerichte = S.gerichte.filter(x => x !== g); sichern(); entwurf(); } } }, "Löschen"),
      h("button", { type: "button", class: "knopf2", "aria-label": `${g.n} dazu`, onclick: () => dazu(g.l) }, "Dazu")))] : []));
  }
  const normal = f => f.u[0], portionText = f => { const [n, g] = normal(f); return n === "g" || n === "ml" ? `${g} ${n}` : `1 ${n}, ${nf.format(g)} ${istMl(f) ? "ml" : "g"}`; };
  const trefferZeile = (f, tu) => { const g = normal(f)[1]; return h("button", { type: "button", class: "fund", onclick: tu },
    h("span", { class: "name" }, f.n, h("small", {}, portionText(f) + (f.w?.e !== undefined ? `, ${kommaZahl(f.w.e * g / 100)} g Eiweiß` : ""))), h("span", { class: "wert" }, `${nf.format(f.k * g / 100)} kcal`)); };
  function entwurf() {
    zeigeHaeufig();
    const text = $("satz").value.trim(), gelesen = Rechner.lies(text, vorrat()), sucht = gelesen.length === 1 && gelesen[0].menge === null && !gelesen[0].einh;
    $("satz-hilfe").hidden = !!text;
    if (sucht) {
      const l = Rechner.suche(text, vorrat()).slice(0, 7);
      const leeren = () => { $("satz").value = ""; entwurf(); };
      $("treffer").replaceChildren(...l.map(t => trefferZeile(t.f, () => mengeDialog(t.f, null, leeren))),
        l.length ? "" : h("p", {}, `„${text}“ kennt die App noch nicht.`),
        h("button", { type: "button", class: "knopf2", onclick: () => sucheDialog({ name: text, seg: null, danach: f => mengeDialog(f, null, leeren) }) }, l.length ? "Mehr Produkte suchen" : "Online suchen oder selbst eintragen"));
    } else $("treffer").replaceChildren();
    posten = (sucht ? [] : gelesen).map(p => {
      const w = wahl[p.seg];
      if (w?.f && w.f !== p.f) { p.f = w.f; p.unsicher = false; p.g = Math.round(Rechner.gramm(w.f, p.menge, p.einh)); }
      if (w?.g !== undefined) p.g = w.g;
      return p;
    }).concat(extra.map(x => ({ seg: "#" + x.f.n, name: x.f.n, f: x.f, g: x.g, x })));
    const box = $("entwurf");
    if (!posten.length) { box.replaceChildren(); return; }
    if (mahl === null) mahl = jetztMahl();
    const plan = tag > heute() ? true : tag < heute() ? false : !!geplant;
    const knopf = h("button", { class: "knopf breit" });
    const wert = () => {
      const ok = posten.filter(p => p.f), e = ok.reduce((s, p) => s + p.g * (p.f.w?.e || 0) / 100, 0);
      knopf.disabled = ok.length < posten.length;
      knopf.textContent = ok.length < posten.length ? "Erst das Unbekannte klären" : `${nf.format(ok.reduce((s, p) => s + p.g * p.f.k / 100, 0))} kcal, ${nf.format(e)} g Eiweiß ${plan ? "einplanen" : "eintragen"}`;
    };
    const zeilen = posten.map(p => {
      const suchen = () => sucheDialog(p);
      if (!p.f) return h("div", { class: "posten" }, h("span", {}, p.name), h("span", { class: "fehlt" }, h("button", { type: "button", class: "knopf2", onclick: suchen }, "Kalorien suchen")));
      const k = h("span", { class: "wert" }, `${nf.format(p.g * p.f.k / 100)} kcal`);
      return h("div", { class: "posten" },
        p.x ? h("span", {}, p.f.n) : h("button", { type: "button", onclick: suchen, "aria-label": `${p.f.n}, anderes Lebensmittel wählen` }, p.f.n, p.unsicher ? h("small", {}, `geschätzt für „${p.name}“`) : null),
        h("input", { inputmode: "decimal", value: String(p.g).replace(".", ","), "aria-label": `Menge ${p.f.n}`, onfocus: e => e.target.select(), oninput: e => {
          const n = zahl(e.target.value);
          p.g = n > 0 && n < 1e5 ? n : 0;
          if (p.x) p.x.g = p.g; else (wahl[p.seg] ||= {}).g = p.g;
          k.textContent = `${nf.format(p.g * p.f.k / 100)} kcal`; wert();
        } }), h("span", {}, istMl(p.f) ? "ml" : "g"), k,
        p.x ? h("button", { type: "button", class: "leicht", "aria-label": `${p.f.n} entfernen`, onclick: () => { extra = extra.filter(x => x !== p.x); entwurf(); } }, "weg") : h("span", {}));
    });
    box.replaceChildren(...zeilen,
      gruppe("mahl", "Mahlzeit", MAHL.map((m, i) => [i, m]), mahl, v => { mahl = v; }),
      ...(tag === heute() ? [gruppe("plan", "Status", STATUS_WAHL, plan, v => { geplant = v; entwurf(); $("entwurf").querySelector("[name=plan]:checked").focus(); })] : []),
      knopf);
    wert();
  }
  const STATUS_WAHL = [[false, "Schon gegessen"], [true, "Nur geplant"]];
  const wahlFelder = (name, werte, aktiv, setze) => werte.map(([v, t]) => h("label", {}, h("input", { type: "radio", name, checked: v === aktiv, onchange: () => setze(v) }), t));
  const gruppe = (name, titel, werte, aktiv, setze) => h("div", { class: "wahl", role: "radiogroup", "aria-label": titel }, ...wahlFelder(name, werte, aktiv, setze));
  $("satz").addEventListener("input", () => {
    // Von Hand geänderte Mengen gelten nur, solange der Satz gleich bleibt
    for (const w of Object.values(wahl)) delete w.g;
    const f = $("satz"); f.style.height = "auto"; f.style.height = f.scrollHeight + f.offsetHeight - f.clientHeight + "px";
    entwurf();
  });
  $("satz").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); if (posten.length && posten.every(p => p.f)) $("essen-form").requestSubmit(); else e.target.blur(); } });
  const eintraege = (l, m, gegessen) => l.map(p => ({ id: id(), name: p.f.n, g: p.g, k: p.f.k, ml: istMl(p.f), meal: m, eaten: gegessen, w: p.f.w }));
  $("essen-form").addEventListener("submit", e => {
    e.preventDefault();
    if (!posten.length || posten.some(p => !p.f)) return;
    const gegessen = tag > heute() ? false : tag < heute() ? true : !geplant;
    (S.food[tag] ||= []).push(...eintraege(posten.filter(p => p.g > 0), mahl, gegessen));
    $("satz").value = ""; $("satz").style.height = ""; wahl = {}; extra = []; mahl = geplant = null;
    document.activeElement?.blur?.();
    Klang.kasse(); sichern(); entwurf();
  });

  // --- Menge wählen, für neue und schon eingetragene Lebensmittel
  let mA = null;
  function mengeDialog(f, eintrag, danach) {
    const e = eintrag, basis = e ? { ...(vorrat().find(x => x.n === e.name) || alsLebensmittel(e)), n: e.name, k: e.k, w: e.w, ml: e.ml } : f, eh = istMl(basis) ? "ml" : "g";
    const einheiten = [...basis.u.filter(u => u[0] !== eh), [eh, 1]];
    let u = einheiten[0], g = e ? e.g : u[0] === eh ? basis.u[0][1] : u[1];
    // Vorhandene Einträge in ganzen Einheiten zeigen, wenn es aufgeht, sonst in Gramm
    if (e) u = einheiten.find(x => Math.abs(e.g / x[1] * 2 - Math.round(e.g / x[1] * 2)) < .01 && e.g / x[1] <= 12) || einheiten[einheiten.length - 1];
    mA = { f: basis, e, eh, einheiten, u, g, mahl: e ? e.meal : mahl ?? jetztMahl(), geplant: e ? !e.eaten : tag > heute(), danach };
    $("de-titel").textContent = basis.n; $("m-weg").hidden = !e; $("m-ok").textContent = e ? "Speichern" : "Eintragen";
    $("m-mahl").replaceChildren(...wahlFelder("m-mahl", MAHL.map((m, i) => [i, m]), mA.mahl, v => { mA.mahl = v; }));
    $("m-plan").hidden = tag !== heute();
    $("m-plan").replaceChildren(...wahlFelder("m-plan", STATUS_WAHL, mA.geplant, v => { mA.geplant = v; }));
    mFeld(); $("d-menge").showModal();
  }
  function mFeld() {
    $("m-g").value = (Math.round(mA.g / mA.u[1] * 100) / 100).toLocaleString("de-DE", { useGrouping: false }); $("m-eh").textContent = mA.u[0];
    $("m-einheit").replaceChildren(...wahlFelder("m-einheit", mA.einheiten.map(u => [u, u[0]]), mA.u, v => { mA.u = v; mFeld(); }));
    mWerte();
  }
  function mWerte() {
    const g = mA.g, w = mA.f.w || {}, zahlen = [["kcal", nf.format(g * mA.f.k / 100)], ...[["e", "Eiweiß"], ["k", "Kohlenhydrate"], ["f", "Fett"]].filter(([k]) => w[k] !== undefined).map(([k, n]) => [n, `${kommaZahl(w[k] * g / 100)} g`])];
    $("m-ok").disabled = !(g > 0 && g < 1e5);
    $("m-werte").replaceChildren(h("dl", { class: "werte" }, ...zahlen.map(([n, v]) => h("div", {}, h("dt", {}, n), h("dd", {}, v)))), mA.u[0] === mA.eh ? "" : h("p", { class: "klein" }, `Das sind ${nf.format(g)} ${mA.eh}.`));
  }
  $("m-g").addEventListener("input", () => { const n = zahl($("m-g").value); mA.g = n > 0 ? n * mA.u[1] : 0; mWerte(); });
  $("m-g").addEventListener("focus", e => e.target.select());
  const mSchritt = r => { const s = mA.u[1] === 1 ? 10 : .5, n = Math.round(mA.g / mA.u[1] * 100) / 100, x = r > 0 ? (s === .5 && n >= 1 ? Math.floor(n) + 1 : n + s) : (s === .5 && n > 1 ? Math.ceil(n) - 1 : n - s); if (x > 0) { mA.g = x * mA.u[1]; Klang.klack(); mFeld(); } };
  $("m-minus").addEventListener("click", () => mSchritt(-1));
  $("m-plus").addEventListener("click", () => mSchritt(1));
  $("d-menge").querySelector("form").addEventListener("submit", ev => {
    const a = mA, gegessen = tag > heute() ? false : tag < heute() ? true : !a.geplant;
    if (!(a.g > 0 && a.g < 1e5)) { ev.preventDefault(); $("m-g").focus(); return; }
    const g = Math.round(a.g * 10) / 10;
    if (a.e) Object.assign(a.e, { g, meal: a.mahl, eaten: tag > heute() ? a.e.eaten : gegessen });
    else { (S.food[tag] ||= []).push(...eintraege([{ f: a.f, g }], a.mahl, gegessen)); Klang.kasse(); a.danach?.(); }
    sichern(); entwurf();
  });
  $("m-weg").addEventListener("click", () => { S.food[tag] = essen(tag).filter(x => x !== mA.e); $("d-menge").close(); sichern(); entwurf(); });

  // --- Nachschub: was zu den fehlenden Kalorien und zum fehlenden Eiweiß passt
  const VORSCHLAG = `Masse-Shake|Milch:300,Haferflocken:60,Banane:120,Erdnussbutter:30,Proteinpulver:30
Erdnussbutter-Bananen-Toast|Toast:75,Erdnussbutter:40,Banane:120
Quark mit Müsli und Honig|Quark:250,Müsli:60,Honig:20
Rührei auf Käsebrot|Rührei:180,Brot:90,Käse:50
Avocadobrot mit zwei Eiern|Vollkornbrot:100,Avocado:100,Ei:116
Nudeln mit Pesto und Parmesan|Nudeln:300,Pesto:40,Parmesan:20
Hähnchen mit Reis und Olivenöl|Hähnchenbrust:180,Reis:250,Öl:10,Brokkoli:150
Lachs mit Kartoffeln und Butter|Lachs:150,Kartoffel:300,Butter:15
Griechischer Joghurt mit Walnüssen|Griechischer Joghurt:200,Walnüsse:30,Honig:15
Milchreis mit Himbeeren|Milchreis:300,Himbeeren:80
Nudeln Bolognese mit Parmesan|Spaghetti Bolognese:450,Parmesan:20
Wrap mit Hähnchen und Käse|Wrap:62,Hähnchenbrust:100,Käse:30,Salat:40
Studentenfutter|Nüsse:50
Glas Vollmilch und Banane|Milch:300,Banane:120
Kakao mit Proteinriegel|Kakao:300,Proteinriegel:55
Hüttenkäse auf Vollkornbrot|Vollkornbrot:100,Hüttenkäse:150
Datteln mit Erdnussbutter|Datteln:50,Erdnussbutter:25
Skyr mit Haferflocken und Beeren|Skyr:250,Haferflocken:50,Blaubeeren:100
Porridge mit Mandeln|Porridge:350,Mandeln:30,Banane:120
Tofu mit Bratnudeln|Bratnudeln:350,Tofu:125
Linsen mit Reis und Feta|Linsen:250,Reis:180,Feta:60
Thunfischbrot|Brot:90,Thunfisch:130,Mayonnaise:15`.split("\n").map(z => {
    const [n, t] = z.split("|"), l = t.split(",").map(x => { const [name, g] = x.split(":"), f = LEBENSMITTEL.find(y => y.n === name); return { name, g: +g, k: f.k, ml: istMl(f), w: f.w }; });
    return { n, l, k: summe(l), e: makro(l, "e") };
  });
  let nAb = 0;
  function zeigeNachschub() {
    const l = essen(tag), rest = S.goal ? S.goal - summe(l) : 0, eRest = S.pgoal ? S.pgoal - makro(l, "e") : 0, box = $("n-liste");
    $("n-text").textContent = !S.goal ? "Berechne zuerst in der Station Körper dein Tagesziel. Dann siehst du hier, was dir noch fehlt und was dazu passt."
      : tag < heute() ? "Vorschläge gibt es für heute und die kommenden Tage."
      : rest < 80 ? "Dein Tagesziel ist erreicht. Mehr brauchst du heute nicht."
      : `Bis zum Ziel fehlen ${nf.format(rest)} kcal${eRest > 5 ? ` und ${nf.format(eRest)} g Eiweiß` : ""}. Das passt dazu:`;
    const an = S.goal && tag >= heute() && rest >= 80;
    $("n-mehr").hidden = !an;
    if (!an) { box.replaceChildren(); return; }
    const u = uhr(), offen = tag > heute() ? 4 : u < "10:30" ? 4 : u < "14:30" ? 3 : u < "18:30" ? 2 : 1, ziel = Math.max(200, Math.min(900, rest / offen));
    const wert = v => Math.abs(v.k - ziel) / ziel - (eRest > 5 ? Math.min(1, v.e / (eRest / offen)) * .6 : 0);
    const sort = VORSCHLAG.filter(v => v.k <= rest * 1.2 + 60).sort((a, b) => wert(a) - wert(b));
    if (nAb >= sort.length) nAb = 0;
    box.replaceChildren(...sort.slice(nAb, nAb + 3).map(v => h("div", { class: "ware" },
      h("span", {}, v.n, h("small", {}, v.l.map(x => `${nf.format(x.g)} ${x.ml ? "ml" : "g"} ${x.name}`).join(", ")), h("small", { class: "hell" }, `${nf.format(v.k)} kcal, ${nf.format(v.e)} g Eiweiß`)),
      h("button", { type: "button", class: "knopf", "aria-label": `${v.n} dazu`, onclick: () => { Klang.bandito("dazu"); dazu(v.l); } }, "Dazu"))));
  }
  $("n-ruf").addEventListener("click", () => Klang.bandito("auf"));
  $("n-mehr").addEventListener("click", () => { nAb += 3; Klang.bandito("auf"); zeigeNachschub(); });

  // --- Kurze Meldung am unteren Rand, auf Wunsch mit einem Knopf
  let meldeUhr = null;
  function melde(text, knopf, tu) {
    clearTimeout(meldeUhr);
    $("meldung").replaceChildren(h("span", {}, text), knopf ? h("button", { type: "button", class: "tinte", onclick: () => { $("meldung").hidden = true; tu(); } }, knopf) : "");
    $("meldung").hidden = false; meldeUhr = setTimeout(() => { $("meldung").hidden = true; }, knopf ? 12000 : 5000);
  }
  // Fragt nach einem Namen
  let frageTu = null;
  function frage(titel, was, vorgabe, tu) {
    $("dn-titel").textContent = titel; $("dn-frage").firstElementChild.textContent = was; $("dn-text").value = vorgabe; frageTu = tu; $("d-name").showModal(); $("dn-text").select();
  }
  $("d-name").querySelector("form").addEventListener("submit", e => { const n = $("dn-text").value.trim(); if (!n) { e.preventDefault(); return; } frageTu(n); });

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
    const danach = sAkt.danach;
    if (!danach) wahl[sAkt.seg] = { f };
    $("d-suche").close(); entwurf(); danach?.(f);
  }
  const treffer = (f, merken) => trefferZeile(f, () => waehle(f, merken));
  function lokal() {
    lauf?.abort(); $("s-online").disabled = false; $("s-status").textContent = STATUS;
    const l = Rechner.suche($("s-text").value, vorrat()).slice(0, 12);
    $("s-liste").replaceChildren(...(l.length ? l.map(t => treffer(t.f)) : [h("p", { class: "klein" }, "Nicht in der App gefunden. Such online oder trag es selbst ein.")]));
  }
  function sucheDialog(p) {
    sAkt = p; $("s-text").value = $("e-name").value = p.name; $("e-kcal").value = $("e-portion").value = $("e-eiweiss").value = ""; $("e-fehler").textContent = "";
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
      const gesehen = new Set(), l = [], num = x => x === undefined || x === null || x === "" ? NaN : Math.round(Number(x) * 100) / 100;
      for (const p of (await a.json()).products || []) {
        const name = String(p.product_name_de || p.product_name || "").trim(), kj = p.nutriments?.["energy_100g"];
        const k = Number(p.nutriments?.["energy-kcal_100g"] ?? (kj === undefined ? NaN : kj / 4.184));
        if (!name || !gutZahl(k, 950)) continue;
        const marke = String(p.brands || "").split(",")[0].trim();
        const n = (marke && !name.toLowerCase().includes(marke.toLowerCase()) ? `${name} (${marke})` : name).slice(0, 80);
        if (gesehen.has(n)) continue;
        gesehen.add(n);
        const por = Number(p.serving_quantity);
        l.push({ n, k: Math.round(k * 10) / 10, u: [["Portion", por > 0 && por < 2000 ? por : 100]], a: [], w: gutWerte({ e: num(p.nutriments.proteins_100g), k: num(p.nutriments.carbohydrates_100g), f: num(p.nutriments.fat_100g) }) });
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
    const n = $("e-name").value.trim(), k = zahl($("e-kcal").value), por = $("e-portion").value.trim() ? zahl($("e-portion").value) : 100, ew = zahl($("e-eiweiss").value);
    if (!n || !gutZahl(k, 950) || !(por > 0 && por < 1e4)) { $("e-fehler").textContent = "Gib einen Namen, die kcal pro 100 g (höchstens 950) und die Portion als Zahl an."; return; }
    waehle({ n, k, u: [["Portion", por]], a: [], w: gutWerte({ e: ew }) }, true);
  });

  // Schnittstelle für scanner.js
  globalThis.Dispo = {
    TAGE, S: () => S, sichern, pruefe,
    // Übernimmt den Stand eines anderen Geräts
    setze(neu) {
      const s = pruefe(neu), n = $("notiz"); if (!s) return;
      S = s; zuvor = null; sichern(); zielFelder();
      // Wird gerade an der Notiz geschrieben, bleibt der Cursor, wo er ist
      if (document.activeElement === n && n.value !== (S.notes[tag] || "")) { const rest = n.value.length - n.selectionStart; n.value = S.notes[tag] || ""; n.selectionStart = n.selectionEnd = n.value.length - rest; }
    },
    heute, plus, wtag, datum, essen, summe, makro, ziele, kcal, wasser, muenzen, giltAm, haken, melde, frage, wahlFelder, vorrat, eintraege, jetztMahl, uhr, zeige, kommaZahl, zahlFeld, geh, seite, sucheDialog, id, datumKurz: t => datum(t).toLocaleDateString("de-DE", { day: "numeric", month: "short" }), tonKarte, tonStop, tonNeu: zeigeTon,
    tag: () => tag, tonSichern: a => dbTu("readwrite", o => o.put(a)), alleTon: () => dbTu("readonly", o => o.getAll()),
    $, h, nf, zahl, gutZahl, gutWerte, werteTabelle, istMl,
    bekannt: code => S.own.find(f => f.code === code),
    // Merkt sich das Produkt und legt es in den Entwurf
    uebernimm(f, g) {
      S.own = S.own.filter(o => !(f.code && o.code === f.code) && o.n !== f.n);
      S.own.unshift(f); sichern();
      extra.push({ g, f }); entwurf();
      $("entwurf").querySelector(".knopf")?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  // --- Einstellungen
  const zielFelder = () => { $("z-ziel").value = S.goal || ""; $("z-eiweiss").value = S.pgoal || ""; $("z-wasser").value = String(S.wgoal / 1000).replace(".", ","); $("z-schlaf").value = zahlFeld(S.sziel / 60); $("z-vorlauf").value = S.vorlauf; };
  $("mehr").addEventListener("click", () => { zielFelder(); $("z-ton").checked = !S.stumm; $("z-status").textContent = ""; $("d-mehr").showModal(); });
  $("d-mehr").querySelector("form").addEventListener("submit", e => {
    const t = $("z-ziel").value.trim(), n = zahl(t.replace(/\.(?=\d{3}$)/, ""));
    if (t && !(n > 0 && n <= 20000)) { e.preventDefault(); $("z-status").textContent = "Das Tagesziel muss eine Zahl sein."; return; }
    const et = $("z-eiweiss").value.trim(), en = zahl(et);
    if (et && !(en > 0 && en <= 500)) { e.preventDefault(); $("z-status").textContent = "Das Eiweißziel muss zwischen 1 und 500 g liegen."; return; }
    const w = zahl($("z-wasser").value);
    if (!(w >= 0.25 && w <= 10)) { e.preventDefault(); $("z-status").textContent = "Das Wasserziel muss zwischen 0,25 und 10 Litern liegen."; return; }
    const sz = zahl($("z-schlaf").value), vl = zahl($("z-vorlauf").value);
    if (!(sz >= 5 && sz <= 12)) { e.preventDefault(); $("z-status").textContent = "Das Schlafziel muss zwischen 5 und 12 Stunden liegen."; return; }
    if (!(vl >= 0 && vl <= 300)) { e.preventDefault(); $("z-status").textContent = "Die Zeit am Morgen muss zwischen 0 und 300 Minuten liegen."; return; }
    S.sziel = Math.round(sz * 60); S.vorlauf = Math.round(vl); S.goal = t ? Math.round(n) : null; S.pgoal = et ? Math.round(en) : null; S.wgoal = Math.round(w * 1000); S.stumm = !$("z-ton").checked; sichern(); Klang.klack();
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
    else if (tag === n && !$("plan").contains(document.activeElement)) { zeigePlan(); globalThis.Schlaf?.zeige(); }
  }
  document.addEventListener("visibilitychange", wach);
  setInterval(wach, 30000);

  // Es ist immer nur eine Station zu sehen, die Leiste unten schaltet um
  function seite(s) {
    document.body.dataset.seite = s;
    for (const x of document.querySelectorAll("[data-station]")) x.hidden = x.dataset.station !== s;
    for (const b of $("unten").children) { if (b.dataset.seite === s) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
    try { localStorage.setItem(KEY + "-seite", s); } catch {}
  }
  $("unten").addEventListener("click", e => { const s = e.target.closest("button")?.dataset.seite; if (!s) return; Klang.klack(); if (s !== "buch") tonStop(); seite(s); const y = $("blatt").offsetTop - 8; if (scrollY > y) scrollTo(0, y); });
  let start = null;
  try { start = localStorage.getItem(KEY + "-seite"); } catch {}
  seite(["heute", "essen", "koerper", "ruhe", "buch"].includes(start) ? start : "heute");

  // Gleich ins Diktierfeld: die Tastatur geht nur auf, wenn der Fokus direkt im Tipp gesetzt wird
  $("erzaehlen").addEventListener("click", () => { Klang.klack(); seite("buch"); $("h-text").focus(); $("h-text").scrollIntoView({ block: "center" }); });

  // Die anderen Dateien hängen sich erst ein, dann wird alles gezeigt
  addEventListener("DOMContentLoaded", () => { zeige(); entwurf(); zeigeTon(); zielGlocke(true); });
  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
