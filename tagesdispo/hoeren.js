// Erzählen: Aufnahmen auf dem Gerät abtippen, geschriebenen oder diktierten Text lesen
// und alles eintragen, was darin steckt: Essen, Schlaf, Gewicht, Training und erledigte Punkte.
(() => {
  "use strict";
  const D = Dispo, { $, h, nf, plus, heute, uhr } = D;
  const MAHL = ["Frühstück", "Mittag", "Abend", "Snack"], ERHOLT = ["gerädert", "müde", "geht so", "gut", "topfit"], MARKE = "tagesdispo-hoert", KLEIN = "tagesdispo-klein", FERTIG = "tagesdispo-modell";
  const lager = { hol: k => { try { return localStorage.getItem(k); } catch { return null; } }, setz: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
  const kg = n => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

  // --- Verstehen: Was steckt im Text?
  function lies(text, tag, zeit) {
    const S = D.S(), funde = [], fuer = (t, art, was, wert, daten) => { if (t <= plus(heute(), art === "schlaf" ? 1 : 0)) funde.push({ art, t, was, wert, ...daten }); };
    const { nacht, gleich } = Melder.schlaf(text, zeit), f = Melder.erholt(text);
    let n = null, t = tag;
    if (nacht) { n = { ...nacht }; delete n.tage; t = plus(tag, nacht.tage); } else if (gleich) { n = { i: gleich }; t = gleich >= "12:00" ? plus(tag, 1) : tag; }
    if (f && !gleich && (n || /geschlafen/i.test(text) || zeit < "12:00")) n = { ...n, f };
    if (n) { const alt = S.schlaf[t] || {}, neu = Schlaf.ergaenze(alt, n); fuer(t, "schlaf", "Schlaf", [Schlaf.beschreibe(neu), n.f ? ERHOLT[n.f - 1] : ""].filter(Boolean).join(", "), { neu, da: gleiche(alt, neu) }); }
    const essen = Rechner.erzaehlt(text, D.vorrat()), vomTag = zeit < "10:30" ? 0 : zeit < "14:30" ? 1 : zeit < "17:30" ? 3 : 2;
    for (const x of essen) {
      const t = plus(tag, x.tage), mahl = x.mahl ?? vomTag, alt = D.essen(t).find(e => e.name === x.f.n && (x.mahl === null || e.meal === mahl));
      fuer(t, "essen", x.f.n, `${nf.format(x.g)} ${D.istMl(x.f) ? "ml" : "g"}, ${nf.format(x.g * x.f.k / 100)} kcal`, { f: x.f, g: x.g, mahl, alt: alt?.id, da: !!alt?.eaten });
    }
    const w = Melder.gewicht(text); if (w) fuer(tag, "gew", "Gewicht", `${kg(w)} kg`, { kg: w, da: S.gew[tag] === w });
    const gestern = /\bgestern\b/i.test(text) && !/\bheute\b/i.test(text) ? -1 : 0;
    for (const x of Melder.training(text, S.ueb)) fuer(plus(tag, gestern), "train", x.u.n, `${x.saetze} × ${x.wdh}${x.kg ? ` mit ${kg(x.kg)} kg` : ""}`, { u: x.u.id, saetze: Array.from({ length: x.saetze }, () => [x.kg, x.wdh]), da: !!S.train[plus(tag, gestern)]?.[x.u.id]?.length });
    for (const p of Melder.erledigt(text, S.plan.filter(p => D.giltAm(p, tag)))) fuer(tag, "punkt", p.text, "erledigt", { p: p.id, da: !!S.done[tag]?.[p.id] });
    return { funde, fremd: (essen.fremd || []).map(x => ({ name: x.name, t: plus(tag, x.tage), mahl: x.mahl ?? vomTag })) };
  }
  const gleiche = (a, b) => ["i", "a", "l", "d", "f"].every(k => a[k] === b[k]);
  // --- Eintragen. Gibt für jeden Eintrag zurück, wie er sich zurücknehmen lässt
  function uebernimm(funde) {
    const S = D.S(), spur = [];
    for (const x of funde) {
      if (x.da) continue;
      const s = { art: x.art, t: x.t, was: x.was, wert: x.wert };
      if (x.art === "essen") {
        const alt = x.alt && D.essen(x.t).find(e => e.id === x.alt);
        // War es nur geplant, gilt es jetzt als gegessen
        if (alt) { alt.eaten = true; Object.assign(s, { id: alt.id, plan: true }); }
        else { const [e] = D.eintraege([{ f: x.f, g: x.g }], x.mahl, true); (S.food[x.t] ||= []).push(e); s.id = e.id; }
      } else if (x.art === "schlaf") { s.alt = S.schlaf[x.t] || null; s.neu = x.neu; Schlaf.setze(x.t, x.neu); }
      else if (x.art === "gew") { s.alt = S.gew[x.t] ?? null; s.neu = x.kg; S.gew[x.t] = x.kg; }
      else if (x.art === "train") { (S.train[x.t] ||= {})[x.u] = x.saetze; s.id = x.u; }
      else { (S.done[x.t] ||= {})[x.p] = true; s.id = x.p; }
      spur.push(s);
    }
    return spur;
  }
  const steht = s => { const S = D.S(); return s.art === "essen" ? D.essen(s.t).some(e => e.id === s.id && e.eaten) : s.art === "schlaf" ? !!S.schlaf[s.t] && gleiche(S.schlaf[s.t], s.neu) : s.art === "gew" ? S.gew[s.t] === s.neu : s.art === "train" ? !!S.train[s.t]?.[s.id] : !!S.done[s.t]?.[s.id]; };
  function nimmZurueck(spur) {
    const S = D.S();
    for (const s of spur) {
      if (!steht(s)) continue;
      if (s.art === "essen") { if (s.plan) D.essen(s.t).find(e => e.id === s.id).eaten = false; else S.food[s.t] = D.essen(s.t).filter(e => e.id !== s.id); }
      else if (s.art === "schlaf") Schlaf.setze(s.t, s.alt || {});
      else if (s.art === "gew") { if (s.alt === null) delete S.gew[s.t]; else S.gew[s.t] = s.alt; }
      else if (s.art === "train") { delete S.train[s.t][s.id]; if (!Object.keys(S.train[s.t]).length) delete S.train[s.t]; }
      else delete S.done[s.t][s.id];
    }
    Klang.klack(); D.sichern();
  }
  const kurz = s => s.art === "essen" ? `${s.wert.split(",")[0]} ${s.was}` : s.art === "punkt" ? `${s.was} erledigt` : s.art === "schlaf" ? s.wert : `${s.was} ${s.wert}`;
  const inWorten = l => { const w = l.map(kurz); return w.length > 4 ? `${w.slice(0, 3).join(", ")} und ${w.length - 3} weitere` : w.join(", "); };

  // --- Textfeld im Tagebuch: zeigt beim Schreiben oder Diktieren, was erkannt wird
  let raus = new Set();
  const marke = x => `${x.art}|${x.t}|${x.was}`;
  const wann = x => x.art === "schlaf" ? `Nacht auf ${x.t === heute() ? "heute" : D.datum(x.t).toLocaleDateString("de-DE", { weekday: "long" })}` : [x.art === "essen" ? MAHL[x.mahl] : "", x.t === heute() ? "" : x.t === plus(heute(), -1) ? "gestern" : D.datumKurz(x.t)].filter(Boolean).join(", ");
  // Unbekanntes Essen: suchen und den Namen für die Zukunft merken
  const unbekannt = (x, danach) => h("div", { class: "ware" }, h("span", {}, x.name, h("small", {}, "kennt die App noch nicht")), h("button", { type: "button", class: "leicht", onclick: () => { Klang.klack(); D.sucheDialog({ name: x.name, danach }); } }, "Suchen"));
  // Das gesuchte Wort gehört ab jetzt zu diesem Lebensmittel
  function merke(f, wort) {
    const S = D.S(), w = wort.toLowerCase(); if (f.n.toLowerCase() === w || f.a?.includes(w)) return;
    const neu = { ...f, a: [...new Set([...(f.a || []), w])] }; S.own.forEach(o => { o.a = (o.a || []).filter(a => a !== w); }); S.own = [neu, ...S.own.filter(o => o.n !== f.n)];
  }
  function vorschau() {
    const feld = $("h-text"), text = feld.value.trim(), box = $("h-funde"); $("h-hilfe").hidden = !!text;
    // Das Feld wächst mit dem Text
    feld.style.height = ""; if (text && feld.scrollHeight > feld.clientHeight) feld.style.height = `${feld.scrollHeight + feld.offsetHeight - feld.clientHeight}px`;
    if (!text) { raus.clear(); box.replaceChildren(); return; }
    const { funde, fremd } = lies(text, D.tag(), D.tag() === heute() ? uhr() : "12:00"), rein = funde.filter(x => !x.da && !raus.has(marke(x)));
    box.replaceChildren(...funde.map(x => h("div", { class: "ware" + (x.da ? " da" : raus.has(marke(x)) ? " raus" : "") }, h("span", {}, x.was, h("small", {}, [x.wert, x.da ? "steht schon da" : wann(x)].filter(Boolean).join(", "))),
      x.da ? null : h("button", { type: "button", class: "leicht", "aria-label": `${x.was} ${raus.has(marke(x)) ? "doch eintragen" : "weglassen"}`, onclick: () => { raus.has(marke(x)) ? raus.delete(marke(x)) : raus.add(marke(x)); Klang.klack(); vorschau(); } }, raus.has(marke(x)) ? "Doch" : "Weglassen"))),
      ...fremd.map(x => unbekannt(x, f => { merke(f, x.name); D.sichern(); vorschau(); })),
      ...(!funde.length && !fremd.length && text.split(/\s+/).length > 3 ? [h("p", { class: "klein" }, "Darin finde ich noch nichts zum Eintragen. Sag zum Beispiel: „Zum Mittag hatte ich Nudeln mit Pesto“ oder „Ich bin um sieben aufgewacht“.")] : []),
      h("div", { class: "hebel" }, h("button", { type: "button", class: "knopf", disabled: !rein.length, onclick: () => {
        const spur = uebernimm(rein); $("h-text").value = ""; $("h-text").blur(); Klang.kasse(); D.sichern(); vorschau();
        D.melde(`Eingetragen: ${inWorten(spur)}.`, "Rückgängig", () => { nimmZurueck(spur); $("h-text").value = text; vorschau(); });
      } }, "Eintragen"), h("button", { type: "button", class: "leicht", onclick: () => { $("h-text").value = ""; Klang.klack(); vorschau(); } }, "Verwerfen")));
  }
  $("h-text").addEventListener("input", vorschau);

  // --- Aufnahmen abtippen
  let arbeiter = null, laeuft = null, schluss = null, stand = "", warnung = "";
  const schlange = [], Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const kann = "Worker" in window && "WebAssembly" in window && !!Offline, an = () => D.S().hoert && kann && lager.hol(KLEIN) !== "aus";
  function schalte(ein) { D.S().hoert = ein; if (ein && lager.hol(KLEIN) === "aus") lager.setz(KLEIN, "1"); stand = warnung = ""; Klang.lampe(); D.sichern(); zeige(); D.tonNeu(); if (ein) offene(); }
  function zeige(anteil) {
    const box = $("h-status"); if (!kann) { box.replaceChildren(); return; }
    const knopf = (t, tu) => h("button", { type: "button", class: "leicht", onclick: tu }, t);
    box.replaceChildren(...(warnung ? [h("p", {}, warnung)] : []), ...(stand ? [h("p", { role: "status" }, stand)] : []), ...(anteil !== undefined ? [h("div", { class: "balken" }, h("i", { style: `width:${Math.round(anteil * 100)}%` }))] : []),
      ...(laeuft ? [] : !an() ? [h("p", { class: "klein" }, "Aufnahmen werden nur gespeichert, nicht ausgewertet."), h("div", { class: "hebel" }, h("button", { type: "button", class: "knopf2", onclick: () => schalte(true) }, "Auswertung einschalten"))]
        : [h("p", { class: "klein" }, "Erzähl, wie du geschlafen und was du gegessen hast. Die App tippt die Aufnahme danach ab und trägt alles ein.", lager.hol(FERTIG) ? "" : ` Beim ersten Mal lädt sie dafür ein Sprachmodell, rund ${lager.hol(KLEIN) ? 45 : 80}\u00a0MB, am besten im WLAN. Deine Aufnahmen bleiben auf dem Gerät.`),
          h("div", { class: "hebel" }, ...(lager.hol(FERTIG) ? [] : [knopf("Jetzt schon laden", () => { Klang.klack(); lade(); })]), knopf("Auswertung ausschalten", () => schalte(false)))]));
  }
  // Aufnahme als Zahlenreihe mit 16.000 Werten pro Sekunde, so erwartet es das Modell
  async function alsReihe(daten) {
    let c; try { c = new Offline(1, 1, 16000); } catch { c = new Offline(1, 1, 44100); }
    // Ältere Fassungen von Safari kennen decodeAudioData nur mit Rückruf
    const b = await new Promise((ja, nein) => { const p = c.decodeAudioData(daten.slice(0), ja, nein); p?.then?.(ja, nein); });
    let r = b.getChannelData(0);
    if (b.numberOfChannels > 1) { const z = b.getChannelData(1); r = r.map((x, i) => (x + z[i]) / 2); }
    if (Math.abs(b.sampleRate - 16000) < 1) return r.slice();
    const f = b.sampleRate / 16000, aus = new Float32Array(Math.floor(r.length / f));
    for (let i = 0; i < aus.length; i++) { const p = i * f, k = Math.floor(p); aus[i] = r[k] + ((r[k + 1] ?? r[k]) - r[k]) * (p - k); }
    return aus;
  }
  const beende = () => { arbeiter?.terminate(); arbeiter = null; };
  function frag(ton, id) {
    return new Promise((ja, nein) => {
      if (!arbeiter) arbeiter = new Worker("hoer-arbeiter.js", { type: "module" });
      arbeiter.onerror = e => { beende(); nein(e.message || "Fehler"); };
      arbeiter.onmessage = e => {
        const m = e.data;
        if (m.laedt !== undefined) { stand = m.laedt < 1 ? "Das Sprachmodell wird geladen, das passiert nur einmal." : "Das Sprachmodell wird gestartet."; zeige(m.laedt); }
        else if (m.hoert) { lager.setz(FERTIG, "1"); if (ton) { stand = "Die Aufnahme wird abgetippt. Du kannst die App so lange weiter benutzen."; zeige(); } }
        else if (m.fehler) nein(m.fehler); else ja(m.text);
      };
      arbeiter.postMessage({ id, ton, klein: !!lager.hol(KLEIN) }, ton ? [ton.buffer] : []);
    });
  }
  // Reicht der Speicher nicht, wirft das Gerät die App ohne Fehlermeldung hinaus. Eine Marke verrät das beim nächsten Start
  const merk = a => lager.setz(MARKE, a ? JSON.stringify({ id: a.id, weg: document.hidden }) : null);
  document.addEventListener("visibilitychange", () => { if (laeuft) merk(laeuft); });
  async function versuche(a) {
    const ton = a.daten ? await alsReihe(a.daten) : null;
    if (ton && !ton.some(x => Math.abs(x) > .01)) return "";
    try { return await frag(ton, a.id); }
    catch (e) {
      beende(); console.warn("Auswertung", e);
      // Zu wenig Speicher: noch einmal mit dem kleineren Modell
      if (lager.hol(KLEIN) || !/memory|allocat|backend|abort/i.test(String(e))) throw e;
      lager.setz(KLEIN, "1"); lager.setz(FERTIG, null); stand = "Der Speicher ist knapp. Die App nimmt ein kleineres Sprachmodell."; zeige();
      return frag(a.daten ? await alsReihe(a.daten) : null, a.id);
    }
  }
  async function naechste() {
    if (laeuft || !schlange.length) return;
    const a = laeuft = schlange.shift(); clearTimeout(schluss); stand = "Die Aufnahme wird vorbereitet."; warnung = ""; zeige(); D.tonNeu(); merk(a);
    try {
      const text = await versuche(a); stand = "";
      if (a.daten) {
        a.text = sauber(text);
        // Das kleine Modell verhört sich zu oft, um ungeprüft etwas einzutragen
        if (lager.hol(KLEIN) && a.text) { a.spur = []; bessert = a.id; D.melde("Aufnahme abgetippt. Schau kurz über den Text, dann tipp auf Eintragen."); } else eintragen(a);
        await D.tonSichern(a);
      } else stand = "Das Sprachmodell ist geladen. Du kannst loslegen.";
    } catch (e) {
      console.warn("Auswertung", e); beende();
      // Der Arbeiter lädt sonst im Hintergrund weiter und meldet sich noch einmal
      stand = !navigator.onLine && !lager.hol(FERTIG) ? "Für die erste Auswertung brauchst du Internet. Tipp später bei der Aufnahme auf Auswerten." : "Die Auswertung hat nicht geklappt. Tipp bei der Aufnahme auf Auswerten, um es noch einmal zu versuchen, oder nimm das Textfeld.";
    }
    laeuft = null; merk(null); zeige(); D.tonNeu(); globalThis.Archiv?.zeige();
    if (schlange.length) naechste();
    // Speicher wieder freigeben, wenn nichts mehr kommt
    else schluss = setTimeout(beende, 45000);
  }
  const rein = a => { if (!schlange.some(x => x.id === a.id) && laeuft?.id !== a.id) { schlange.push(a); naechste(); } };
  const lade = () => rein({ id: "laden" });
  // Beim Einschalten die heutigen Aufnahmen nachholen
  async function offene() { try { for (const a of await D.alleTon()) if (a.text === undefined && a.tag === D.tag()) rein(a); } catch {} }
  // Bei Lachen, Musik oder Stille wiederholt sich das Modell oder erfindet Abspanntexte
  const sauber = t => t.replace(/(.{1,40}?[\s,.!?]+)\1{4,}/gsu, "$1").replace(/[^.!?]*(untertitel|amara\.org|fürs zuschauen|bis zum nächsten mal)[^.!?]*[.!?]*/giu, "").replace(/\s+/g, " ").trim();

  function eintragen(a) {
    const { funde, fremd } = lies(a.text, a.tag, a.zeit);
    a.essen = []; a.schon = funde.filter(x => x.da).map(x => x.was); a.fremd = fremd; a.spur = uebernimm(funde);
    if (!a.spur.length) { if (a.text && !fremd.length) D.melde("Aufnahme abgetippt. Zum Eintragen war nichts dabei."); return; }
    Klang.kasse(); D.sichern();
    D.melde(`Aus deiner Aufnahme eingetragen: ${inWorten(a.spur)}.`, "Rückgängig", () => zurueck(a));
  }
  // Aufnahmen aus der vorigen Fassung kennen nur Essen
  const spur = a => (a.spur || (a.essen || []).map(x => ({ art: "essen", t: x.t, id: x.id, plan: x.plan, was: x.name, wert: `${nf.format(x.g)} ${x.ml ? "ml" : "g"}` }))).filter(steht);
  async function behalte(a) { try { await D.tonSichern(a); } catch {} D.tonNeu(); globalThis.Archiv?.zeige(); }
  function zurueck(a) { nimmZurueck(spur(a)); a.spur = []; a.essen = []; return behalte(a); }
  let bessert = null; // Aufnahme, deren Text gerade verbessert wird
  function karte(a) {
    if (laeuft?.id === a.id || schlange.some(x => x.id === a.id)) return [h("small", {}, "Wird ausgewertet …")];
    if (a.text === undefined) return kann ? [h("button", { type: "button", class: "leicht", style: "padding-left:0", onclick: () => { if (!an()) schalte(true); rein(a); } }, "Auswerten")] : [];
    if (bessert === a.id) {
      const feld = h("textarea", { rows: "4", "aria-label": "Text der Aufnahme" }); feld.value = a.text;
      return [feld, h("div", { class: "hebel", style: "margin-top:8px" }, h("button", { type: "button", class: "knopf", onclick: () => { nimmZurueck(spur(a)); a.text = feld.value.trim(); bessert = null; eintragen(a); behalte(a); } }, "Eintragen"), h("button", { type: "button", class: "leicht", onclick: () => { bessert = null; D.tonNeu(); } }, "Abbrechen"))];
    }
    const l = spur(a);
    return [h("div", { class: "abschrift papier" }, h("p", {}, a.text ? `„${a.text}“` : "Es war nichts zu verstehen."),
      l.length ? h("p", {}, h("b", {}, "Eingetragen: "), l.map(kurz).join(", ")) : null,
      a.schon?.length ? h("p", {}, `Stand schon in der Liste: ${a.schon.join(", ")}`) : null,
      ...(a.fremd || []).map(x => unbekannt(x, f => { merke(f, x.name); const g = f.u?.[0]?.[1] || 100; a.fremd = a.fremd.filter(y => y !== x); a.spur = [...spur(a), ...uebernimm([{ art: "essen", t: x.t, was: f.n, wert: `${nf.format(g)} ${D.istMl(f) ? "ml" : "g"}`, f, g, mahl: x.mahl }])]; Klang.kasse(); D.sichern(); behalte(a); })),
      h("div", { class: "hebel" }, l.length ? h("button", { type: "button", class: "tinte", onclick: () => zurueck(a) }, "Rückgängig machen") : null, h("button", { type: "button", class: "tinte", onclick: () => { Klang.klack(); bessert = a.id; D.tonNeu(); } }, "Text verbessern")))];
  }
  globalThis.Hoeren = { karte, sauber, neu: a => { if (an()) rein(a); }, eintragen, lies };
  D.haken.push(vorschau);
  addEventListener("DOMContentLoaded", async () => {
    let m = null; try { m = JSON.parse(lager.hol(MARKE)); } catch {}
    lager.setz(MARKE, null);
    if (m && !m.weg) {
      // Beim letzten Mal ist die App mitten in der Auswertung verschwunden
      if (lager.hol(KLEIN)) { lager.setz(KLEIN, "aus"); warnung = "Die Auswertung braucht mehr Speicher, als dein Gerät gerade hergibt. Sie ist jetzt aus. Nimm so lange das Textfeld mit dem Mikrofon der Tastatur, das trägt genauso ein."; }
      else { lager.setz(KLEIN, "1"); lager.setz(FERTIG, null); warnung = "Beim letzten Mal ist die App während der Auswertung abgebrochen. Ab jetzt nimmt sie ein kleineres Sprachmodell. Tipp bei der Aufnahme auf Auswerten."; }
    }
    zeige();
    // Wurde die App nur geschlossen, geht es mit der Aufnahme weiter
    if (m?.weg && an()) { try { const a = (await D.alleTon()).find(x => x.id === m.id && x.text === undefined); if (a) rein(a); } catch {} }
  });
})();
